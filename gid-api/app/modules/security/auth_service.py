"""Authentification : connexion, double authentification, jetons tournants, déconnexion."""
import re
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import audit
from app.core.audit import Actor
from app.core.config import get_settings
from app.core.errors import AppError, BusinessRule, Forbidden, Locked, Unauthorized
from app.core.ids import uuid7
from app.core.security import (create_access_token, hash_password, new_refresh_token, random_digits,
                               refresh_token_country, sha256, verify_password)
from app.db.session import databases
from app.modules.security.models import Device, OtpChallenge, RefreshToken, User
from app.modules.security.roles import ROLES, front_role

# Indicatif téléphonique → pays (le front envoie +228…, +227…, +223…).
DIAL_CODES = {"228": "TG", "227": "NE", "223": "ML"}
SENSITIVE = {r.code for r in ROLES if r.sensitive}
BAD_CREDENTIALS = "Identifiant ou mot de passe incorrect."
_DUMMY_HASH = hash_password("mot-de-passe-factice-pour-temps-constant")


def normalize_phone(value: str) -> str | None:
    digits = re.sub(r"\D", "", value)
    if len(digits) < 8 or not re.fullmatch(r"[+0-9 ().-]+", value.strip()):
        return None
    return f"+{digits}"


def country_from_phone(phone: str) -> str | None:
    digits = phone.lstrip("+")
    return next((c for dial, c in DIAL_CODES.items() if digits.startswith(dial)), None)


def user_out(user: User) -> dict:
    codes = [r.code for r in user.roles]
    return {"id": user.id, "full_name": user.full_name, "phone": user.phone, "email": user.email,
            "identifier": user.identifier,
            "role": front_role(codes), "roles": codes, "country": user.country_code, "agency_id": user.agency_id,
            "must_change_password": user.must_change_password}


async def _find_user(session: AsyncSession, login: str) -> User | None:
    phone = normalize_phone(login)
    value = login.strip().lower()
    cond = or_(User.identifier == value, User.email == value)
    if phone:
        cond = or_(cond, User.phone == phone)
    return (await session.execute(select(User).where(cond, User.deleted_at.is_(None)))).scalar_one_or_none()


def _candidate_countries(login: str, country: str | None) -> list[str]:
    if country:
        return [country]
    phone = normalize_phone(login)
    by_phone = country_from_phone(phone) if phone else None
    # Identifiant ou e-mail sans pays : on cherche le compte dans chaque base (lecture du seul compte).
    return [by_phone] if by_phone else databases.countries()


async def login(login_value: str, password: str, *, country: str | None, device_id: str | None,
                ip: str | None) -> dict:
    settings = get_settings()
    if not login_value:
        raise BusinessRule("Saisissez votre téléphone ou votre adresse e-mail.", fields={"identifier": "Obligatoire."})
    for code in _candidate_countries(login_value, country):
        if code not in settings.countries:
            continue
        async with databases.session(code) as session:
            user = await _find_user(session, login_value)
            if user is None:
                continue
            result = await _check_and_issue(session, user, password, device_id=device_id, ip=ip)
            await session.commit()
            if isinstance(result, Exception):
                raise result
            return result
    verify_password(_DUMMY_HASH, password)  # temps constant : ne révèle pas l'existence du compte
    raise Unauthorized(BAD_CREDENTIALS, code="identifiants", fields={"identifier": BAD_CREDENTIALS})


async def _check_and_issue(session: AsyncSession, user: User, password: str, *, device_id: str | None,
                           ip: str | None) -> dict | Exception:
    """Renvoie la réponse, ou l'erreur à lever APRÈS validation de la transaction (compteur d'échecs conservé)."""
    settings = get_settings()
    now = datetime.now(UTC)
    actor = Actor(user.id, user.full_name, device_id, ip)
    if user.status != "active":
        return Unauthorized("Ce compte est suspendu. Contactez votre administrateur.", code="compte_suspendu")
    if user.locked_until and user.locked_until > now:
        minutes = max(1, int((user.locked_until - now).total_seconds() // 60) + 1)
        return Locked(f"Compte bloqué après plusieurs échecs. Réessayez dans {minutes} minute(s).", code="compte_bloque")
    if not verify_password(user.password_hash, password):
        user.failed_attempts += 1
        if user.failed_attempts >= settings.login_max_attempts:
            user.locked_until = now + timedelta(minutes=settings.login_lock_minutes)
            user.failed_attempts = 0
            await audit.record(session, actor, "auth.lockout", "app_user", user.id,
                               after={"locked_until": user.locked_until.isoformat()})
            return Locked(f"Trop d'échecs : compte bloqué {settings.login_lock_minutes} minutes.", code="compte_bloque")
        return Unauthorized(BAD_CREDENTIALS, code="identifiants", fields={"identifier": BAD_CREDENTIALS})

    user.failed_attempts = 0
    user.locked_until = None
    if refused := await check_device(session, user, device_id, actor):
        return refused
    if needs_two_factor(user):
        return await start_two_factor(session, user, device_id=device_id)
    return await issue_tokens(session, user, device_id=device_id, ip=ip)


def device_bound(user: User) -> bool:
    """Le compte ne peut se connecter que depuis ses appareils enregistrés (rôles terrain, SEC-05)."""
    settings = get_settings()
    return settings.enforce_devices and any(r.code in settings.device_roles for r in user.roles)


async def check_device(session: AsyncSession, user: User, device_id: str | None, actor: Actor) -> AppError | None:
    """À la connexion : un appareil appartient à un seul utilisateur ; un appareil verrouillé ou effacé est refusé.
    Pour un compte lié aux appareils, le premier téléphone est enregistré automatiquement, les suivants sont
    refusés tant qu'un superviseur n'a pas verrouillé ou effacé l'ancien."""
    if not device_id:
        if device_bound(user):
            return Forbidden("Connexion possible uniquement depuis l'application de votre téléphone enregistré.",
                             code="appareil_requis")
        return None
    row = (await session.execute(select(Device).where(Device.fingerprint == device_id))).scalar_one_or_none()
    if row is not None:
        if row.user_id != user.id:
            return Forbidden("Cet appareil est enregistré au nom d'un autre utilisateur.", code="appareil_autre_compte")
        if row.status != "active":
            return Locked("Cet appareil est verrouillé ou effacé. Contactez votre superviseur.", code="appareil_bloque")
        return None
    if not device_bound(user):
        return None
    active = (await session.execute(select(func.count()).select_from(Device).where(
        Device.user_id == user.id, Device.status == "active"))).scalar_one()
    if active >= get_settings().max_devices_per_user:
        await audit.record(session, actor, "device.refused", "app_user", user.id, after={"fingerprint": device_id})
        return Forbidden("Nouvel appareil non autorisé. Demandez à votre superviseur de libérer l'ancien téléphone.",
                         code="appareil_non_autorise")
    device = Device(user_id=user.id, fingerprint=device_id, label="Enregistré à la première connexion",
                    status="active", last_seen_at=datetime.now(UTC))
    session.add(device)
    await session.flush()
    await audit.record(session, actor, "device.register", "device", device.id, after={"fingerprint": device_id})
    return None


def needs_two_factor(user: User) -> bool:
    if user.two_factor_enabled:
        return True
    return get_settings().enforce_2fa and any(r.code in SENSITIVE for r in user.roles)


async def start_two_factor(session: AsyncSession, user: User, *, device_id: str | None) -> dict:
    from app.modules.integrations.notifications import enqueue  # module 3

    settings = get_settings()
    code = random_digits(6)
    challenge = OtpChallenge(user_id=user.id, purpose="2fa", code_hash=sha256(code), device_id=device_id,
                             expires_at=datetime.now(UTC) + timedelta(minutes=settings.otp_minutes))
    session.add(challenge)
    await session.flush()
    channel = "sms" if user.phone else "email"
    await enqueue(session, channel=channel, recipient=user.phone or user.identifier, template="auth.otp",
                  variables={"code": code, "minutes": settings.otp_minutes}, idempotency_key=f"otp-{challenge.id}")
    return {"two_factor_required": True, "challenge_id": challenge.id, "country": user.country_code,
            "channel": channel, "dev_code": code if settings.notify_driver == "log" else None}


async def verify_two_factor(country: str, challenge_id: UUID, code: str, *, device_id: str | None,
                            ip: str | None) -> dict:
    async with databases.session(country) as session:
        challenge = await session.get(OtpChallenge, challenge_id, with_for_update=True)
        now = datetime.now(UTC)
        if challenge is None or challenge.consumed_at or challenge.expires_at < now:
            raise Unauthorized("Code expiré ou déjà utilisé. Reconnectez-vous.", code="code_expire")
        if challenge.attempts >= 5:
            raise Locked("Trop de codes erronés. Reconnectez-vous.", code="code_bloque")
        if sha256(code) != challenge.code_hash:
            challenge.attempts += 1
            await session.commit()
            raise Unauthorized("Code incorrect.", code="code_incorrect", fields={"code": "Code incorrect."})
        challenge.consumed_at = now
        user = await session.get(User, challenge.user_id)
        assert user is not None
        result = await issue_tokens(session, user, device_id=device_id or challenge.device_id, ip=ip)
        await session.commit()
        return result


async def issue_tokens(session: AsyncSession, user: User, *, device_id: str | None, ip: str | None,
                       family_id: UUID | None = None) -> dict:
    settings = get_settings()
    roles = [r.code for r in user.roles]
    access, ttl = create_access_token(user_id=str(user.id), country=user.country_code, roles=roles,
                                      agency_id=str(user.agency_id) if user.agency_id else None, device_id=device_id)
    refresh = new_refresh_token(user.country_code)
    session.add(RefreshToken(user_id=user.id, token_hash=sha256(refresh), family_id=family_id or uuid7(),
                             device_id=device_id,
                             expires_at=datetime.now(UTC) + timedelta(days=settings.refresh_token_days)))
    if family_id is None:
        user.last_login_at = datetime.now(UTC)
        await audit.record(session, Actor(user.id, user.full_name, device_id, ip), "auth.login", "app_user", user.id)
    return {"access_token": access, "refresh_token": refresh, "token_type": "bearer", "expires_in": ttl,
            "token": access, "user": user_out(user)}


async def refresh(token: str, *, ip: str | None) -> dict:
    country = refresh_token_country(token)
    if country not in get_settings().countries:
        raise Unauthorized("Jeton de rafraîchissement invalide.", code="jeton_invalide")
    async with databases.session(country) as session:
        row = (await session.execute(select(RefreshToken).where(RefreshToken.token_hash == sha256(token))
                                     .with_for_update())).scalar_one_or_none()
        now = datetime.now(UTC)
        if row is None:
            raise Unauthorized("Jeton de rafraîchissement invalide.", code="jeton_invalide")
        if row.revoked_at is not None:
            # Réutilisation d'un jeton déjà tourné : vol probable, toute la famille est révoquée.
            await session.execute(update(RefreshToken).where(RefreshToken.family_id == row.family_id,
                                                             RefreshToken.revoked_at.is_(None)).values(revoked_at=now))
            await audit.record(session, Actor(row.user_id, None, row.device_id, ip), "auth.refresh_reuse",
                               "refresh_token", row.family_id)
            await session.commit()
            raise Unauthorized("Session révoquée par sécurité. Reconnectez-vous.", code="jeton_reutilise")
        if row.expires_at < now:
            raise Unauthorized("Session expirée, reconnectez-vous.", code="jeton_expire")
        user = await session.get(User, row.user_id)
        if user is None or user.status != "active":
            raise Unauthorized("Compte inactif.", code="compte_inactif")
        row.revoked_at = now
        result = await issue_tokens(session, user, device_id=row.device_id, ip=ip, family_id=row.family_id)
        await session.commit()
        return result


async def logout(session: AsyncSession, user_id: UUID, refresh_token: str | None, actor: Actor) -> None:
    now = datetime.now(UTC)
    stmt = update(RefreshToken).where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
    if refresh_token:
        row = (await session.execute(select(RefreshToken.family_id)
                                     .where(RefreshToken.token_hash == sha256(refresh_token)))).scalar_one_or_none()
        if row:
            stmt = stmt.where(RefreshToken.family_id == row)
    await session.execute(stmt.values(revoked_at=now))
    await audit.record(session, actor, "auth.logout", "app_user", user_id)
    await session.commit()


async def change_password(session: AsyncSession, user_id: UUID, current: str, new: str, actor: Actor) -> None:
    user = await session.get(User, user_id)
    assert user is not None
    if not verify_password(user.password_hash, current):
        raise BusinessRule("Mot de passe actuel incorrect.", fields={"currentPassword": "Incorrect."})
    user.password_hash = hash_password(new)
    user.must_change_password = False
    await session.execute(update(RefreshToken).where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
                          .values(revoked_at=datetime.now(UTC)))
    await audit.record(session, actor, "auth.password_change", "app_user", user_id)
    await session.commit()
