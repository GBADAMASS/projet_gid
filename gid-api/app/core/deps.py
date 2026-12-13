"""Dépendances FastAPI : utilisateur courant, base de SON pays, contrôle des droits.

    @router.post("/stock/receipts")
    async def create_receipt(body: ReceiptIn, ctx: Ctx = Depends(require("stock.receipts", "create"))):
        ... ctx.session  # session sur la base du pays de l'utilisateur, et seulement celle-là
        ... ctx.principal.actor  # pour l'audit
        ... ctx.principal.agency_filter(Model.agency_id)  # périmètre par agence

Le pays vient du jeton, jamais d'un paramètre de la requête : aucun accès croisé possible.
"""
from collections.abc import AsyncIterator, Callable, Coroutine
from dataclasses import dataclass, field, replace
from datetime import UTC, datetime
from typing import Annotated, Any
from uuid import UUID

from fastapi import Depends, Header, Request
from sqlalchemy import ColumnElement, select, true
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.audit import Actor
from app.core.config import get_settings
from app.core.errors import Forbidden, Locked, NotFound, Unauthorized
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


CountryHeader = Annotated[str | None, Header(alias="X-Country", min_length=2, max_length=2)]

# Rôles autorisés à travailler sur la base d'un autre pays (en-tête X-Country) : groupe, pas pays.
CROSS_COUNTRY_ROLES = {"admin_central", "direction"}
# Routes toujours servies par la base d'origine du compte (le compte n'existe que là).
HOME_ONLY_PREFIXES = ("/api/v1/auth", "/api/v1/devices/register")


async def get_ctx(request: Request, x_device_id: DeviceHeader = None,
                  x_country: CountryHeader = None) -> AsyncIterator[Ctx]:
    """Session de la base du pays. Le pays vient du jeton ; un compte de groupe (administrateur central,
    direction) peut viser un autre pays avec X-Country : ses droits restent ceux de son compte, son
    périmètre devient tout le pays visé, et ses actions sont journalisées dans la base de ce pays."""
    claims = decode_access_token(_bearer(request))
    home = claims["cty"]
    target = (x_country or home).upper()
    if request.url.path.startswith(HOME_ONLY_PREFIXES):
        target = home
    async with databases.session(home) as session:
        principal = await load_principal(session, claims, device_id=x_device_id,
                                         ip=request.client.host if request.client else None)
        if target == home:
            yield Ctx(principal, session)
            return
        if target not in databases.countries():
            raise NotFound("Pays inconnu.", fields={"country": target})
        if not CROSS_COUNTRY_ROLES & set(principal.roles):
            raise Forbidden("Votre compte est limité aux données de votre pays.", code="pays_interdit")
        await session.commit()  # dernière activité de l'appareil
    visiting = replace(principal, country=target, agency_id=None, all_agencies=True, agency_ids=set())
    async with databases.session(target) as session:
        yield Ctx(visiting, session)


def require(screen: str, action: str = "view") -> Callable[..., Coroutine[Any, Any, Ctx]]:
    """Contrôle de droit côté serveur : écran × action. Refus = 403 en français."""

    async def dependency(ctx: Annotated[Ctx, Depends(get_ctx)]) -> Ctx:
        if not ctx.principal.can(screen, action):
            raise Forbidden("Vous n'avez pas le droit d'effectuer cette action.", code="droit_manquant",
                            fields={"permission": f"{screen}:{action}"})
        return ctx

    return dependency


CurrentCtx = Annotated[Ctx, Depends(get_ctx)]
