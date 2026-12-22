"""Router pour le module CLI."""
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import Ctx, require
from app.modules.cli.schemas import (
    BatchValidationResult,
    BiometricRecord,
    Client,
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

router = APIRouter(prefix="/clients", tags=["clients"])
census_router = APIRouter(prefix="/census", tags=["census"])
ledger_router = APIRouter(prefix="/ledger", tags=["ledger"])

# Instance du service (injection de dépendances à faire plus tard)
client_service = ClientService()


@router.post("", response_model=Client, status_code=201)
async def create_client(
    data: ClientCreate,
    ctx: Ctx = Depends(require("cli.clients", "create")),
):
    """Crée un client (CLI-01)."""
    return await client_service.create_client(ctx.session, data, ctx.principal.user_id)


@router.get("", response_model=ClientList)
async def list_clients(
    status: str | None = None,
    commercial_id: UUID | None = None,
    agency_id: UUID | None = None,
    search: str | None = None,
    page: int = Query(1, ge=1),
    per_page: int = Query(50, ge=1, le=100),
    ctx: Ctx = Depends(require("cli.clients", "view")),
):
    """Liste les clients."""
    # Pour l'instant, retourne une liste vide
    return ClientList(items=[], total=0, page=page, per_page=per_page, total_pages=0)


@router.get("/{id}", response_model=Client)
async def get_client(
    id: UUID,
    ctx: Ctx = Depends(require("cli.clients", "view")),
):
    """Récupère un client."""
    client = await ctx.session.get(Client, id)
    if not client:
        raise HTTPException(status_code=404, detail="Client non trouvé")
    return client


@router.patch("/{id}", response_model=Client)
async def update_client(
    id: UUID,
    data: ClientUpdate,
    ctx: Ctx = Depends(require("cli.clients", "update")),
):
    """Modifie un client."""
    client = await ctx.session.get(Client, id)
    if not client:
        raise HTTPException(status_code=404, detail="Client non trouvé")
    # Pour l'instant, pas de mise à jour réelle
    return client


@router.post("/{id}/biometric", response_model=ClientConsent, status_code=201)
async def record_biometric(
    id: UUID,
    data: BiometricRecord,
    ctx: Ctx = Depends(require("cli.clients", "create")),
):
    """Enregistre l'empreinte biométrique (CLI-02)."""
    return await client_service.record_biometric(ctx.session, id, data, ctx.principal.user_id)


@router.get("/duplicates", response_model=DuplicateList)
async def find_duplicates(
    phone: str | None = None,
    piece: str | None = None,
    gps_lat: float | None = None,
    gps_lon: float | None = None,
    gps_radius: int = Query(100, ge=1, le=1000),
    ctx: Ctx = Depends(require("cli.clients", "view")),
):
    """Recherche les doublons potentiels (CLI-03, CLI-04)."""
    gps = f"{gps_lat},{gps_lon}" if gps_lat and gps_lon else None
    alerts = await client_service.check_duplicates(ctx.session, phone, piece, gps, gps_radius)
    return DuplicateList(items=alerts)


@router.post("/{id}/validate", response_model=Client)
async def validate_client(
    id: UUID,
    reason: str | None = None,
    ctx: Ctx = Depends(require("cli.census", "validate")),
):
    """Valide un client (CLI-05)."""
    return await client_service.validate_client(ctx.session, id, "valide", reason, ctx.principal.user_id)


@router.post("/{id}/reject", response_model=Client)
async def reject_client(
    id: UUID,
    reason: str,
    ctx: Ctx = Depends(require("cli.census", "validate")),
):
    """Rejette un client (CLI-05)."""
    return await client_service.validate_client(ctx.session, id, "rejete", reason, ctx.principal.user_id)


@router.post("/validate-batch", response_model=BatchValidationResult)
async def validate_batch(
    decisions: list[ValidationDecision],
    ctx: Ctx = Depends(require("cli.census", "validate")),
):
    """Valide ou rejette un lot de clients (CLI-05)."""
    return await client_service.validate_batch(ctx.session, decisions, ctx.principal.user_id)


@router.get("/{id}/card", response_model=ClientCard)
async def get_client_card(
    id: UUID,
    ctx: Ctx = Depends(require("cli.clients", "view")),
):
    """Récupère la carte client (CLI-08)."""
    card = await ctx.session.execute(
        select(ClientCard).where(ClientCard.client_id == id)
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
    ctx: Ctx = Depends(require("cli.ledger", "view")),
):
    """Récupère le carnet client (CLI-09)."""
    from datetime import datetime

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
    ctx: Ctx = Depends(require("cli.ledger", "view")),
):
    """Récupère le détail par produit (CLI-10)."""
    return await client_service.get_product_detail(ctx.session, id, product_id)


@router.post("/{id}/account-link")
async def link_client_account(
    id: UUID,
    ctx: Ctx = Depends(require("cli.clients", "update")),
):
    """Rattache le compte du client à son dossier (CLI-11)."""
    return await client_service.link_client_account(ctx.session, id)


@router.get("/{id}/regularity-score", response_model=RegularityScore)
async def get_regularity_score(
    id: UUID,
    ctx: Ctx = Depends(require("cli.clients", "view")),
):
    """Récupère le score de régularité (CLI-13)."""
    score = await ctx.session.execute(
        select(RegularityScore).where(RegularityScore.client_id == id)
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
    ctx: Ctx = Depends(require("cli.census", "validate")),
):
    """Tire des contre-visites au hasard (CLI-06)."""
    # Pour l'instant, retourne une liste vide
    return {"items": []}


@census_router.get("/conformance-rate")
async def get_conformance_rate(
    date_start: str | None = None,
    date_end: str | None = None,
    ctx: Ctx = Depends(require("cli.census", "view")),
):
    """Taux de conformité des contre-visites."""
    # Pour l'instant, retourne une valeur factice
    return {"total": 0, "compliant": 0, "rate": 0.0}
