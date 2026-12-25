"""Routes du module ENC : /api/v1/enc/*"""
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Header

from app.core.deps import Ctx, require
from app.core.errors import NotFound
from app.core.schemas import Reason
from app.modules.enc import service
from app.modules.enc.models import Receipt, MobileMoneyTxn, Payment
from app.modules.enc.schemas import (CommercialQRCreate, CommercialQROut, MobileMoneyInitiate, MobileMoneyOut,
                                      PaymentCreate, PaymentOut, PaymentProofCreate, PaymentProofOut, ReceiptCreate,
                                      ReceiptOut)

router = APIRouter(prefix="/enc", tags=["Encaissement"])

# ── Paiements ───────────────────────────────────────────────────────────────────────

payments = APIRouter(prefix="/payments", tags=["Paiements"])


@payments.post("", response_model=PaymentOut, status_code=201, summary="Créer un versement")
async def create_payment(body: PaymentCreate, ctx: Annotated[Ctx, Depends(require("enc.payments", "create"))]) -> dict:
    from app.core.audit import Actor
    actor = Actor(user_id=ctx.principal.user_id, label=ctx.principal.email, device_id=ctx.principal.device_id)
    # commercial_id provient de ctx.principal.user_id (authentifié), pas du body
    body_dict = body.model_dump()
    body_dict['commercial_id'] = str(ctx.principal.user_id)
    body_modified = PaymentCreate(**body_dict)
    payment = await service.PaymentService.create(ctx.session, body_modified, actor)
    await ctx.session.commit()
    return service.PaymentService.to_out(payment)


@payments.get("", response_model=list[PaymentOut], summary="Lister les paiements d'un client")
async def list_payments(ctx: Annotated[Ctx, Depends(require("enc.payments", "view"))],
                       client_id: UUID) -> list[dict]:
    payments = await service.PaymentService.list_by_client(ctx.session, client_id)
    return [service.PaymentService.to_out(p) for p in payments]


@payments.get("/{payment_id}", response_model=PaymentOut, summary="Récupérer un versement")
async def get_payment(payment_id: UUID, ctx: Annotated[Ctx, Depends(require("enc.payments", "view"))]) -> dict:
    payment = await service.PaymentService.get(ctx.session, payment_id)
    return service.PaymentService.to_out(payment)


@payments.post("/{payment_id}/validate", response_model=PaymentOut, summary="Valider un versement")
async def validate_payment(payment_id: UUID,
                          ctx: Annotated[Ctx, Depends(require("enc.payments", "validate"))],
                          body: Reason | None = None) -> dict:
    from app.core.audit import Actor
    actor = Actor(user_id=ctx.principal.user_id, label=ctx.principal.email, device_id=ctx.principal.device_id)
    payment = await service.PaymentService.validate(ctx.session, payment_id, body.reason if body else None, actor)
    await ctx.session.commit()
    return service.PaymentService.to_out(payment)


@payments.post("/{payment_id}/reject", response_model=PaymentOut, summary="Rejeter un versement")
async def reject_payment(payment_id: UUID, body: Reason,
                        ctx: Annotated[Ctx, Depends(require("enc.payments", "validate"))]) -> dict:
    from app.core.audit import Actor
    actor = Actor(user_id=ctx.principal.user_id, label=ctx.principal.email, device_id=ctx.principal.device_id)
    payment = await service.PaymentService.reject(ctx.session, payment_id, body.reason, actor)
    await ctx.session.commit()
    return service.PaymentService.to_out(payment)


@payments.post("/{payment_id}/approve-final", response_model=PaymentOut, summary="Approbation finale (superviseur)")
async def approve_final(payment_id: UUID, body: Reason,
                           ctx: Annotated[Ctx, Depends(require("enc.payments", "validate"))]) -> dict:
    from app.core.audit import Actor
    actor = Actor(user_id=ctx.principal.user_id, label=ctx.principal.email, device_id=ctx.principal.device_id)
    payment = await service.PaymentService.approve_final(ctx.session, payment_id, body.reason if body else None, actor)
    await ctx.session.commit()
    return service.PaymentService.to_out(payment)


# ── Preuves de paiement ──────────────────────────────────────────────────────────────

proofs = APIRouter(prefix="/payment-proofs", tags=["Preuves de paiement"])


@proofs.post("", response_model=PaymentProofOut, status_code=201, summary="Créer une preuve de paiement")
async def create_proof(body: PaymentProofCreate, ctx: Annotated[Ctx, Depends(require("enc.payments", "create"))]) -> dict:
    proof = await service.PaymentProofService.create(ctx.session, body)
    await ctx.session.commit()
    return service.PaymentProofService.to_out(proof)


# ── Mobile Money ─────────────────────────────────────────────────────────────────────

mobile_money = APIRouter(prefix="/mobile-money", tags=["Mobile Money"])


@mobile_money.post("/initiate", response_model=MobileMoneyOut, status_code=201, summary="Initier un paiement Mobile Money")
async def initiate_mobile_money(body: MobileMoneyInitiate, ctx: Annotated[Ctx, Depends(require("enc.payments", "create"))]) -> dict:
    txn = await service.MobileMoneyService.create_transaction(ctx.session, body)
    await ctx.session.commit()
    return service.MobileMoneyService.to_out(txn)


@mobile_money.post("/webhook", summary="Webhook de callback Mobile Money")
async def mobile_money_webhook(body: dict, x_signature: str = Header(None)) -> dict:
    """Webhook Mobile Money avec signature HMAC et idempotence.

    Note: Webhook public authentifié par signature HMAC uniquement (pas de token utilisateur).
    Le secret est configuré via variable d'environnement WEBHOOK_MM_SECRET.
    """
    from app.core.security import verify_hmac_signature
    from app.core.errors import Unauthorized, BusinessRule
    from app.core.config import get_settings
    import json

    # Vérifier la signature HMAC
    if not x_signature:
        raise Unauthorized("Signature manquante", code="signature_manquante")

    # Secret depuis la configuration (variable d'environnement)
    settings = get_settings()
    secret = settings.webhook_mm_secret
    body_bytes = json.dumps(body).encode()
    if not verify_hmac_signature(secret, body_bytes, x_signature):
        raise Unauthorized("Signature invalide", code="signature_invalide")

    # Idempotence : vérifier si la transaction existe déjà
    reference = body.get("reference")
    if not reference:
        raise BusinessRule("Référence de transaction manquante", code="reference_manquante")

    # TODO: Vérifier idempotence en base et traiter le paiement
    # Pour l'instant, retourne un statut de traitement
    status = body.get("status")
    if status == "success":
        return {"detail": "Webhook reçu avec succès - idempotence à implémenter", "status": "received"}

    return {"detail": "Webhook traité", "status": "processed"}


# ── Reçus ──────────────────────────────────────────────────────────────────────────

receipts = APIRouter(prefix="/receipts", tags=["Reçus"])


@receipts.post("", response_model=ReceiptOut, status_code=201, summary="Créer un reçu")
async def create_receipt(body: ReceiptCreate, ctx: Annotated[Ctx, Depends(require("enc.payments", "create"))]) -> dict:
    receipt = await service.ReceiptService.create(ctx.session, body)
    await ctx.session.commit()
    return service.ReceiptService.to_out(receipt)


@receipts.get("/{receipt_id}", response_model=ReceiptOut, summary="Récupérer un reçu")
async def get_receipt(receipt_id: UUID, ctx: Annotated[Ctx, Depends(require("enc.payments", "view"))]) -> dict:
    from app.core.errors import NotFound
    from app.modules.enc.models import Receipt

    receipt = await ctx.session.get(Receipt, str(receipt_id))
    if not receipt:
        raise NotFound("Reçu non trouvé.")
    return service.ReceiptService.to_out(receipt)


# ── QR commerciaux ─────────────────────────────────────────────────────────────────

commercial_qr = APIRouter(prefix="/commercial-qr", tags=["QR commerciaux"])


@commercial_qr.post("", response_model=CommercialQROut, status_code=201, summary="Générer un QR de paiement")
async def generate_qr(body: CommercialQRCreate, ctx: Annotated[Ctx, Depends(require("enc.payments", "create"))]) -> dict:
    qr = await service.CommercialQRService.generate(ctx.session, body)
    await ctx.session.commit()
    return service.CommercialQRService.to_out(qr)


@commercial_qr.post("/{qr_id}/deactivate", response_model=CommercialQROut, summary="Désactiver un QR")
async def deactivate_qr(qr_id: UUID, ctx: Annotated[Ctx, Depends(require("enc.payments", "update"))]) -> dict:
    qr = await service.CommercialQRService.deactivate(ctx.session, qr_id)
    await ctx.session.commit()
    return service.CommercialQRService.to_out(qr)


for sub in (payments, proofs, mobile_money, receipts, commercial_qr):
    router.include_router(sub)
