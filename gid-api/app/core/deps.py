"""Dépendances FastAPI : utilisateur courant, base de SON pays, contrôle des droits.

    @router.post("/stock/receipts")
    async def create_receipt(body: ReceiptIn, ctx: Ctx = Depends(require("stock.receipts", "create"))):
        ... ctx.session  # session sur la base du pays de l'utilisateur, et seulement celle-là
        ... ctx.principal.actor  # pour l'audit
        ... ctx.principal.agency_filter(Model.agency_id)  # périmètre par agence

Le pays vient du jeton, jamais d'un paramètre de la requête : aucun accès croisé possible.
"""
from collections.abc import AsyncIterator, Callable, Coroutine
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Annotated, Any
from uuid import UUID

from fastapi import Depends, Header, Request
from sqlalchemy import ColumnElement, select, true
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.audit import Actor
from app.core.config import get_settings
from app.core.errors import Forbidden, Locked, Unauthorized
from app.core.security import decode_access_token
from app.db.session import databases


@dataclass
class Principal:
    user_id: UUID
    country: str
    label: str
    roles: list[str]
    agency_id: UUID | None
    permissions: set[str]
    all_agencies: bool = False
    agency_ids: set[UUID] = field(default_factory=set)
    device_id: str | None = None
    ip: str | None = None

    def can(self, screen: str, action: str) -> bool:
        return f"{screen}:{action}" in self.permissions

    @property
    def actor(self) -> Actor:
        return Actor(self.user_id, self.label, self.device_id, self.ip)

    def agency_filter(self, column: Any) -> ColumnElement[bool]:
        """Filtre SQL du périmètre par agence (SEC-03)."""
        if self.all_agencies:
            return true()
        return column.in_(self.agency_ids or {self.agency_id})


@dataclass
class Ctx:
    principal: Principal
    session: AsyncSession


DeviceHeader = Annotated[str | None, Header(alias="X-Device-Id", max_length=120)]


def _bearer(request: Request) -> str:
    auth = request.headers.get("Authorization", "")
    scheme, _, token = auth.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise Unauthorized("Authentification requise.")
    return token


async def load_principal(session: AsyncSession, claims: dict[str, Any], *, device_id: str | None,
                         ip: str | None) -> Principal:
    from app.modules.security.models import Device, User  # import tardif : modèles chargés au démarrage

    user = await session.get(User, UUID(claims["sub"]))
    if user is None or user.status != "active":
        raise Unauthorized("Compte inactif ou supprimé.", code="compte_inactif")
    device = device_id or claims.get("dev")
    row = None
    if device:
        row = (await session.execute(select(Device).where(Device.fingerprint == device))).scalar_one_or_none()
        if row is not None:
            if row.status != "active":
                raise Locked("Cet appareil est verrouillé ou effacé. Contactez votre administrateur.",
                             code="appareil_bloque")
            if row.user_id != user.id:
                raise Forbidden("Cet appareil est enregistré au nom d'un autre utilisateur.",
                                code="appareil_autre_compte")
            row.last_seen_at = datetime.now(UTC)
    settings = get_settings()
    if row is None and settings.enforce_devices and any(r.code in settings.device_roles for r in user.roles):
        raise Unauthorized("Appareil non reconnu : reconnectez-vous depuis votre téléphone enregistré.",
                           code="appareil_non_autorise")
    permissions = {p.code for role in user.roles for p in role.permissions}
    scopes = user.scopes
    return Principal(
        user_id=user.id, country=user.country_code, label=user.full_name, roles=[r.code for r in user.roles],
        agency_id=user.agency_id, permissions=permissions,
        all_agencies=any(s.agency_id is None for s in scopes),
        agency_ids={s.agency_id for s in scopes if s.agency_id} | ({user.agency_id} if user.agency_id else set()),
        device_id=device, ip=ip,
    )


async def get_ctx(request: Request, x_device_id: DeviceHeader = None) -> AsyncIterator[Ctx]:
    claims = decode_access_token(_bearer(request))
    async with databases.session(claims["cty"]) as session:
        principal = await load_principal(session, claims, device_id=x_device_id,
                                         ip=request.client.host if request.client else None)
        yield Ctx(principal, session)


def require(screen: str, action: str = "view") -> Callable[..., Coroutine[Any, Any, Ctx]]:
    """Contrôle de droit côté serveur : écran × action. Refus = 403 en français."""

    async def dependency(ctx: Annotated[Ctx, Depends(get_ctx)]) -> Ctx:
        if not ctx.principal.can(screen, action):
            raise Forbidden("Vous n'avez pas le droit d'effectuer cette action.", code="droit_manquant",
                            fields={"permission": f"{screen}:{action}"})
        return ctx

    return dependency


CurrentCtx = Annotated[Ctx, Depends(get_ctx)]
