"""Utilisateurs, rôles, appareils, corbeille (module 2). Toute modification est auditée."""
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import audit
from app.core.config import get_settings
from app.core.deps import Principal
from app.core.errors import BusinessRule, Conflict, Forbidden, NotFound
from app.core.security import hash_password, random_token
from app.modules.security.models import Agency, Device, Permission, RecycleBinItem, Role, User, UserScope
from app.modules.security.roles import front_role
from app.modules.security.schemas import RoleCreate, UserCreate, UserUpdate

USER_AUDIT_FIELDS = ["identifier", "phone", "email", "full_name", "status", "agency_id", "two_factor_enabled"]


def user_snapshot(user: User) -> dict[str, Any]:
    snap = audit.snapshot(user, USER_AUDIT_FIELDS)
    snap["roles"] = sorted(r.code for r in user.roles)
    snap["scopes"] = sorted(str(s.agency_id) for s in user.scopes)
    return snap


def user_item(user: User) -> dict[str, Any]:
    codes = [r.code for r in user.roles]
    locked = user.locked_until is not None and user.locked_until > datetime.now(UTC)
    return {"id": user.id, "identifier": user.identifier, "phone": user.phone, "email": user.email,
            "full_name": user.full_name,
            "status": user.status, "role": front_role(codes), "roles": codes, "country": user.country_code,
            "agency_id": user.agency_id, "two_factor_enabled": user.two_factor_enabled, "locked": locked,
            "last_login_at": user.last_login_at}


async def _roles(session: AsyncSession, codes: list[str]) -> list[Role]:
    roles = list((await session.execute(select(Role).where(Role.code.in_(codes)))).scalars())
    missing = set(codes) - {r.code for r in roles}
    if missing:
        raise BusinessRule(f"Rôle(s) inconnu(s) : {', '.join(sorted(missing))}.", fields={"roles": "Rôle inconnu."})
    return roles


async def _check_agencies(session: AsyncSession, ids: list[UUID]) -> None:
    if not ids:
        return
    found = set((await session.execute(select(Agency.id).where(Agency.id.in_(ids)))).scalars())
    if set(ids) - found:
        raise BusinessRule("Agence inconnue dans ce pays.", fields={"agencyIds": "Agence inconnue."})


def _guard_escalation(principal: Principal, roles: list[Role]) -> None:
    """On ne donne pas un rôle plus puissant que le sien : seul l'administrateur central attribue admin_central."""
    if any(r.code == "admin_central" for r in roles) and "admin_central" not in principal.roles:
        raise Forbidden("Seul l'administrateur central peut attribuer ce rôle.", code="escalade")


def _apply_scopes(user: User, all_agencies: bool, agency_ids: list[UUID]) -> None:
    user.scopes.clear()
    if all_agencies:
        user.scopes.append(UserScope(agency_id=None))
    else:
        user.scopes.extend(UserScope(agency_id=a) for a in dict.fromkeys(agency_ids))


async def create_user(session: AsyncSession, principal: Principal, data: UserCreate) -> tuple[User, str | None]:
    roles = await _roles(session, data.roles)
    _guard_escalation(principal, roles)
    await _check_agencies(session, [a for a in [data.agency_id, *data.agency_ids] if a])
    temporary = None if data.password else random_token(9)
    user = User(identifier=data.identifier.strip().lower(), phone=data.phone,
                email=data.email.lower() if data.email else None, full_name=data.full_name.strip(),
                password_hash=hash_password(data.password or temporary or ""), must_change_password=temporary is not None,
                country_code=principal.country, agency_id=data.agency_id, two_factor_enabled=data.two_factor_enabled,
                roles=roles, scopes=[])
    _apply_scopes(user, data.all_agencies, data.agency_ids)
    session.add(user)
    try:
        await session.flush()
    except IntegrityError as exc:
        raise Conflict("Identifiant, téléphone ou e-mail déjà utilisé.", fields={"identifier": "Déjà utilisé."}) from exc
    await audit.record(session, principal.actor, "user.create", "app_user", user.id, after=user_snapshot(user))
    return user, temporary


async def get_user(session: AsyncSession, user_id: UUID) -> User:
    user = await session.get(User, user_id)
    if user is None or user.deleted_at is not None:
        raise NotFound("Utilisateur introuvable.")
    return user


async def update_user(session: AsyncSession, principal: Principal, user_id: UUID, data: UserUpdate) -> User:
    user = await get_user(session, user_id)
    before = user_snapshot(user)
    sensitive_change = data.roles is not None or data.status is not None
    if sensitive_change and not (data.reason and data.reason.strip()):
        raise BusinessRule("Un motif est obligatoire pour changer les rôles ou le statut.",
                           code="motif_obligatoire", fields={"reason": "Motif obligatoire."})
    if user.id == principal.user_id and (data.status == "suspended" or data.roles is not None):
        raise Forbidden("Vous ne pouvez pas modifier vos propres rôles ni suspendre votre compte.")
    if data.roles is not None:
        roles = await _roles(session, data.roles)
        _guard_escalation(principal, roles)
        user.roles = roles
    for attr in ("full_name", "phone", "status", "two_factor_enabled"):
        value = getattr(data, attr)
        if value is not None:
            setattr(user, attr, value)
    if "email" in data.model_fields_set:
        user.email = data.email.lower() if data.email else None
    if data.unlock:
        user.failed_attempts, user.locked_until = 0, None
    if "agency_id" in data.model_fields_set:
        await _check_agencies(session, [data.agency_id] if data.agency_id else [])
        user.agency_id = data.agency_id
    if data.all_agencies is not None or data.agency_ids is not None:
        await _check_agencies(session, data.agency_ids or [])
        _apply_scopes(user, bool(data.all_agencies), data.agency_ids or [])
    try:
        await session.flush()
    except IntegrityError as exc:
        raise Conflict("Téléphone ou e-mail déjà utilisé par un autre compte.", fields={"email": "Déjà utilisé."}) from exc
    await audit.record(session, principal.actor, "user.update", "app_user", user.id, before=before,
                       after=user_snapshot(user), reason=data.reason)
    return user


async def delete_user(session: AsyncSession, principal: Principal, user_id: UUID, reason: str) -> None:
    """Suppression logique + corbeille (SEC-07) : le compte est restaurable, l'historique reste intact."""
    user = await get_user(session, user_id)
    if user.id == principal.user_id:
        raise Forbidden("Vous ne pouvez pas supprimer votre propre compte.")
    snap = user_snapshot(user)
    user.status, user.deleted_at = "deleted", datetime.now(UTC)
    session.add(RecycleBinItem(object_type="app_user", object_id=str(user.id), label=user.full_name,
                               snapshot=snap, deleted_by=principal.user_id, reason=reason))
    await audit.record(session, principal.actor, "user.delete", "app_user", user.id, before=snap, reason=reason,
                       require_reason=True)


async def restore(session: AsyncSession, principal: Principal, item_id: UUID) -> RecycleBinItem:
    item = await session.get(RecycleBinItem, item_id)
    if item is None or item.restored_at is not None:
        raise NotFound("Élément introuvable ou déjà restauré.")
    handler = RESTORERS.get(item.object_type)
    if handler is None:
        raise BusinessRule(f"La restauration des objets « {item.object_type} » n'est pas encore prise en charge.")
    await handler(session, item)
    item.restored_at, item.restored_by = datetime.now(UTC), principal.user_id
    await audit.record(session, principal.actor, "recycle_bin.restore", item.object_type, item.object_id)
    return item


async def _restore_user(session: AsyncSession, item: RecycleBinItem) -> None:
    user = await session.get(User, UUID(item.object_id))
    if user is None:
        raise NotFound("Utilisateur introuvable.")
    user.status, user.deleted_at = "active", None


# Chaque module ajoute ici la restauration de ses objets : RESTORERS["article"] = ma_fonction
RESTORERS = {"app_user": _restore_user}


# ── Rôles ──────────────────────────────────────────────────────────────────────────────

def role_out(role: Role) -> dict[str, Any]:
    return {"id": role.id, "code": role.code, "label": role.label, "sensitive": role.sensitive, "system": role.system,
            "permissions": sorted(p.code for p in role.permissions)}


async def _permissions(session: AsyncSession, codes: list[str]) -> list[Permission]:
    perms = list((await session.execute(select(Permission))).scalars())
    by_code = {p.code: p for p in perms}
    unknown = [c for c in codes if c not in by_code]
    if unknown:
        raise BusinessRule(f"Droit(s) inconnu(s) : {', '.join(unknown[:5])}.", fields={"permissions": "Droit inconnu."})
    return [by_code[c] for c in dict.fromkeys(codes)]


def _guard_grants(principal: Principal, before: set[str], after: set[str], role_code: str | None = None) -> None:
    """Pas d'élévation : on n'accorde que des droits qu'on détient soi-même (seul l'administrateur central
    est exempté), et on ne se retire pas à soi-même la gestion des rôles."""
    if "admin_central" not in principal.roles:
        extra = sorted((after - before) - principal.permissions)
        if extra:
            raise Forbidden(f"Vous ne pouvez pas accorder des droits que vous n'avez pas : {', '.join(extra[:5])}.",
                            code="escalade", fields={"permissions": "Droits non détenus."})
    if role_code in principal.roles and "security.roles:update" in before - after:
        raise Forbidden("Vous ne pouvez pas retirer à votre propre rôle la gestion des rôles.", code="auto_blocage")


async def create_role(session: AsyncSession, principal: Principal, data: RoleCreate) -> Role:
    _guard_grants(principal, set(), set(data.permissions))
    role = Role(code=data.code, label=data.label, sensitive=data.sensitive, system=False,
                permissions=await _permissions(session, data.permissions))
    session.add(role)
    try:
        await session.flush()
    except IntegrityError as exc:
        raise Conflict("Ce code de rôle existe déjà.", fields={"code": "Déjà utilisé."}) from exc
    await audit.record(session, principal.actor, "role.create", "role", role.id, after=role_out(role))
    return role


async def set_role_permissions(session: AsyncSession, principal: Principal, role_id: int, codes: list[str],
                               reason: str) -> Role:
    role = await session.get(Role, role_id)
    if role is None:
        raise NotFound("Rôle introuvable.")
    if role.code == "admin_central" and "admin_central" not in principal.roles:
        raise Forbidden("Seul l'administrateur central modifie ce rôle.")
    before = role_out(role)
    _guard_grants(principal, set(before["permissions"]), set(codes), role.code)
    role.permissions = await _permissions(session, codes)
    await session.flush()
    await audit.record(session, principal.actor, "role.permissions", "role", role.id, before=before,
                       after=role_out(role), reason=reason, require_reason=True)
    return role


# ── Appareils ──────────────────────────────────────────────────────────────────────────

async def register_device(session: AsyncSession, principal: Principal, fingerprint: str, label: str,
                          platform: str | None) -> Device:
    device = (await session.execute(select(Device).where(Device.fingerprint == fingerprint))).scalar_one_or_none()
    if device is not None:
        if device.user_id != principal.user_id:
            raise Conflict("Cet appareil est déjà enregistré pour un autre utilisateur.")
        if device.status != "active":
            raise BusinessRule("Cet appareil est verrouillé ou effacé.", code="appareil_bloque")
        device.label, device.platform = label, platform
        return device
    settings = get_settings()
    if settings.enforce_devices and settings.device_roles & set(principal.roles):
        active = (await session.execute(select(func.count()).select_from(Device).where(
            Device.user_id == principal.user_id, Device.status == "active"))).scalar_one()
        if active >= settings.max_devices_per_user:
            raise Forbidden("Nouvel appareil non autorisé. Demandez à votre superviseur de libérer l'ancien téléphone.",
                            code="appareil_non_autorise")
    device = Device(user_id=principal.user_id, fingerprint=fingerprint, label=label, platform=platform)
    session.add(device)
    await session.flush()
    await audit.record(session, principal.actor, "device.register", "device", device.id,
                       after={"fingerprint": fingerprint, "label": label})
    return device


async def set_device_status(session: AsyncSession, principal: Principal, device_id: UUID, status: str,
                            reason: str) -> Device:
    device = await session.get(Device, device_id)
    if device is None:
        raise NotFound("Appareil introuvable.")
    if device.status == "wiped" and status != "wiped":
        raise BusinessRule("Un appareil effacé ne peut pas être réactivé : il doit être enregistré à nouveau.")
    before = {"status": device.status}
    device.status = status
    if status == "wiped":
        device.wipe_requested_at = datetime.now(UTC)
    await audit.record(session, principal.actor, f"device.{ {'locked': 'lock', 'wiped': 'wipe'}.get(status, 'unlock') }",
                       "device", device.id, before=before, after={"status": status}, reason=reason,
                       require_reason=True)
    return device
