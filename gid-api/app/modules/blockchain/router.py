"""Routes du module BLK : /blockchain/* — ancres, contrats intelligents, vérification publique."""
from datetime import UTC, datetime
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from pydantic import Field
from sqlalchemy import select

from app.core import audit
from app.core.deps import Ctx, require
from app.core.errors import BusinessRule, Forbidden, NotFound
from app.core.modules import active_modules
from app.core.pagination import Page, PageParams, page_of, page_params, paginate
from app.core.schemas import Reason, Schema
from app.db.session import databases
from app.modules.blockchain import service
from app.modules.blockchain.models import CONTRACT_TYPES, OBJECT_TYPES, Anchor, ContractEvent, SmartContractInstance

router = APIRouter(prefix="/blockchain", tags=["Blockchain et preuves"])


class AnchorRequestIn(Schema):
    objet_type: str = Field(min_length=3, max_length=30)
    objet_id: UUID
    payload: dict[str, Any] = Field(description="Données métier à ancrer — SANS aucune donnée personnelle")


class AnchorOut(Schema):
    id: UUID
    objet_type: str
    objet_id: UUID
    hash: str
    tx_id: str | None
    bloc: int | None
    ancre_le: datetime | None
    statut: str
    tentatives: int
    canal_reseau: str | None
    created_at: datetime


class AnchorCreated(Schema):
    anchor: AnchorOut
    cree: bool = Field(description="False si la même empreinte était déjà demandée (idempotence)")


class ContractIn(Schema):
    type: str
    sale_id: UUID | None = None
    parametres: dict[str, Any] | None = None


class ContractOut(Schema):
    id: UUID
    type: str
    sale_id: UUID | None
    adresse: str | None
    etat: str | None
    parametres: dict[str, Any] | None
    anchor_id: UUID | None
    deploye_le: datetime | None
    created_at: datetime


class ContractEventIn(Schema):
    evenement: str = Field(min_length=2, max_length=60)
    tx_id: str | None = None
    donnees: dict[str, Any] | None = None
    date: datetime | None = None


class ContractEventOut(Schema):
    id: UUID
    instance_id: UUID
    evenement: str
    tx_id: str | None
    donnees: dict[str, Any] | None
    date: datetime
    created_at: datetime


class VerificationOut(Schema):
    anchor_id: UUID
    objet_type: str
    objet_id: UUID
    hash: str
    statut: str
    tx_id: str | None
    bloc: int | None
    ancre_le: datetime | None
    canal_reseau: str | None
    conforme: bool
    registry: dict[str, Any] | None


def _anchor_out(a: Anchor) -> AnchorOut:
    return AnchorOut.model_validate(a)


# ── Ancres ──────────────────────────────────────────────────────────────────────────────

@router.post("/anchors", response_model=AnchorCreated, status_code=201,
             summary="Demander l'ancrage d'un objet (idempotent : même empreinte = même ancre)")
async def request_anchor(body: AnchorRequestIn,
                         ctx: Annotated[Ctx, Depends(require("blockchain.anchors", "create"))]) -> dict:
    if body.objet_type not in OBJECT_TYPES:
        raise BusinessRule(f"Type d'objet inconnu. Valeurs : {', '.join(OBJECT_TYPES)}.",
                           fields={"objetType": "Type invalide"})
    anchor, created = await service.request_anchor(
        ctx.session, objet_type=body.objet_type, objet_id=body.objet_id, payload=body.payload)
    await audit.record(ctx.session, ctx.principal.actor, "anchor.request", "anchor", anchor.id,
                       after={"objetType": anchor.objet_type, "objetId": str(anchor.objet_id),
                              "hash": anchor.hash, "cree": created})
    await ctx.session.commit()
    return {"anchor": _anchor_out(anchor), "cree": created}


@router.get("/anchors", response_model=Page[AnchorOut], summary="File et historique des ancres")
async def list_anchors(ctx: Annotated[Ctx, Depends(require("blockchain.anchors", "view"))],
                       params: Annotated[PageParams, Depends(page_params)],
                       statut: str | None = None, objet_type: str | None = None,
                       objet_id: UUID | None = None) -> dict:
    stmt = select(Anchor).order_by(Anchor.created_at.desc())
    if statut:
        stmt = stmt.where(Anchor.statut == statut)
    if objet_type:
        stmt = stmt.where(Anchor.objet_type == objet_type)
    if objet_id:
        stmt = stmt.where(Anchor.objet_id == objet_id)
    rows, total = await paginate(ctx.session, stmt, params)
    return page_of([_anchor_out(r) for r in rows], total, params)


@router.get("/anchors/{anchor_id}", response_model=AnchorOut)
async def get_anchor(anchor_id: UUID,
                     ctx: Annotated[Ctx, Depends(require("blockchain.anchors", "view"))]) -> Anchor:
    anchor = await ctx.session.get(Anchor, anchor_id)
    if anchor is None:
        raise NotFound("Ancre introuvable.")
    return anchor


@router.post("/anchors/{anchor_id}/retry", response_model=AnchorOut,
             summary="Remettre en file une ancre en échec (action supervisée)")
async def retry_anchor(anchor_id: UUID, body: Reason,
                       ctx: Annotated[Ctx, Depends(require("blockchain.anchors", "update"))]) -> Anchor:
    anchor = await ctx.session.get(Anchor, anchor_id)
    if anchor is None:
        raise NotFound("Ancre introuvable.")
    await service.retry_anchor(ctx.session, anchor)
    await audit.record(ctx.session, ctx.principal.actor, "anchor.retry", "anchor", anchor.id,
                       reason=body.reason, require_reason=True)
    await ctx.session.commit()
    return anchor


@router.get("/anchors/{anchor_id}/verification", response_model=VerificationOut,
            summary="Vérifier une ancre (utilisateur connecté) — journalisé")
async def verify_anchor(anchor_id: UUID,
                        ctx: Annotated[Ctx, Depends(require("blockchain.verify", "view"))]) -> dict:
    return await service.verify(ctx.session, anchor_id, ctx.principal.country,
                                user_id=ctx.principal.user_id)


# ── Contrats intelligents ──────────────────────────────────────────────────────────────

@router.get("/contracts", response_model=Page[ContractOut], summary="Instances de contrats intelligents")
async def list_contracts(ctx: Annotated[Ctx, Depends(require("blockchain.contracts", "view"))],
                         params: Annotated[PageParams, Depends(page_params)],
                         type: str | None = None, sale_id: UUID | None = None) -> dict:
    stmt = select(SmartContractInstance).order_by(SmartContractInstance.created_at.desc())
    if type:
        stmt = stmt.where(SmartContractInstance.type == type)
    if sale_id:
        stmt = stmt.where(SmartContractInstance.sale_id == sale_id)
    rows, total = await paginate(ctx.session, stmt, params)
    return page_of([ContractOut.model_validate(r) for r in rows], total, params)


@router.post("/contracts", response_model=ContractOut, status_code=201,
             summary="Déployer une instance de contrat intelligent")
async def create_contract(body: ContractIn,
                          ctx: Annotated[Ctx, Depends(require("blockchain.contracts", "create"))]) -> SmartContractInstance:
    if body.type not in CONTRACT_TYPES:
        raise BusinessRule(f"Type de contrat inconnu. Valeurs : {', '.join(CONTRACT_TYPES)}.",
                           fields={"type": "Type invalide"})
    instance = SmartContractInstance(type=body.type, sale_id=body.sale_id,
                                     parametres=body.parametres, etat="deploye",
                                     deploye_le=datetime.now(UTC))
    ctx.session.add(instance)
    await ctx.session.flush()
    await audit.record(ctx.session, ctx.principal.actor, "contract.deploy", "smart_contract_instance",
                       instance.id, after={"type": instance.type, "saleId": str(instance.sale_id or "")})
    await ctx.session.commit()
    return instance


@router.get("/contracts/{instance_id}", response_model=ContractOut)
async def get_contract(instance_id: UUID,
                       ctx: Annotated[Ctx, Depends(require("blockchain.contracts", "view"))]) -> SmartContractInstance:
    instance = await ctx.session.get(SmartContractInstance, instance_id)
    if instance is None:
        raise NotFound("Contrat introuvable.")
    return instance


@router.get("/contracts/{instance_id}/events", response_model=list[ContractEventOut],
            summary="Journal d'événements du contrat (ajout seul)")
async def list_contract_events(instance_id: UUID,
                               ctx: Annotated[Ctx, Depends(require("blockchain.contracts", "view"))]) -> list:
    if await ctx.session.get(SmartContractInstance, instance_id) is None:
        raise NotFound("Contrat introuvable.")
    rows = (await ctx.session.execute(
        select(ContractEvent).where(ContractEvent.instance_id == instance_id)
        .order_by(ContractEvent.date))).scalars().all()
    return list(rows)


@router.post("/contracts/{instance_id}/events", response_model=ContractEventOut, status_code=201,
             summary="Enregistrer un événement du contrat")
async def add_contract_event(instance_id: UUID, body: ContractEventIn,
                             ctx: Annotated[Ctx, Depends(require("blockchain.contracts", "create"))]) -> ContractEvent:
    if await ctx.session.get(SmartContractInstance, instance_id) is None:
        raise NotFound("Contrat introuvable.")
    event = ContractEvent(instance_id=instance_id, evenement=body.evenement, tx_id=body.tx_id,
                          donnees=body.donnees, date=body.date or datetime.now(UTC))
    ctx.session.add(event)
    await ctx.session.flush()
    await audit.record(ctx.session, ctx.principal.actor, "contract.event", "contract_event",
                       event.id, after={"evenement": event.evenement})
    await ctx.session.commit()
    return event


# ── Vérification publique (scan QR) ────────────────────────────────────────────────────

@router.get("/verify/{country}/{anchor_id}", response_model=VerificationOut,
            summary="Vérification publique d'une ancre — code QR des documents")
async def public_verify(country: str, anchor_id: UUID) -> dict:
    """Aucune authentification : la preuve doit être vérifiable par n'importe qui.
    Chaque vérification est journalisée (verification_log)."""
    country = country.upper()
    if country not in databases.countries():
        raise NotFound("Pays inconnu.")
    if not (await active_modules(country)).get("blockchain", False):
        raise Forbidden("La vérification n'est pas disponible dans ce pays.", code="module_inactif")
    async with databases.session(country) as session:
        return await service.verify(session, anchor_id, country)
