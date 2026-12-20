"""Routes du module 8 : /payments, /payment-proofs, /mobile-money, /receipts, /commercial-qr."""
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.core import audit
from app.core.deps import Ctx, CurrentCtx, require
from app.core.errors import NotFound
from app.core.pagination import Page, PageParams, page_of, paginate
from app.core.schemas import Reason
from app.modules.enc.models import Payment, PaymentProof, MobileMoneyTransaction, Receipt, CommercialQR
from app.modules.enc.schemas import (
    PaymentCreate, PaymentOut, PaymentValidate, PaymentReject,
    PaymentProofCreate, PaymentProofOut,
    MobileMoneyTransactionCreate, MobileMoneyTransactionOut,
    ReceiptCreate, ReceiptOut,
    CommercialQRCreate, CommercialQROut,
)
from app.modules.enc.service import (
    PaymentService, PaymentProofService, MobileMoneyService, ReceiptService, CommercialQRService,
)

router = APIRouter(prefix="/enc", tags=["Encaissement"])

# ── Paiements ─────────────────────────────────────────────────────────────────────────

payments = APIRouter(prefix="/payments", tags=["Paiements"])


@payments.post("", response_model=PaymentOut, status_code=201, summary="Créer un versement")
async def create_payment(body: PaymentCreate, ctx: CurrentCtx) -> PaymentOut:
    return await PaymentService.create(ctx.session, body, ctx.principal.country)


@payments.get("/{payment_id}", response_model=PaymentOut, summary="Récupérer un versement")
async def get_payment(payment_id: UUID, ctx: CurrentCtx) -> PaymentOut:
    return await PaymentService.get(ctx.session, payment_id, ctx.principal.country)


@payments.get("", response_model=Page[PaymentOut], summary="Lister les paiements d'un client")
async def list_payments(ctx: Annotated[Ctx, Depends(require("enc.payments", "view"))],
                     params: Annotated[PageParams, Depends()],
                     client_id: Annotated[UUID, Query(alias="clientId")] = None) -> dict:
    if not client_id:
        client_id = ctx.principal.user_id
    rows, total = await paginate(ctx.session, 
        select(Payment).where(Payment.client_id == client_id)
        .where(Payment.country_code == ctx.principal.country),
        params)
    return page_of(rows, total, params)


@payments.post("/{payment_id}/validate", response_model=PaymentOut, summary="Valider un versement")
async def validate_payment(payment_id: UUID, body: PaymentValidate,
                            ctx: Annotated[Ctx, Depends(require("enc.payments", "validate"))]) -> PaymentOut:
    before = await PaymentService.get(ctx.session, payment_id, ctx.principal.country)
    result = await PaymentService.validate(ctx.session, payment_id, body, ctx.principal.country)
    await audit.record(
        ctx.session,
        actor=audit.Actor(user_id=ctx.principal.user_id, label=ctx.principal.full_name),
        action="payment.validate",
        object_type="payment",
        object_id=payment_id,
        before=audit.snapshot(before, ["id", "amount", "mode", "status"]),
        after=audit.snapshot(result, ["id", "amount", "mode", "status"]),
        reason=body.reason,
        require_reason=True,
    )
    return result


@payments.post("/{payment_id}/reject", response_model=PaymentOut, summary="Rejeter un versement")
async def reject_payment(payment_id: UUID, body: PaymentReject,
                          ctx: Annotated[Ctx, Depends(require("enc.payments", "validate"))]) -> PaymentOut:
    before = await PaymentService.get(ctx.session, payment_id, ctx.principal.country)
    result = await PaymentService.reject(ctx.session, payment_id, body, ctx.principal.country)
    await audit.record(
        ctx.session,
        actor=audit.Actor(user_id=ctx.principal.user_id, label=ctx.principal.full_name),
        action="payment.reject",
        object_type="payment",
        object_id=payment_id,
        before=audit.snapshot(before, ["id", "amount", "mode", "status"]),
        after=audit.snapshot(result, ["id", "amount", "mode", "status", "rejection_reason"]),
        reason=body.reason,
        require_reason=True,
    )
    return result


# ── Preuves de paiement ─────────────────────────────────────────────────────────────

payment_proofs = APIRouter(prefix="/payment-proofs", tags=["Preuves de paiement"])


@payment_proofs.post("", response_model=PaymentProofOut, status_code=201, summary="Créer une preuve de paiement")
async def create_payment_proof(body: PaymentProofCreate, ctx: CurrentCtx) -> PaymentProofOut:
    return await PaymentProofService.create(ctx.session, body, ctx.principal.country)


# ── Mobile Money ─────────────────────────────────────────────────────────────────────

mobile_money = APIRouter(prefix="/mobile-money", tags=["Mobile Money"])


@mobile_money.post("/initiate", response_model=MobileMoneyTransactionOut, status_code=201,
                   summary="Initier un paiement Mobile Money")
async def initiate_mobile_money(body: MobileMoneyTransactionCreate, ctx: CurrentCtx) -> MobileMoneyTransactionOut:
    return await MobileMoneyService.create_transaction(ctx.session, body, ctx.principal.country)


@mobile_money.post("/webhook", summary="Webhook de callback Mobile Money (signé, idempotent)")
async def mobile_money_webhook():
    # TODO: Implémenter le webhook avec signature HMAC et idempotence
    pass


# ── Reçus ───────────────────────────────────────────────────────────────────────────

receipts = APIRouter(prefix="/receipts", tags=["Reçus"])


@receipts.post("", response_model=ReceiptOut, status_code=201, summary="Créer un reçu")
async def create_receipt(body: ReceiptCreate, ctx: CurrentCtx) -> ReceiptOut:
    return await ReceiptService.create(ctx.session, body, ctx.principal.country)


@receipts.get("/{receipt_id}", response_model=ReceiptOut, summary="Récupérer un reçu")
async def get_receipt(receipt_id: UUID, ctx: CurrentCtx) -> ReceiptOut:
    receipt = await ctx.session.get(Receipt, receipt_id)
    if not receipt:
        raise NotFound("Reçu non trouvé")
    return ReceiptOut.model_validate(receipt)


# ── QR commercial ──────────────────────────────────────────────────────────────────────

commercial_qr = APIRouter(prefix="/commercial-qr", tags=["QR commercial"])


@commercial_qr.post("", response_model=CommercialQROut, status_code=201, summary="Générer un QR de paiement")
async def generate_commercial_qr(body: CommercialQRCreate, ctx: CurrentCtx) -> CommercialQROut:
    return await CommercialQRService.generate(ctx.session, body, ctx.principal.country)


@commercial_qr.post("/{qr_id}/deactivate", response_model=CommercialQROut, summary="Désactiver un QR")
async def deactivate_commercial_qr(qr_id: UUID, ctx: CurrentCtx) -> CommercialQROut:
    return await CommercialQRService.deactivate(ctx.session, qr_id, ctx.principal.country)


for sub in (payments, payment_proofs, mobile_money, receipts, commercial_qr):
    router.include_router(sub)
