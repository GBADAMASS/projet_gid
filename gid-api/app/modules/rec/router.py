"""Routes du module 9 : /reminder-rules, /overdue-cases, /payment-promises, /penalties, /claims."""
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select

from app.core.deps import Ctx, CurrentCtx, require
from app.core.errors import NotFound
from app.core.pagination import Page, PageParams, page_of, page_params, paginate
from app.core.schemas import Reason
from app.modules.rec.models import ReminderRule, OverdueCase, PaymentPromise, Penalty, Claim, ClaimEvent
from app.modules.rec.schemas import (
    ReminderRuleCreate, ReminderRuleOut, ReminderRuleUpdate,
    ReminderLogOut,
    OverdueCaseCreate, OverdueCaseOut, OverdueCaseUpdate,
    PaymentPromiseCreate, PaymentPromiseOut, PaymentPromiseUpdate,
    PenaltyCreate, PenaltyOut,
    ClaimCreate, ClaimOut, ClaimUpdate,
    ClaimEventCreate, ClaimEventOut,
)
from app.modules.rec.service import (
    ReminderRuleService, OverdueCaseService, PaymentPromiseService, PenaltyService, ClaimService, ClaimEventService,
)
from app.modules.rec.integration import RecIntegrationService

router = APIRouter(prefix="/rec", tags=["Relances et recouvrement"])

# ── Règles de relance ─────────────────────────────────────────────────────────────

reminder_rules = APIRouter(prefix="/reminder-rules", tags=["Règles de relance"])


@reminder_rules.post("", response_model=ReminderRuleOut, status_code=201, summary="Créer une règle de relance")
async def create_reminder_rule(body: ReminderRuleCreate,
                              ctx: Annotated[Ctx, Depends(require("rec.reminder_rules", "create"))]) -> ReminderRuleOut:
    return await ReminderRuleService.create(ctx.session, body)


@reminder_rules.get("", response_model=Page[ReminderRuleOut], summary="Lister les règles de relance")
async def list_reminder_rules(ctx: Annotated[Ctx, Depends(require("rec.reminder_rules", "view"))],
                             params: Annotated[PageParams, Depends(page_params)]) -> dict:
    stmt = select(ReminderRule).order_by(ReminderRule.decalage_jours, ReminderRule.created_at)
    rows, total = await paginate(ctx.session, stmt, params)
    return page_of(rows, total, params)


@reminder_rules.get("/{rule_id}", response_model=ReminderRuleOut, summary="Récupérer une règle de relance")
async def get_reminder_rule(rule_id: UUID,
                           ctx: Annotated[Ctx, Depends(require("rec.reminder_rules", "view"))]) -> ReminderRuleOut:
    return await ReminderRuleService.get(ctx.session, rule_id)


@reminder_rules.patch("/{rule_id}", response_model=ReminderRuleOut, summary="Mettre à jour une règle de relance")
async def update_reminder_rule(rule_id: UUID, body: ReminderRuleUpdate,
                               ctx: Annotated[Ctx, Depends(require("rec.reminder_rules", "update"))]) -> ReminderRuleOut:
    return await ReminderRuleService.update(ctx.session, rule_id, body)


@reminder_rules.delete("/{rule_id}", summary="Supprimer une règle de relance")
async def delete_reminder_rule(rule_id: UUID,
                               ctx: Annotated[Ctx, Depends(require("rec.reminder_rules", "delete"))]) -> None:
    await ReminderRuleService.delete(ctx.session, rule_id)


# ── Cas de retard ─────────────────────────────────────────────────────────────────

overdue_cases = APIRouter(prefix="/overdue-cases", tags=["Cas de retard"])


@overdue_cases.post("", response_model=OverdueCaseOut, status_code=201, summary="Créer un cas de retard")
async def create_overdue_case(body: OverdueCaseCreate, ctx: Annotated[Ctx, Depends(require("rec.overdue_cases", "create"))]) -> OverdueCaseOut:
    return await OverdueCaseService.create(ctx.session, body)


@overdue_cases.get("", response_model=Page[OverdueCaseOut], summary="Lister les cas de retard")
async def list_overdue_cases(ctx: Annotated[Ctx, Depends(require("rec.overdue_cases", "view"))],
                             params: Annotated[PageParams, Depends(page_params)],
                             client_id: Annotated[UUID | None, Query(alias="clientId")] = None,
                             statut: str | None = None) -> dict:
    stmt = select(OverdueCase).order_by(OverdueCase.created_at.desc())
    if client_id:
        stmt = stmt.where(OverdueCase.client_id == client_id)
    if statut:
        stmt = stmt.where(OverdueCase.statut == statut)
    rows, total = await paginate(ctx.session, stmt, params)
    return page_of(rows, total, params)


@overdue_cases.get("/{case_id}", response_model=OverdueCaseOut, summary="Récupérer un cas de retard")
async def get_overdue_case(case_id: UUID, ctx: Annotated[Ctx, Depends(require("rec.overdue_cases", "view"))]) -> OverdueCaseOut:
    return await OverdueCaseService.get(ctx.session, case_id)


@overdue_cases.patch("/{case_id}", response_model=OverdueCaseOut, summary="Mettre à jour un cas de retard")
async def update_overdue_case(case_id: UUID, body: OverdueCaseUpdate,
                              ctx: Annotated[Ctx, Depends(require("rec.overdue_cases", "update"))]) -> OverdueCaseOut:
    return await OverdueCaseService.update(ctx.session, case_id, body)


# ── Promesses de paiement ─────────────────────────────────────────────────────────

payment_promises = APIRouter(prefix="/payment-promises", tags=["Promesses de paiement"])


@payment_promises.post("", response_model=PaymentPromiseOut, status_code=201, summary="Créer une promesse de paiement")
async def create_payment_promise(body: PaymentPromiseCreate, ctx: Annotated[Ctx, Depends(require("rec.payment_promises", "create"))]) -> PaymentPromiseOut:
    return await PaymentPromiseService.create(ctx.session, body)


@payment_promises.get("", response_model=Page[PaymentPromiseOut], summary="Lister les promesses de paiement")
async def list_payment_promises(ctx: Annotated[Ctx, Depends(require("rec.payment_promises", "view"))],
                                params: Annotated[PageParams, Depends(page_params)],
                                case_id: Annotated[UUID | None, Query(alias="caseId")] = None,
                                statut: str | None = None) -> dict:
    stmt = select(PaymentPromise).order_by(PaymentPromise.date_promise, PaymentPromise.created_at)
    if case_id:
        stmt = stmt.where(PaymentPromise.case_id == case_id)
    if statut:
        stmt = stmt.where(PaymentPromise.statut == statut)
    rows, total = await paginate(ctx.session, stmt, params)
    return page_of(rows, total, params)


@payment_promises.get("/{promise_id}", response_model=PaymentPromiseOut, summary="Récupérer une promesse de paiement")
async def get_payment_promise(promise_id: UUID, ctx: Annotated[Ctx, Depends(require("rec.payment_promises", "view"))]) -> PaymentPromiseOut:
    return await PaymentPromiseService.get(ctx.session, promise_id)


@payment_promises.patch("/{promise_id}", response_model=PaymentPromiseOut, summary="Mettre à jour une promesse de paiement")
async def update_payment_promise(promise_id: UUID, body: PaymentPromiseUpdate,
                                  ctx: Annotated[Ctx, Depends(require("rec.payment_promises", "update"))]) -> PaymentPromiseOut:
    return await PaymentPromiseService.update(ctx.session, promise_id, body)


# ── Pénalités ────────────────────────────────────────────────────────────────────

penalties = APIRouter(prefix="/penalties", tags=["Pénalités"])


@penalties.post("", response_model=PenaltyOut, status_code=201, summary="Créer une pénalité")
async def create_penalty(body: PenaltyCreate,
                        ctx: Annotated[Ctx, Depends(require("rec.penalties", "create"))]) -> PenaltyOut:
    return await PenaltyService.create(ctx.session, body)


@penalties.get("/{penalty_id}", response_model=PenaltyOut, summary="Récupérer une pénalité")
async def get_penalty(penalty_id: UUID,
                     ctx: Annotated[Ctx, Depends(require("rec.penalties", "view"))]) -> PenaltyOut:
    return await PenaltyService.get(ctx.session, penalty_id)


@penalties.get("", response_model=Page[PenaltyOut], summary="Lister les pénalités d'une échéance")
async def list_penalties(ctx: Annotated[Ctx, Depends(require("rec.penalties", "view"))],
                         params: Annotated[PageParams, Depends(page_params)],
                         installment_id: Annotated[int | None, Query(alias="installmentId")] = None) -> dict:
    stmt = select(Penalty).order_by(Penalty.periode.desc(), Penalty.created_at.desc())
    if installment_id is not None:
        stmt = stmt.where(Penalty.installment_id == installment_id)
    rows, total = await paginate(ctx.session, stmt, params)
    return page_of(rows, total, params)


# ── Réclamations ─────────────────────────────────────────────────────────────────

claims = APIRouter(prefix="/claims", tags=["Réclamations"])


@claims.post("", response_model=ClaimOut, status_code=201, summary="Créer une réclamation")
async def create_claim(body: ClaimCreate, ctx: Annotated[Ctx, Depends(require("rec.claims", "create"))]) -> ClaimOut:
    return await ClaimService.create(ctx.session, body)


@claims.get("", response_model=Page[ClaimOut], summary="Lister les réclamations")
async def list_claims(ctx: Annotated[Ctx, Depends(require("rec.claims", "view"))],
                      params: Annotated[PageParams, Depends(page_params)],
                      client_id: Annotated[UUID | None, Query(alias="clientId")] = None,
                      statut: str | None = None) -> dict:
    stmt = select(Claim).order_by(Claim.created_at.desc())
    if client_id:
        stmt = stmt.where(Claim.client_id == client_id)
    if statut:
        stmt = stmt.where(Claim.statut == statut)
    rows, total = await paginate(ctx.session, stmt, params)
    return page_of(rows, total, params)


@claims.get("/{claim_id}", response_model=ClaimOut, summary="Récupérer une réclamation")
async def get_claim(claim_id: UUID, ctx: Annotated[Ctx, Depends(require("rec.claims", "view"))]) -> ClaimOut:
    return await ClaimService.get(ctx.session, claim_id)


@claims.patch("/{claim_id}", response_model=ClaimOut, summary="Mettre à jour une réclamation")
async def update_claim(claim_id: UUID, body: ClaimUpdate,
                      ctx: Annotated[Ctx, Depends(require("rec.claims", "update"))]) -> ClaimOut:
    return await ClaimService.update(ctx.session, claim_id, body)


# ── Événements de réclamation ───────────────────────────────────────────────────

claim_events = APIRouter(prefix="/claim-events", tags=["Événements de réclamation"])


@claim_events.post("", response_model=ClaimEventOut, status_code=201, summary="Créer un événement sur une réclamation")
async def create_claim_event(body: ClaimEventCreate, ctx: Annotated[Ctx, Depends(require("rec.claims", "create"))]) -> ClaimEventOut:
    return await ClaimEventService.create(ctx.session, body)


@claim_events.get("", response_model=list[ClaimEventOut], summary="Lister les événements d'une réclamation")
async def list_claim_events(claim_id: Annotated[UUID, Query(alias="claimId")], ctx: Annotated[Ctx, Depends(require("rec.claims", "view"))]) -> list[ClaimEventOut]:
    return await ClaimEventService.list_by_claim(ctx.session, claim_id)


# ── Intégrations inter-modules ─────────────────────────────────────────────────

integrations = APIRouter(prefix="/integrations", tags=["Intégrations"])


@integrations.post("/detect-overdue", summary="Détecter les échéances VTE en retard (toutes, ou une seule)")
async def detect_overdue(
    ctx: Annotated[Ctx, Depends(require("rec.overdue_cases", "create"))],
    installment_id: Annotated[int | None, Query(alias="installmentId")] = None,
) -> dict:
    """Ouvre les dossiers de retard des échéances VTE échues et non soldées (la tâche quotidienne fait de même)."""
    if installment_id is not None:
        case = await RecIntegrationService.detect_overdue_case(ctx.session, installment_id)
        await ctx.session.commit()
        if case:
            return {"case_id": case.id, "status": "detected", "jours_retard": case.jours_retard}
        return {"status": "no_overdue"}
    report = await RecIntegrationService.detect_overdue_installments(ctx.session)
    await ctx.session.commit()
    return report


@integrations.post("/resolve-overdue", summary="Mettre à jour un dossier de retard après un versement")
async def resolve_overdue(
    installment_id: Annotated[int, Query(alias="installmentId")],
    payment_amount: Annotated[int, Query(alias="paymentAmount", gt=0)],
    ctx: Annotated[Ctx, Depends(require("rec.overdue_cases", "update"))]
) -> dict:
    """ENC l'appelle directement à l'approbation finale ; la route sert aux corrections manuelles."""
    case = await RecIntegrationService.resolve_overdue_on_payment(ctx.session, installment_id, payment_amount)
    await ctx.session.commit()
    if case:
        return {"case_id": case.id, "status": case.statut}
    return {"status": "no_case"}


for sub in (reminder_rules, overdue_cases, payment_promises, penalties, claims, claim_events, integrations):
    router.include_router(sub)
