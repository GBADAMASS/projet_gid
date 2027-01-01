"""Router pour le module VTE."""
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import Ctx, get_ctx, require
from app.core.modules import module_enabled
from app.modules.vte.schemas import (
    PaymentPlanConfig,
    PaymentPlanConfigCreate,
    InstallmentContract,
    InstallmentContractCreate,
    Installment,
    InstallmentCreate,
    InstallmentPayment,
    InstallmentPaymentCreate,
    CollectionCase,
    CollectionCaseCreate,
)
from app.modules.vte.service import VteService
from app.modules.vte.models import PaymentPlanConfig as PaymentPlanConfigModel
from app.modules.vte.models import Installment as InstallmentModel
from app.modules.vte.models import InstallmentContract as InstallmentContractModel

router = APIRouter(prefix="/payment-plans", tags=["payment-plans"])
contracts_router = APIRouter(prefix="/contracts", tags=["contracts"])
installments_router = APIRouter(prefix="/installments", tags=["installments"])
payments_router = APIRouter(prefix="/payments", tags=["payments"])
collection_router = APIRouter(prefix="/collection", tags=["collection"])

vte_service = VteService()


def require_vte_enabled(ctx: Ctx = Depends(get_ctx)):
    """Vérifie que le module VTE est activé dans le pays."""
    if not module_enabled("vte"):
        raise HTTPException(status_code=403, detail="Module VTE non activé dans ce pays")
    return ctx


@router.post("", response_model=PaymentPlanConfig, status_code=201)
async def create_payment_plan(
    data: PaymentPlanConfigCreate,
    ctx: Ctx = Depends(require_vte_enabled),
):
    """Crée une configuration d'échelonnement."""
    ctx = await require("vte.payment_plans", "create")(ctx)
    return await vte_service.create_payment_plan_config(ctx.session, data, ctx.principal.user_id)


@router.get("", response_model=list[PaymentPlanConfig])
async def list_payment_plans(
    ctx: Ctx = Depends(require_vte_enabled),
):
    """Liste les configurations d'échelonnement."""
    ctx = await require("vte.payment_plans", "view")(ctx)
    result = await ctx.session.execute(select(PaymentPlanConfigModel))
    return result.scalars().all()


@contracts_router.post("", response_model=InstallmentContract, status_code=201)
async def create_contract(
    data: InstallmentContractCreate,
    ctx: Ctx = Depends(require_vte_enabled),
):
    """Crée un contrat d'échelonnement."""
    ctx = await require("vte.contracts", "create")(ctx)
    return await vte_service.create_contract(ctx.session, data, ctx.principal.user_id)


@contracts_router.get("/{id}", response_model=InstallmentContract)
async def get_contract(
    id: int,
    ctx: Ctx = Depends(require_vte_enabled),
):
    """Récupère un contrat."""
    ctx = await require("vte.contracts", "view")(ctx)
    contract = await ctx.session.get(InstallmentContractModel, id)
    if not contract:
        raise HTTPException(status_code=404, detail="Contrat non trouvé")
    return contract


@installments_router.post("", response_model=Installment, status_code=201)
async def create_installment(
    data: InstallmentCreate,
    ctx: Ctx = Depends(require_vte_enabled),
):
    """Crée une échéance."""
    ctx = await require("vte.installments", "create")(ctx)
    installment = InstallmentModel(
        contract_id=data.contract_id,
        number=data.number,
        due_date=data.due_date,
        amount=data.amount,
        paid_amount=0,
        balance=data.amount,
        status="a_venir",
    )
    ctx.session.add(installment)
    await ctx.session.commit()
    await ctx.session.refresh(installment)
    return installment


@payments_router.post("", response_model=InstallmentPayment, status_code=201)
async def record_payment(
    data: InstallmentPaymentCreate,
    ctx: Ctx = Depends(require_vte_enabled),
):
    """Enregistre un paiement d'échéance."""
    ctx = await require("vte.payments", "create")(ctx)
    return await vte_service.record_payment(ctx.session, data, ctx.principal.user_id)


@collection_router.post("", response_model=CollectionCase, status_code=201)
async def create_collection_case(
    data: CollectionCaseCreate,
    ctx: Ctx = Depends(require_vte_enabled),
):
    """Crée un cas de recouvrement."""
    ctx = await require("vte.collection", "update")(ctx)
    return await vte_service.create_collection_case(ctx.session, data, ctx.principal.user_id)
