"""Logique métier du module Espace client (ESP)."""
from datetime import UTC, date, datetime, timedelta
from typing import Any
from uuid import UUID

import jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import audit
from app.core.audit import Actor
from app.core.config import get_settings
from app.core.errors import BusinessRule, Forbidden, NotFound, Unauthorized
from app.core.money import apply_rate, split_evenly
from app.core.security import create_access_token, hash_password, random_digits, sha256
from app.db.session import CENTRAL, databases
from app.modules.catalog.models import Article
from app.modules.central.service import plans_for_price
from app.modules.central.models import ArticleType
from app.modules.integrations.notifications import enqueue
from app.modules.portal.models import ClientAccount, ClientOtpChallenge, Interest, MonthlyStatement, NotificationPreference
from app.modules.security.auth_service import normalize_phone, user_out
from app.modules.security.models import Role, User


async def request_otp(session: AsyncSession, *, country: str, phone: str, channel: str = "sms") -> dict[str, Any]:
    norm = normalize_phone(phone)
    if norm is None:
        raise BusinessRule("Numéro de téléphone invalide.", fields={"phone": "Format international attendu."})
    settings = get_settings()
    code = random_digits(6)
    ch = ClientOtpChallenge(
        phone=norm, channel=channel, code_hash=sha256(code),
        expires_at=datetime.now(UTC) + timedelta(minutes=settings.otp_minutes),
    )
    session.add(ch)
    await session.flush()
    await enqueue(session, channel=channel, recipient=norm, template="auth.otp",
                  variables={"code": code, "minutes": settings.otp_minutes})
    out: dict[str, Any] = {"phone": norm, "expiresIn": settings.otp_minutes * 60, "resendIn": 60}
    if settings.notify_driver == "log":
        out["devCode"] = code
    return out


async def verify_otp(session: AsyncSession, *, country: str, phone: str, code: str) -> dict[str, Any]:
    norm = normalize_phone(phone)
    if norm is None:
        raise BusinessRule("Numéro de téléphone invalide.")
    ch = (await session.execute(
        select(ClientOtpChallenge).where(ClientOtpChallenge.phone == norm, ClientOtpChallenge.used.is_(False))
        .order_by(ClientOtpChallenge.created_at.desc()).limit(1)
    )).scalar_one_or_none()
    now = datetime.now(UTC)
    if ch is None or ch.expires_at < now:
        raise Unauthorized("Code expiré ou inexistant.", code="otp_expire")
    if ch.attempts >= 5:
        raise Unauthorized("Trop d'essais pour ce code.", code="otp_bloque")
    if ch.code_hash != sha256(code):
        ch.attempts += 1
        await session.flush()
        raise Unauthorized("Code de vérification incorrect.", code="otp_invalide", fields={"code": "Code incorrect."})
    ch.used = True
    settings = get_settings()
    token = jwt.encode(
        {"sub": norm, "cty": country, "typ": "portal_reg", "exp": now + timedelta(minutes=30)},
        settings.jwt_secret, algorithm=settings.jwt_algorithm,
    )
    return {"verificationToken": token, "dossier": None}


async def dossier_phone(session: AsyncSession, client_id: UUID) -> str | None:
    """Téléphone normalisé du dossier client (module CLI) s'il est disponible et existant.

    Retourne None si le module CLI n'est pas fusionné ou si le dossier est
    introuvable — la liaison doit alors être refusée (faille IDOR sinon).
    """
    try:
        from app.modules.cli.models import Client
    except ModuleNotFoundError:
        return None
    client = await session.get(Client, client_id)
    if client is None or getattr(client, "deleted_at", None) is not None:
        return None
    raw = getattr(client, "phone_normalized", None) or getattr(client, "phone", None)
    return normalize_phone(raw) if raw else None


async def assert_dossier_link_allowed(session: AsyncSession, *, client_id: UUID, phone: str) -> None:
    """Le lien compte↔dossier n'est permis que si le téléphone prouvé par OTP
    correspond au téléphone enregistré sur le dossier client."""
    dossier = await dossier_phone(session, client_id)
    if dossier is None:
        raise NotFound("Dossier client introuvable.")
    if dossier != normalize_phone(phone):
        raise Forbidden("Ce dossier ne correspond pas au numéro vérifié.", code="dossier_non_verifie")


async def complete_registration(session: AsyncSession, *, country: str, verification_token: str,
                                password: str, full_name: str, client_id: UUID | None) -> dict[str, Any]:
    settings = get_settings()
    try:
        payload = jwt.decode(verification_token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
    except jwt.PyJWTError as exc:
        raise Unauthorized("Jeton d'inscription expiré ou invalide.", code="jeton_invalide") from exc
    if payload.get("typ") != "portal_reg" or payload.get("cty") != country:
        raise Unauthorized("Jeton invalide pour ce pays.", code="jeton_invalide")

    phone = payload["sub"]
    if client_id is not None:
        await assert_dossier_link_allowed(session, client_id=client_id, phone=phone)
    existing_user = (await session.execute(select(User).where(User.phone == phone, User.deleted_at.is_(None)))).scalar_one_or_none()
    if existing_user:
        raise BusinessRule("Un compte existe déjà pour ce numéro de téléphone.", code="compte_existant")

    client_role = (await session.execute(select(Role).where(Role.code == "client"))).scalar_one()
    pw_hash = hash_password(password)
    user = User(
        identifier=phone, phone=phone, full_name=full_name.strip(), password_hash=pw_hash,
        country_code=country, status="active", roles=[client_role],
    )
    session.add(user)
    await session.flush()

    acc = ClientAccount(
        client_id=client_id, user_id=user.id, phone=phone, password_hash=pw_hash,
        status="actif", verified_at=datetime.now(UTC), last_login_at=datetime.now(UTC),
    )
    session.add(acc)
    await session.flush()
    await audit.record(session, Actor(user.id, user.full_name), "portal.register", "client_account", acc.id,
                       after={"phone": phone, "clientId": str(client_id) if client_id else None})
    access, _ = create_access_token(user_id=str(user.id), country=country, roles=["client"], agency_id=None)
    return {"token": access, "user": user_out(user)}


async def simulate_article_plans(session: AsyncSession, *, country: str, article_id: UUID,
                                 down_payment: int | None = None) -> dict[str, Any]:
    art = await session.get(Article, article_id)
    if art is None or not art.active:
        raise NotFound("Article introuvable.")
    async with databases.session(CENTRAL) as central:
        atype = (await central.execute(
            select(ArticleType).where(ArticleType.code == art.article_type_code)
        )).scalar_one_or_none()
        if atype is None:
            raise NotFound("Type d'article central introuvable.")
        plans = await plans_for_price(central, atype.id, country, art.sale_price)
    options: list[dict[str, Any]] = []
    for p in plans:
        min_down = apply_rate(art.sale_price, p.min_down_payment_bp, "up")
        down = max(min_down, down_payment) if down_payment is not None else min_down
        down = min(down, art.sale_price)
        base = art.sale_price - down
        financed = base + apply_rate(base, p.fees_bp, "up")
        options.append({
            "planId": p.id,
            "label": p.label,
            "frequency": p.frequency,
            "minDownPayment": min_down,
            "downPayment": down,
            "terms": [{"count": d, "installment": split_evenly(financed, d)[0],
                       "lastInstallment": split_evenly(financed, d)[-1], "total": down + financed}
                      for d in p.durations],
        })
    return {"articleId": art.id, "salePrice": art.sale_price, "currency": art.currency, "plans": options}


async def upsert_preferences(session: AsyncSession, *, client_id: UUID, data: dict[str, Any]) -> NotificationPreference:
    pref = (await session.execute(
        select(NotificationPreference).where(NotificationPreference.client_id == client_id)
    )).scalar_one_or_none()
    if pref is None:
        pref = NotificationPreference(client_id=client_id, **data)
        session.add(pref)
    else:
        for k, v in data.items():
            setattr(pref, k, v)
    await session.flush()
    return pref


async def create_interest(session: AsyncSession, *, actor: Actor, client_id: UUID,
                          article_id: UUID, message: str | None) -> Interest:
    art = await session.get(Article, article_id)
    if art is None or not art.active:
        raise NotFound("Article introuvable.")
    item = Interest(client_id=client_id, article_id=article_id, message=message, status="nouveau")
    session.add(item)
    await session.flush()
    await audit.record(session, actor, "portal.interest.create", "interest", item.id,
                       after={"articleId": str(article_id), "clientId": str(client_id)})
    return item


async def generate_monthly_statement(session: AsyncSession, *, client_id: UUID, month: date) -> MonthlyStatement:
    first_day = month.replace(day=1)
    existing = (await session.execute(
        select(MonthlyStatement).where(MonthlyStatement.client_id == client_id, MonthlyStatement.month == first_day)
    )).scalar_one_or_none()
    if existing:
        return existing
    stmt = MonthlyStatement(
        client_id=client_id, month=first_day,
        file_path=f"statements/{client_id}/{first_day:%Y-%m}.pdf",
    )
    session.add(stmt)
    await session.flush()
    return stmt
