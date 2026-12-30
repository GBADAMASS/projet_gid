"""Router pour le module CLI."""
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import Ctx, get_ctx, require
from app.core.modules import module_enabled
from app.modules.cli.schemas import (
    BatchValidationResult,
    BiometricRecord,
    Client,
    ClientBiometric,
    ClientCard,
    ClientConsent,
    ClientCreate,
    ClientLedger,
    ClientList,
    ClientUpdate,
    DuplicateError,
    DuplicateList,
    Error,
    ProductDetail,
    RegularityScore,
    SyncResult,
    ValidationDecision,
)
from app.modules.cli.service import ClientService
from app.modules.cli.models import Client as ClientModel
from app.modules.cli.models import ClientCard as ClientCardModel
from app.modules.cli.models import RegularityScore as RegularityScoreModel

router = APIRouter(prefix="/clients", tags=["clients"])
census_router = APIRouter(prefix="/census", tags=["census"])
ledger_router = APIRouter(prefix="/ledger", tags=["ledger"])

# Instance du service (injection de dépendances à faire plus tard)
client_service = ClientService()


def require_cli_enabled(ctx: Ctx = Depends(get_ctx)):
    """Vérifie que le module CLI est activé dans le pays."""
    if not module_enabled("cli"):
        raise HTTPException(status_code=403, detail="Module CLI non activé dans ce pays")
    return ctx


@router.post("", response_model=Client, status_code=201)
async def create_client(
    data: ClientCreate,
    ctx: Ctx = Depends(require_cli_enabled),
):
    """Crée un client (CLI-01)."""
    ctx = await require("cli.clients", "create")(ctx)
    return await client_service.create_client(
        ctx.session, 
        data, 
        ctx.principal.user_id,
        ctx.principal.roles,
        ctx.principal.agency_id,
    )


@router.get("", response_model=ClientList)
async def list_clients(
    status: str | None = None,
    commercial_id: UUID | None = None,
    agency_id: UUID | None = None,
    search: str | None = None,
    size: int = Query(50, ge=1, le=100),
    page: int = Query(1, ge=1),
    ctx: Ctx = Depends(require_cli_enabled),
):
    """Liste les clients avec pagination conforme au socle ({size, pages})."""
    ctx = await require("cli.clients", "view")(ctx)
    # Pour l'instant, retourne une liste vide
    return ClientList(items=[], total=0, per_page=size, total_pages=0, page=page)


@router.get("/duplicates", response_model=DuplicateList)
async def find_duplicates(
    phone: str | None = None,
    piece: str | None = None,
    gps_lat: float | None = None,
    gps_lon: float | None = None,
    gps_radius: int = Query(100, ge=1, le=1000),
    ctx: Ctx = Depends(require_cli_enabled),
):
    """Recherche les doublons potentiels (CLI-03, CLI-04)."""
    ctx = await require("cli.clients", "view")(ctx)
    phone_norm = "".join(ch for ch in (phone or "") if ch.isdigit()) or None
    piece_norm = "".join(ch for ch in (piece or "").upper() if ch.isalnum()) or None
    gps = f"{gps_lat},{gps_lon}" if gps_lat and gps_lon else None
    alerts = await client_service.check_duplicates(ctx.session, phone_norm, piece_norm, gps, gps_radius)
    return DuplicateList(items=alerts)


@router.get("/{id}", response_model=Client)
async def get_client(
    id: UUID,
    ctx: Ctx = Depends(require_cli_enabled),
):
    """Récupère un client avec filtre de périmètre (IDOR)."""
    ctx = await require("cli.clients", "view")(ctx)
    client = await ctx.session.get(ClientModel, id)
    if not client:
        raise HTTPException(status_code=404, detail="Client non trouvé")

    # Périmètre : un agent ne peut lire que ses propres clients
    if "agent" in ctx.principal.roles:
        if client.commercial_id != ctx.principal.user_id:
            raise HTTPException(status_code=404, detail="Client non trouvé")

    # Périmètre : un superviseur ne peut lire que les clients de son agence
    if "superviseur" in ctx.principal.roles:
        if client.agency_id not in ctx.principal.agency_ids:
            raise HTTPException(status_code=404, detail="Client non trouvé")

    return client


@router.patch("/{id}", response_model=Client)
async def update_client(
    id: UUID,
    data: ClientUpdate,
    ctx: Ctx = Depends(require_cli_enabled),
):
    """Modifie un client."""
    ctx = await require("cli.clients", "update")(ctx)
    client = await ctx.session.get(ClientModel, id)
    if not client:
        raise HTTPException(status_code=404, detail="Client non trouvé")
    # Pour l'instant, pas de mise à jour réelle
    return client


@router.post("/{id}/biometric", response_model=ClientBiometric, status_code=201)
async def record_biometric(
    id: UUID,
    data: BiometricRecord,
    ctx: Ctx = Depends(require_cli_enabled),
):
    """Enregistre l'empreinte biométrique (CLI-02)."""
    ctx = await require("cli.clients", "create")(ctx)
    return await client_service.record_biometric(
        ctx.session, 
        id, 
        data, 
        ctx.principal.user_id,
        ctx.principal.roles,
        ctx.principal.agency_ids,
    )


@router.post("/{id}/validate", response_model=Client)
async def validate_client(
    id: UUID,
    reason: str | None = None,
    ctx: Ctx = Depends(require_cli_enabled),
):
    """Valide un client (CLI-05)."""
    ctx = await require("cli.census", "validate")(ctx)
    return await client_service.validate_client(
        ctx.session, 
        id, 
        "valide", 
        reason, 
        ctx.principal.user_id,
        ctx.principal.roles,
        ctx.principal.agency_ids,
    )


@router.post("/{id}/reject", response_model=Client)
async def reject_client(
    id: UUID,
    reason: str,
    ctx: Ctx = Depends(require_cli_enabled),
):
    """Rejette un client (CLI-05)."""
    ctx = await require("cli.census", "validate")(ctx)
    return await client_service.validate_client(
        ctx.session, 
        id, 
        "rejete", 
        reason, 
        ctx.principal.user_id,
        ctx.principal.roles,
        ctx.principal.agency_ids,
    )


@router.post("/validate-batch", response_model=BatchValidationResult)
async def validate_batch(
    decisions: list[ValidationDecision],
    ctx: Ctx = Depends(require_cli_enabled),
):
    """Valide ou rejette un lot de clients (CLI-05)."""
    ctx = await require("cli.census", "validate")(ctx)
    return await client_service.validate_batch(
        ctx.session, 
        decisions, 
        ctx.principal.user_id,
        ctx.principal.roles,
        ctx.principal.agency_ids,
    )


@router.get("/{id}/card", response_model=ClientCard)
async def get_client_card(
    id: UUID,
    ctx: Ctx = Depends(require_cli_enabled),
):
    """Récupère la carte client (CLI-08) avec filtre de périmètre (IDOR)."""
    ctx = await require("cli.clients", "view")(ctx)
    # D'abord vérifier le client pour le périmètre
    client = await ctx.session.get(ClientModel, id)
    if not client:
        raise HTTPException(status_code=404, detail="Client non trouvé")

    # Périmètre : un agent ne peut lire que ses propres clients
    if "agent" in ctx.principal.roles:
        if client.commercial_id != ctx.principal.user_id:
            raise HTTPException(status_code=404, detail="Client non trouvé")

    # Périmètre : un superviseur ne peut lire que les clients de son agence
    if "superviseur" in ctx.principal.roles:
        if client.agency_id not in ctx.principal.agency_ids:
            raise HTTPException(status_code=404, detail="Client non trouvé")

    card = await ctx.session.execute(
        select(ClientCardModel).where(ClientCardModel.client_id == id)
    )
    result = card.scalar_one_or_none()
    if not result:
        raise HTTPException(status_code=404, detail="Carte non trouvée")
    return result


@router.get("/{id}/ledger", response_model=ClientLedger)
async def get_client_ledger(
    id: UUID,
    type: str | None = None,
    date_start: str | None = None,
    date_end: str | None = None,
    ctx: Ctx = Depends(require_cli_enabled),
):
    """Récupère le carnet client (CLI-09)."""
    from datetime import datetime

    ctx = await require("cli.ledger", "view")(ctx)
    date_start_dt = datetime.fromisoformat(date_start) if date_start else None
    date_end_dt = datetime.fromisoformat(date_end) if date_end else None
    return await client_service.get_client_ledger(
        ctx.session,
        id,
        type,
        date_start_dt,
        date_end_dt,
        ctx.principal.user_id,
        ctx.principal.roles,
        ctx.principal.agency_ids,
    )


@router.get("/{id}/products/{product_id}", response_model=ProductDetail)
async def get_product_detail(
    id: UUID,
    product_id: UUID,
    ctx: Ctx = Depends(require_cli_enabled),
):
    """Récupère le détail par produit (CLI-10)."""
    ctx = await require("cli.ledger", "view")(ctx)
    return await client_service.get_product_detail(ctx.session, id, product_id)


@router.post("/{id}/account-link")
async def link_client_account(
    id: UUID,
    ctx: Ctx = Depends(require_cli_enabled),
):
    """Rattache le compte du client à son dossier (CLI-11)."""
    ctx = await require("cli.clients", "update")(ctx)
    return await client_service.link_client_account(ctx.session, id)


@router.get("/{id}/regularity-score", response_model=RegularityScore)
async def get_regularity_score(
    id: UUID,
    ctx: Ctx = Depends(require_cli_enabled),
):
    """Récupère le score de régularité (CLI-13) avec filtre de périmètre (IDOR)."""
    ctx = await require("cli.clients", "view")(ctx)
    # D'abord vérifier le client pour le périmètre
    client = await ctx.session.get(ClientModel, id)
    if not client:
        raise HTTPException(status_code=404, detail="Client non trouvé")

    # Périmètre : un agent ne peut lire que ses propres clients
    if "agent" in ctx.principal.roles:
        if client.commercial_id != ctx.principal.user_id:
            raise HTTPException(status_code=404, detail="Client non trouvé")

    # Périmètre : un superviseur ne peut lire que les clients de son agence
    if "superviseur" in ctx.principal.roles:
        if client.agency_id not in ctx.principal.agency_ids:
            raise HTTPException(status_code=404, detail="Client non trouvé")

    score = await ctx.session.execute(
        select(RegularityScoreModel).where(RegularityScoreModel.client_id == id)
    )
    result = score.scalar_one_or_none()
    if not result:
        raise HTTPException(status_code=404, detail="Score non trouvé")
    return result


@census_router.post("/counter-visits/draw")
async def draw_counter_visits(
    count: int = Query(5, ge=1, le=100),
    date_start: str | None = None,
    date_end: str | None = None,
    ctx: Ctx = Depends(require_cli_enabled),
):
    """Tire des contre-visites au hasard (CLI-06)."""
    ctx = await require("cli.census", "validate")(ctx)
    # Pour l'instant, retourne une liste vide
    return {"items": []}


@census_router.get("/conformance-rate")
async def get_conformance_rate(
    date_start: str | None = None,
    date_end: str | None = None,
    ctx: Ctx = Depends(require_cli_enabled),
):
    """Taux de conformité des contre-visites."""
    ctx = await require("cli.census", "view")(ctx)
    # Pour l'instant, retourne une valeur factice
    return {"total": 0, "compliant": 0, "rate": 0.0}
