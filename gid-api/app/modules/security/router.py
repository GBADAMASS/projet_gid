"""Routes du module 2 : /auth, /users, /roles, /permissions, /devices, /audit, /recycle-bin, /admin/backups."""
import csv
import io
from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select

from app.core import audit
from app.core.errors import NotFound
from app.core.deps import Ctx, CurrentCtx, DeviceHeader, require
from app.core.pagination import Page, PageParams, page_of, page_params, paginate
from app.core.schemas import Reason
from app.db.session import databases
from app.db.shared_models import AuditLog
from app.modules.security import auth_service, service
from app.modules.security.models import Agency, AppSetting, Device, Permission, RecycleBinItem, Role, User
from app.modules.security.schemas import (AgencyOut, AppearanceColors, AppearanceOut, AuditOut, BackupOut, ChainOut, DeviceOut, DeviceRegister, LoginIn,
                                          LogoutIn, MeOut, PasswordChangeIn, PermissionOut, RecycleOut, RefreshIn,
                                          RoleCreate, RoleOut, RolePermissionsIn, TokenOut, TwoFactorIn,
                                          TwoFactorRequired, UserCreate, UserCreated, UserListItem, UserUpdate)

router = APIRouter()
auth = APIRouter(prefix="/auth", tags=["Authentification"])


def _ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@auth.post("/login", response_model=TokenOut | TwoFactorRequired,
           summary="Connexion (téléphone, e-mail ou identifiant)")
async def login(body: LoginIn, request: Request, device: DeviceHeader = None) -> dict:
    result = await auth_service.login(body.login, body.password, country=body.country,
                                      device_id=body.device_id or device, ip=_ip(request))
    return result


@auth.post("/2fa/verify", response_model=TokenOut, summary="Valider le code 2FA")
async def verify_2fa(body: TwoFactorIn, request: Request, device: DeviceHeader = None) -> dict:
    return await auth_service.verify_two_factor(body.country, body.challenge_id, body.code,
                                                device_id=body.device_id or device, ip=_ip(request))


@auth.post("/refresh", response_model=TokenOut, summary="Jeton tournant")
async def refresh(body: RefreshIn, request: Request) -> dict:
    return await auth_service.refresh(body.refresh_token, ip=_ip(request))


@auth.post("/logout", status_code=204, summary="Déconnexion (révoque la session)")
async def logout(ctx: CurrentCtx, body: LogoutIn | None = None) -> None:
    await auth_service.logout(ctx.session, ctx.principal.user_id, body.refresh_token if body else None,
                              ctx.principal.actor)


@auth.get("/me", response_model=MeOut, summary="Utilisateur connecté et ses droits")
async def me(ctx: CurrentCtx) -> dict:
    user = await ctx.session.get(User, ctx.principal.user_id)
    assert user is not None
    await ctx.session.commit()  # enregistre la dernière activité de l'appareil
    return {"user": auth_service.user_out(user), "permissions": sorted(ctx.principal.permissions)}


@auth.post("/password", status_code=204, summary="Changer son mot de passe")
async def change_password(body: PasswordChangeIn, ctx: CurrentCtx) -> None:
    await auth_service.change_password(ctx.session, ctx.principal.user_id, body.current_password, body.new_password,
                                       ctx.principal.actor)


# ── Utilisateurs ───────────────────────────────────────────────────────────────────────

users = APIRouter(prefix="/users", tags=["Utilisateurs"])


@users.get("", response_model=Page[UserListItem])
async def list_users(ctx: Annotated[Ctx, Depends(require("security.users", "view"))],
                     params: Annotated[PageParams, Depends(page_params)],
                     q: str | None = None, role: str | None = None, status: str | None = None,
                     agency_id: Annotated[UUID | None, Query(alias="agencyId")] = None) -> dict:
    stmt = select(User).where(User.deleted_at.is_(None)).order_by(User.full_name)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(User.full_name.ilike(like), User.identifier.ilike(like), User.phone.ilike(like)))
    if role:
        stmt = stmt.where(User.roles.any(Role.code == role))
    if status:
        stmt = stmt.where(User.status == status)
    if agency_id:
        stmt = stmt.where(User.agency_id == agency_id)
    stmt = stmt.where(ctx.principal.agency_filter(User.agency_id) | User.agency_id.is_(None))
    rows, total = await paginate(ctx.session, stmt, params)
    return page_of([service.user_item(u) for u in rows], total, params)


@users.post("", response_model=UserCreated, status_code=201)
async def create_user(body: UserCreate, ctx: Annotated[Ctx, Depends(require("security.users", "create"))]) -> dict:
    user, temporary = await service.create_user(ctx.session, ctx.principal, body)
    await ctx.session.commit()
    return {"user": service.user_item(user), "temporary_password": temporary}


@users.get("/{user_id}", response_model=UserListItem)
async def get_user(user_id: UUID, ctx: Annotated[Ctx, Depends(require("security.users", "view"))]) -> dict:
    return service.user_item(await service.get_user(ctx.session, user_id))


@users.patch("/{user_id}", response_model=UserListItem)
async def update_user(user_id: UUID, body: UserUpdate,
                      ctx: Annotated[Ctx, Depends(require("security.users", "update"))]) -> dict:
    user = await service.update_user(ctx.session, ctx.principal, user_id, body)
    await ctx.session.commit()
    return service.user_item(user)


@users.delete("/{user_id}", status_code=204)
async def delete_user(user_id: UUID, body: Reason,
                      ctx: Annotated[Ctx, Depends(require("security.users", "update"))]) -> None:
    await service.delete_user(ctx.session, ctx.principal, user_id, body.reason)
    await ctx.session.commit()


# ── Rôles et droits ────────────────────────────────────────────────────────────────────

roles = APIRouter(tags=["Rôles et droits"])


@roles.get("/permissions", response_model=list[PermissionOut])
async def list_permissions(ctx: Annotated[Ctx, Depends(require("security.roles", "view"))]) -> list[dict]:
    rows = (await ctx.session.execute(select(Permission).order_by(Permission.screen, Permission.action))).scalars()
    return [{"code": p.code, "module": p.module, "screen": p.screen, "action": p.action, "label": p.label} for p in rows]


@roles.get("/roles", response_model=list[RoleOut])
async def list_roles(ctx: Annotated[Ctx, Depends(require("security.roles", "view"))]) -> list[dict]:
    return [service.role_out(r) for r in (await ctx.session.execute(select(Role).order_by(Role.id))).scalars()]


@roles.post("/roles", response_model=RoleOut, status_code=201)
async def create_role(body: RoleCreate, ctx: Annotated[Ctx, Depends(require("security.roles", "create"))]) -> dict:
    role = await service.create_role(ctx.session, ctx.principal, body)
    await ctx.session.commit()
    return service.role_out(role)


@roles.put("/roles/{role_id}/permissions", response_model=RoleOut)
async def set_permissions(role_id: int, body: RolePermissionsIn,
                          ctx: Annotated[Ctx, Depends(require("security.roles", "update"))]) -> dict:
    role = await service.set_role_permissions(ctx.session, ctx.principal, role_id, body.permissions, body.reason)
    await ctx.session.commit()
    return service.role_out(role)


# ── Appareils ──────────────────────────────────────────────────────────────────────────

devices = APIRouter(prefix="/devices", tags=["Appareils"])


@devices.post("/register", response_model=DeviceOut, status_code=201, summary="Enregistrer son appareil")
async def register_device(body: DeviceRegister, ctx: CurrentCtx) -> Device:
    device = await service.register_device(ctx.session, ctx.principal, body.fingerprint, body.label, body.platform)
    await ctx.session.commit()
    return device


@devices.get("", response_model=Page[DeviceOut])
async def list_devices(ctx: Annotated[Ctx, Depends(require("security.devices", "view"))],
                       params: Annotated[PageParams, Depends(page_params)],
                       status: str | None = None,
                       user_id: Annotated[UUID | None, Query(alias="userId")] = None) -> dict:
    # Le superviseur ne voit que les appareils des comptes de son périmètre d'agences.
    stmt = (select(Device, User.full_name).join(User, User.id == Device.user_id)
            .where(ctx.principal.agency_filter(User.agency_id) | User.agency_id.is_(None))
            .order_by(Device.created_at.desc()))
    if status:
        stmt = stmt.where(Device.status == status)
    if user_id:
        stmt = stmt.where(Device.user_id == user_id)
    total = (await ctx.session.execute(select(func.count()).select_from(stmt.subquery()))).scalar_one()
    rows = (await ctx.session.execute(stmt.offset((params.page - 1) * params.size).limit(params.size))).all()
    items = [DeviceOut.model_validate(d).model_copy(update={"user_label": name}) for d, name in rows]
    return page_of(items, total, params)


async def _device_action(device_id: UUID, status: str, body: Reason, ctx: Ctx) -> Device:
    device = await service.set_device_status(ctx.session, ctx.principal, device_id, status, body.reason)
    await ctx.session.commit()
    return device


@devices.post("/{device_id}/lock", response_model=DeviceOut, summary="Verrouiller à distance")
async def lock_device(device_id: UUID, body: Reason,
                      ctx: Annotated[Ctx, Depends(require("security.devices", "update"))]) -> Device:
    return await _device_action(device_id, "locked", body, ctx)


@devices.post("/{device_id}/unlock", response_model=DeviceOut, summary="Déverrouiller")
async def unlock_device(device_id: UUID, body: Reason,
                        ctx: Annotated[Ctx, Depends(require("security.devices", "update"))]) -> Device:
    return await _device_action(device_id, "active", body, ctx)


@devices.post("/{device_id}/wipe", response_model=DeviceOut,
              summary="Effacer à distance (l'application supprime ses données locales à la prochaine connexion)")
async def wipe_device(device_id: UUID, body: Reason,
                      ctx: Annotated[Ctx, Depends(require("security.devices", "validate"))]) -> Device:
    return await _device_action(device_id, "wiped", body, ctx)


# ── Audit ──────────────────────────────────────────────────────────────────────────────

audit_router = APIRouter(prefix="/audit", tags=["Journal d'audit"])


def _audit_query(action: str | None, object_type: str | None, object_id: str | None, user_id: UUID | None,
                 since: datetime | None, until: datetime | None):
    stmt = select(AuditLog).order_by(AuditLog.seq.desc())
    if action:
        stmt = stmt.where(AuditLog.action.startswith(action))
    if object_type:
        stmt = stmt.where(AuditLog.object_type == object_type)
    if object_id:
        stmt = stmt.where(AuditLog.object_id == object_id)
    if user_id:
        stmt = stmt.where(AuditLog.user_id == user_id)
    if since:
        stmt = stmt.where(AuditLog.occurred_at >= since)
    if until:
        stmt = stmt.where(AuditLog.occurred_at <= until)
    return stmt


@audit_router.get("", response_model=Page[AuditOut])
async def list_audit(ctx: Annotated[Ctx, Depends(require("security.audit", "view"))],
                     params: Annotated[PageParams, Depends(page_params)],
                     action: str | None = None, object_type: Annotated[str | None, Query(alias="objectType")] = None,
                     object_id: Annotated[str | None, Query(alias="objectId")] = None,
                     user_id: Annotated[UUID | None, Query(alias="userId")] = None,
                     since: datetime | None = None, until: datetime | None = None) -> dict:
    rows, total = await paginate(ctx.session, _audit_query(action, object_type, object_id, user_id, since, until), params)
    return page_of([AuditOut.model_validate(r) for r in rows], total, params)


@audit_router.get("/export", summary="Export CSV (droit « exporter »)")
async def export_audit(ctx: Annotated[Ctx, Depends(require("security.audit", "export"))],
                       action: str | None = None, since: datetime | None = None,
                       until: datetime | None = None) -> StreamingResponse:
    rows = (await ctx.session.execute(_audit_query(action, None, None, None, since, until).limit(50_000))).scalars()
    buf = io.StringIO()
    writer = csv.writer(buf, delimiter=";")
    writer.writerow(["seq", "horodatage", "utilisateur", "appareil", "action", "objet", "identifiant", "motif", "hash"])
    for r in rows:
        writer.writerow([r.seq, r.occurred_at.isoformat(), r.user_label or "", r.device_id or "", r.action,
                         r.object_type, r.object_id or "", r.reason or "", r.hash])
    await audit.record(ctx.session, ctx.principal.actor, "audit.export", "audit_log", None)
    await ctx.session.commit()
    return StreamingResponse(iter(["﻿" + buf.getvalue()]), media_type="text/csv; charset=utf-8",
                             headers={"Content-Disposition": 'attachment; filename="journal-audit.csv"'})


@audit_router.get("/verify", response_model=ChainOut, summary="Vérifier l'intégrité de la chaîne")
async def verify_audit(ctx: Annotated[Ctx, Depends(require("security.audit", "view"))]) -> audit.ChainReport:
    return await audit.verify_chain(ctx.session)


# ── Corbeille et sauvegardes ───────────────────────────────────────────────────────────

bin_router = APIRouter(prefix="/recycle-bin", tags=["Corbeille"])


@bin_router.get("", response_model=Page[RecycleOut])
async def list_bin(ctx: Annotated[Ctx, Depends(require("security.recycle_bin", "view"))],
                   params: Annotated[PageParams, Depends(page_params)]) -> dict:
    stmt = select(RecycleBinItem).where(RecycleBinItem.restored_at.is_(None)).order_by(RecycleBinItem.deleted_at.desc())
    rows, total = await paginate(ctx.session, stmt, params)
    return page_of([RecycleOut.model_validate(r) for r in rows], total, params)


@bin_router.post("/{item_id}/restore", response_model=RecycleOut)
async def restore_item(item_id: UUID,
                       ctx: Annotated[Ctx, Depends(require("security.recycle_bin", "update"))]) -> RecycleBinItem:
    item = await service.restore(ctx.session, ctx.principal, item_id)
    await ctx.session.commit()
    return item


backups_router = APIRouter(prefix="/admin/backups", tags=["Sauvegardes"])


@backups_router.get("", response_model=list[BackupOut])
async def list_backups(ctx: Annotated[Ctx, Depends(require("security.backups", "view"))]) -> list:
    from app.modules.security.backups import latest
    return await latest(ctx.principal.country)


@backups_router.get("/policy", summary="Politique de sauvegarde : fréquence et rétention")
async def backup_policy(ctx: Annotated[Ctx, Depends(require("security.backups", "view"))]) -> dict:
    from app.core.config import get_settings
    s = get_settings()
    return {"schedule": "Chaque nuit à 01:30 (heure du serveur)", "retentionDays": s.backup_retention_days,
            "keepMin": s.backup_keep_min, "restoreTest": True}


@backups_router.post("", status_code=202, summary="Lancer une sauvegarde (tâche de fond)")
async def start_backup(ctx: Annotated[Ctx, Depends(require("security.backups", "create"))]) -> dict:
    from app.worker import backup_country
    backup_country.delay(ctx.principal.country)
    await audit.record(ctx.session, ctx.principal.actor, "backup.request", "backup_run", None)
    await ctx.session.commit()
    return {"detail": "Sauvegarde lancée. Le résultat apparaîtra dans la liste."}


# ── Agences (référentiel du pays, lu par les formulaires) ───────────────────────────────

agencies = APIRouter(prefix="/agencies", tags=["Agences"])


@agencies.get("", response_model=list[AgencyOut], summary="Agences du pays (filtrées par le périmètre)")
async def list_agencies(ctx: CurrentCtx) -> list[dict]:
    stmt = select(Agency).where(ctx.principal.agency_filter(Agency.id)).order_by(Agency.name)
    return [{"id": a.id, "code": a.code, "name": a.name, "city": a.city, "country": ctx.principal.country,
             "active": a.active} for a in (await ctx.session.execute(stmt)).scalars()]


# ── Paramètres d'apparence (couleurs de l'interface, par pays) ───────────────────────────

settings_router = APIRouter(prefix="/settings", tags=["Paramètres"])


@settings_router.get("/appearance", response_model=AppearanceOut,
                     summary="Couleurs de l'interface du pays — public, lu avant la connexion")
async def get_appearance(country: Annotated[str, Query(min_length=2, max_length=2)]) -> dict:
    code = country.upper()
    if code not in databases.countries():
        raise NotFound("Pays inconnu.")
    async with databases.session(code) as session:
        row = await session.get(AppSetting, "appearance")
    return {"country": code, "colors": row.value if row else None, "updated_at": row.updated_at if row else None}


@settings_router.put("/appearance", response_model=AppearanceOut, summary="Enregistrer les couleurs du pays")
async def put_appearance(body: AppearanceColors,
                         ctx: Annotated[Ctx, Depends(require("security.settings", "update"))]) -> dict:
    row = await ctx.session.get(AppSetting, "appearance")
    before = row.value if row else None
    value = body.model_dump()
    if row is None:
        row = AppSetting(key="appearance", value=value, updated_by=ctx.principal.user_id)
        ctx.session.add(row)
    else:
        row.value, row.updated_by = value, ctx.principal.user_id
    await ctx.session.flush()
    await audit.record(ctx.session, ctx.principal.actor, "settings.appearance", "app_setting", None,
                       before=before, after=value)
    await ctx.session.commit()
    await ctx.session.refresh(row)
    return {"country": ctx.principal.country, "colors": row.value, "updated_at": row.updated_at}


for sub in (auth, users, roles, devices, agencies, settings_router, audit_router, bin_router, backups_router):
    router.include_router(sub)
