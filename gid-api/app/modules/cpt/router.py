"""Routes du module 13 : /accounts, /journals, /taxes, /fiscal-years, /periods, /partners, /moves, /invoices, /payment-batches, /bank-accounts, /assets, /budgets, /exchange-rates."""
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.core.deps import Ctx, require
from app.core.pagination import Page, PageParams, page_of, paginate
from app.core.schemas import Reason
from app.modules.cpt.models import Account, Journal, Tax, FiscalYear, Period, Partner, Move, Invoice, PaymentBatch, BankAccount, Asset, Budget, ExchangeRate
from app.modules.cpt.schemas import (
    AccountCreate, AccountOut, AccountUpdate,
    JournalCreate, JournalOut,
    TaxCreate, TaxOut,
    FiscalYearCreate, FiscalYearOut, FiscalYearUpdate,
    PeriodCreate, PeriodOut, PeriodUpdate,
    PartnerCreate, PartnerOut, PartnerUpdate,
    MoveCreate, MoveOut, MoveUpdate,
    InvoiceCreate, InvoiceOut, InvoiceUpdate,
    PaymentBatchCreate, PaymentBatchOut, PaymentBatchUpdate,
    BankAccountCreate, BankAccountOut,
    AssetCreate, AssetOut, AssetUpdate,
    BudgetCreate, BudgetOut, BudgetUpdate,
    ExchangeRateCreate, ExchangeRateOut,
)
from app.modules.cpt.service import (
    AccountService, JournalService, TaxService, FiscalYearService, PeriodService, PartnerService,
    MoveService, InvoiceService, PaymentBatchService, BankAccountService, AssetService,
    BudgetService, ExchangeRateService,
)
from app.modules.cpt.integration import IntegrationService

router = APIRouter(prefix="/cpt", tags=["Comptabilité"])

# ── Plan comptable ─────────────────────────────────────────────────────────────

accounts = APIRouter(prefix="/accounts", tags=["Plan comptable"])


@accounts.post("", response_model=AccountOut, status_code=201, summary="Créer un compte")
async def create_account(body: AccountCreate,
                          ctx: Annotated[Ctx, Depends(require("cpt.accounts", "create"))]) -> AccountOut:
    return await AccountService.create(ctx.session, body)


@accounts.get("", response_model=Page[AccountOut], summary="Lister les comptes")
async def list_accounts(ctx: Annotated[Ctx, Depends(require("cpt.accounts", "view"))],
                        params: Annotated[PageParams, Depends()]) -> dict:
    rows, total = await paginate(ctx.session, Account, params)
    return page_of(rows, total, params)


@accounts.get("/{account_id}", response_model=AccountOut, summary="Récupérer un compte")
async def get_account(account_id: UUID,
                      ctx: Annotated[Ctx, Depends(require("cpt.accounts", "view"))]) -> AccountOut:
    return await AccountService.get(ctx.session, account_id)


@accounts.patch("/{account_id}", response_model=AccountOut, summary="Mettre à jour un compte")
async def update_account(account_id: UUID, body: AccountUpdate,
                          ctx: Annotated[Ctx, Depends(require("cpt.accounts", "update"))]) -> AccountOut:
    return await AccountService.update(ctx.session, account_id, body)


# ── Journaux ─────────────────────────────────────────────────────────────────────

journals = APIRouter(prefix="/journals", tags=["Journaux"])


@journals.post("", response_model=JournalOut, status_code=201, summary="Créer un journal")
async def create_journal(body: JournalCreate,
                          ctx: Annotated[Ctx, Depends(require("cpt.journals", "create"))]) -> JournalOut:
    return await JournalService.create(ctx.session, body)


@journals.get("", response_model=Page[JournalOut], summary="Lister les journaux")
async def list_journals(ctx: Annotated[Ctx, Depends(require("cpt.journals", "view"))],
                       params: Annotated[PageParams, Depends()]) -> dict:
    rows, total = await paginate(ctx.session, Journal, params)
    return page_of(rows, total, params)


@journals.get("/{journal_id}", response_model=JournalOut, summary="Récupérer un journal")
async def get_journal(journal_id: UUID,
                      ctx: Annotated[Ctx, Depends(require("cpt.journals", "view"))]) -> JournalOut:
    return await JournalService.get(ctx.session, journal_id)


# ── Taxes ───────────────────────────────────────────────────────────────────────

taxes = APIRouter(prefix="/taxes", tags=["Taxes"])


@taxes.post("", response_model=TaxOut, status_code=201, summary="Créer une taxe")
async def create_tax(body: TaxCreate,
                    ctx: Annotated[Ctx, Depends(require("cpt.taxes", "create"))]) -> TaxOut:
    return await TaxService.create(ctx.session, body)


@taxes.get("", response_model=Page[TaxOut], summary="Lister les taxes")
async def list_taxes(ctx: Annotated[Ctx, Depends(require("cpt.taxes", "view"))],
                     params: Annotated[PageParams, Depends()]) -> dict:
    rows, total = await paginate(ctx.session, Tax, params)
    return page_of(rows, total, params)


@taxes.get("/{tax_id}", response_model=TaxOut, summary="Récupérer une taxe")
async def get_tax(tax_id: UUID,
                 ctx: Annotated[Ctx, Depends(require("cpt.taxes", "view"))]) -> TaxOut:
    return await TaxService.get(ctx.session, tax_id)


# ── Exercices fiscaux ─────────────────────────────────────────────────────────

fiscal_years = APIRouter(prefix="/fiscal-years", tags=["Exercices fiscaux"])


@fiscal_years.post("", response_model=FiscalYearOut, status_code=201, summary="Créer un exercice fiscal")
async def create_fiscal_year(body: FiscalYearCreate,
                              ctx: Annotated[Ctx, Depends(require("cpt.fiscal_years", "create"))]) -> FiscalYearOut:
    return await FiscalYearService.create(ctx.session, body)


@fiscal_years.get("", response_model=Page[FiscalYearOut], summary="Lister les exercices fiscaux")
async def list_fiscal_years(ctx: Annotated[Ctx, Depends(require("cpt.fiscal_years", "view"))],
                            params: Annotated[PageParams, Depends()]) -> dict:
    rows, total = await paginate(ctx.session, FiscalYear, params)
    return page_of(rows, total, params)


@fiscal_years.get("/{fiscal_year_id}", response_model=FiscalYearOut, summary="Récupérer un exercice fiscal")
async def get_fiscal_year(fiscal_year_id: UUID,
                         ctx: Annotated[Ctx, Depends(require("cpt.fiscal_years", "view"))]) -> FiscalYearOut:
    return await FiscalYearService.get(ctx.session, fiscal_year_id)


@fiscal_years.patch("/{fiscal_year_id}", response_model=FiscalYearOut, summary="Mettre à jour un exercice fiscal")
async def update_fiscal_year(fiscal_year_id: UUID, body: FiscalYearUpdate,
                              ctx: Annotated[Ctx, Depends(require("cpt.fiscal_years", "update"))]) -> FiscalYearOut:
    return await FiscalYearService.update(ctx.session, fiscal_year_id, body)


# ── Périodes ────────────────────────────────────────────────────────────────────

periods = APIRouter(prefix="/periods", tags=["Périodes"])


@periods.post("", response_model=PeriodOut, status_code=201, summary="Créer une période")
async def create_period(body: PeriodCreate,
                        ctx: Annotated[Ctx, Depends(require("cpt.periods", "create"))]) -> PeriodOut:
    return await PeriodService.create(ctx.session, body)


@periods.get("", response_model=Page[PeriodOut], summary="Lister les périodes")
async def list_periods(ctx: Annotated[Ctx, Depends(require("cpt.periods", "view"))],
                      params: Annotated[PageParams, Depends()],
                      fiscal_year_id: Annotated[UUID, Query(alias="fiscalYearId")] = None) -> dict:
    if fiscal_year_id:
        rows = await PeriodService.list_by_fiscal_year(ctx.session, fiscal_year_id)
        total = len(rows)
    else:
        rows, total = await paginate(ctx.session, Period, params)
    return page_of(rows, total, params)


@periods.get("/{period_id}", response_model=PeriodOut, summary="Récupérer une période")
async def get_period(period_id: UUID,
                    ctx: Annotated[Ctx, Depends(require("cpt.periods", "view"))]) -> PeriodOut:
    return await PeriodService.get(ctx.session, period_id)


@periods.patch("/{period_id}", response_model=PeriodOut, summary="Mettre à jour une période")
async def update_period(period_id: UUID, body: PeriodUpdate,
                        ctx: Annotated[Ctx, Depends(require("cpt.periods", "update"))]) -> PeriodOut:
    return await PeriodService.update(ctx.session, period_id, body)


# ── Tiers ───────────────────────────────────────────────────────────────────────

partners = APIRouter(prefix="/partners", tags=["Tiers"])


@partners.post("", response_model=PartnerOut, status_code=201, summary="Créer un tiers")
async def create_partner(body: PartnerCreate,
                         ctx: Annotated[Ctx, Depends(require("cpt.partners", "create"))]) -> PartnerOut:
    return await PartnerService.create(ctx.session, body)


@partners.get("", response_model=Page[PartnerOut], summary="Lister les tiers")
async def list_partners(ctx: Annotated[Ctx, Depends(require("cpt.partners", "view"))],
                       params: Annotated[PageParams, Depends()]) -> dict:
    rows, total = await paginate(ctx.session, Partner, params)
    return page_of(rows, total, params)


@partners.get("/{partner_id}", response_model=PartnerOut, summary="Récupérer un tiers")
async def get_partner(partner_id: UUID,
                     ctx: Annotated[Ctx, Depends(require("cpt.partners", "view"))]) -> PartnerOut:
    return await PartnerService.get(ctx.session, partner_id)


@partners.patch("/{partner_id}", response_model=PartnerOut, summary="Mettre à jour un tiers")
async def update_partner(partner_id: UUID, body: PartnerUpdate,
                         ctx: Annotated[Ctx, Depends(require("cpt.partners", "update"))]) -> PartnerOut:
    return await PartnerService.update(ctx.session, partner_id, body)


# ── Écritures comptables ─────────────────────────────────────────────────────────

moves = APIRouter(prefix="/moves", tags=["Écritures comptables"])


@moves.post("", response_model=MoveOut, status_code=201, summary="Créer une écriture")
async def create_move(body: MoveCreate,
                    ctx: Annotated[Ctx, Depends(require("cpt.moves", "create"))]) -> MoveOut:
    return await MoveService.create(ctx.session, body)


@moves.get("", response_model=Page[MoveOut], summary="Lister les écritures")
async def list_moves(ctx: Annotated[Ctx, Depends(require("cpt.moves", "view"))],
                    params: Annotated[PageParams, Depends()]) -> dict:
    rows, total = await paginate(ctx.session, Move, params)
    return page_of(rows, total, params)


@moves.get("/{move_id}", response_model=MoveOut, summary="Récupérer une écriture")
async def get_move(move_id: UUID,
                  ctx: Annotated[Ctx, Depends(require("cpt.moves", "view"))]) -> MoveOut:
    return await MoveService.get(ctx.session, move_id)


@moves.patch("/{move_id}", response_model=MoveOut, summary="Mettre à jour une écriture")
async def update_move(move_id: UUID, body: MoveUpdate,
                    ctx: Annotated[Ctx, Depends(require("cpt.moves", "update"))]) -> MoveOut:
    return await MoveService.update(ctx.session, move_id, body)


# ── Factures ─────────────────────────────────────────────────────────────────────

invoices = APIRouter(prefix="/invoices", tags=["Factures"])


@invoices.post("", response_model=InvoiceOut, status_code=201, summary="Créer une facture")
async def create_invoice(body: InvoiceCreate,
                         ctx: Annotated[Ctx, Depends(require("cpt.invoices", "create"))]) -> InvoiceOut:
    return await InvoiceService.create(ctx.session, body)


@invoices.get("", response_model=Page[InvoiceOut], summary="Lister les factures")
async def list_invoices(ctx: Annotated[Ctx, Depends(require("cpt.invoices", "view"))],
                       params: Annotated[PageParams, Depends()],
                       partner_id: Annotated[UUID, Query(alias="partnerId")] = None) -> dict:
    if partner_id:
        rows = await InvoiceService.list_by_partner(ctx.session, partner_id, params.skip, params.limit)
        total = len(rows)
    else:
        rows, total = await paginate(ctx.session, Invoice, params)
    return page_of(rows, total, params)


@invoices.get("/{invoice_id}", response_model=InvoiceOut, summary="Récupérer une facture")
async def get_invoice(invoice_id: UUID,
                     ctx: Annotated[Ctx, Depends(require("cpt.invoices", "view"))]) -> InvoiceOut:
    return await InvoiceService.get(ctx.session, invoice_id)


@invoices.patch("/{invoice_id}", response_model=InvoiceOut, summary="Mettre à jour une facture")
async def update_invoice(invoice_id: UUID, body: InvoiceUpdate,
                         ctx: Annotated[Ctx, Depends(require("cpt.invoices", "update"))]) -> InvoiceOut:
    return await InvoiceService.update(ctx.session, invoice_id, body)


# ── Lots de paiement ─────────────────────────────────────────────────────────────

payment_batches = APIRouter(prefix="/payment-batches", tags=["Lots de paiement"])


@payment_batches.post("", response_model=PaymentBatchOut, status_code=201, summary="Créer un lot de paiement")
async def create_payment_batch(body: PaymentBatchCreate,
                                ctx: Annotated[Ctx, Depends(require("cpt.payment_batches", "create"))]) -> PaymentBatchOut:
    return await PaymentBatchService.create(ctx.session, body)


@payment_batches.get("", response_model=Page[PaymentBatchOut], summary="Lister les lots de paiement")
async def list_payment_batches(ctx: Annotated[Ctx, Depends(require("cpt.payment_batches", "view"))],
                             params: Annotated[PageParams, Depends()]) -> dict:
    rows, total = await paginate(ctx.session, PaymentBatch, params)
    return page_of(rows, total, params)


@payment_batches.get("/{batch_id}", response_model=PaymentBatchOut, summary="Récupérer un lot de paiement")
async def get_payment_batch(batch_id: UUID,
                           ctx: Annotated[Ctx, Depends(require("cpt.payment_batches", "view"))]) -> PaymentBatchOut:
    return await PaymentBatchService.get(ctx.session, batch_id)


@payment_batches.patch("/{batch_id}", response_model=PaymentBatchOut, summary="Mettre à jour un lot de paiement")
async def update_payment_batch(batch_id: UUID, body: PaymentBatchUpdate,
                                ctx: Annotated[Ctx, Depends(require("cpt.payment_batches", "update"))]) -> PaymentBatchOut:
    return await PaymentBatchService.update(ctx.session, batch_id, body)


# ── Comptes bancaires ─────────────────────────────────────────────────────────

bank_accounts = APIRouter(prefix="/bank-accounts", tags=["Comptes bancaires"])


@bank_accounts.post("", response_model=BankAccountOut, status_code=201, summary="Créer un compte bancaire")
async def create_bank_account(body: BankAccountCreate,
                               ctx: Annotated[Ctx, Depends(require("cpt.bank_accounts", "create"))]) -> BankAccountOut:
    return await BankAccountService.create(ctx.session, body)


@bank_accounts.get("", response_model=Page[BankAccountOut], summary="Lister les comptes bancaires")
async def list_bank_accounts(ctx: Annotated[Ctx, Depends(require("cpt.bank_accounts", "view"))],
                            params: Annotated[PageParams, Depends()]) -> dict:
    rows, total = await paginate(ctx.session, BankAccount, params)
    return page_of(rows, total, params)


@bank_accounts.get("/{account_id}", response_model=BankAccountOut, summary="Récupérer un compte bancaire")
async def get_bank_account(account_id: UUID,
                           ctx: Annotated[Ctx, Depends(require("cpt.bank_accounts", "view"))]) -> BankAccountOut:
    return await BankAccountService.get(ctx.session, account_id)


# ── Immobilisations ─────────────────────────────────────────────────────────────

assets = APIRouter(prefix="/assets", tags=["Immobilisations"])


@assets.post("", response_model=AssetOut, status_code=201, summary="Créer une immobilisation")
async def create_asset(body: AssetCreate,
                       ctx: Annotated[Ctx, Depends(require("cpt.assets", "create"))]) -> AssetOut:
    return await AssetService.create(ctx.session, body)


@assets.get("", response_model=Page[AssetOut], summary="Lister les immobilisations")
async def list_assets(ctx: Annotated[Ctx, Depends(require("cpt.assets", "view"))],
                    params: Annotated[PageParams, Depends()]) -> dict:
    rows, total = await paginate(ctx.session, Asset, params)
    return page_of(rows, total, params)


@assets.get("/{asset_id}", response_model=AssetOut, summary="Récupérer une immobilisation")
async def get_asset(asset_id: UUID,
                  ctx: Annotated[Ctx, Depends(require("cpt.assets", "view"))]) -> AssetOut:
    return await AssetService.get(ctx.session, asset_id)


@assets.patch("/{asset_id}", response_model=AssetOut, summary="Mettre à jour une immobilisation")
async def update_asset(asset_id: UUID, body: AssetUpdate,
                    ctx: Annotated[Ctx, Depends(require("cpt.assets", "update"))]) -> AssetOut:
    return await AssetService.update(ctx.session, asset_id, body)


# ── Budgets ────────────────────────────────────────────────────────────────────

budgets = APIRouter(prefix="/budgets", tags=["Budgets"])


@budgets.post("", response_model=BudgetOut, status_code=201, summary="Créer un budget")
async def create_budget(body: BudgetCreate,
                       ctx: Annotated[Ctx, Depends(require("cpt.budgets", "create"))]) -> BudgetOut:
    return await BudgetService.create(ctx.session, body)


@budgets.get("", response_model=Page[BudgetOut], summary="Lister les budgets")
async def list_budgets(ctx: Annotated[Ctx, Depends(require("cpt.budgets", "view"))],
                    params: Annotated[PageParams, Depends()]) -> dict:
    rows, total = await paginate(ctx.session, Budget, params)
    return page_of(rows, total, params)


@budgets.get("/{budget_id}", response_model=BudgetOut, summary="Récupérer un budget")
async def get_budget(budget_id: UUID,
                  ctx: Annotated[Ctx, Depends(require("cpt.budgets", "view"))]) -> BudgetOut:
    return await BudgetService.get(ctx.session, budget_id)


@budgets.patch("/{budget_id}", response_model=BudgetOut, summary="Mettre à jour un budget")
async def update_budget(budget_id: UUID, body: BudgetUpdate,
                    ctx: Annotated[Ctx, Depends(require("cpt.budgets", "update"))]) -> BudgetOut:
    return await BudgetService.update(ctx.session, budget_id, body)


# ── Taux de change ───────────────────────────────────────────────────────────

exchange_rates = APIRouter(prefix="/exchange-rates", tags=["Taux de change"])


@exchange_rates.post("", response_model=ExchangeRateOut, status_code=201, summary="Créer un taux de change")
async def create_exchange_rate(body: ExchangeRateCreate,
                               ctx: Annotated[Ctx, Depends(require("cpt.exchange_rates", "create"))]) -> ExchangeRateOut:
    return await ExchangeRateService.create(ctx.session, body)


@exchange_rates.get("", response_model=Page[ExchangeRateOut], summary="Lister les taux de change")
async def list_exchange_rates(ctx: Annotated[Ctx, Depends(require("cpt.exchange_rates", "view"))],
                             params: Annotated[PageParams, Depends()]) -> dict:
    rows, total = await paginate(ctx.session, ExchangeRate, params)
    return page_of(rows, total, params)


@exchange_rates.get("/{rate_id}", response_model=ExchangeRateOut, summary="Récupérer un taux de change")
async def get_exchange_rate(rate_id: UUID,
                           ctx: Annotated[Ctx, Depends(require("cpt.exchange_rates", "view"))]) -> ExchangeRateOut:
    return await ExchangeRateService.get(ctx.session, rate_id)


# ── Intégrations inter-modules ─────────────────────────────────────────────────

integrations = APIRouter(prefix="/integrations", tags=["Intégrations"])


@integrations.post("/journal-entries/payment", status_code=201, summary="Créer une écriture comptable depuis un paiement (ENC)")
async def create_payment_journal_entry(
    payment_id: UUID,
    client_id: UUID,
    amount: int,
    payment_mode: str,
    payment_date: str,
    commercial_id: UUID,
    reference: str,
    ctx: Annotated[Ctx, Depends(require("cpt.moves", "create"))]
) -> dict:
    """Endpoint appelé par le module ENC lors de la validation d'un paiement."""
    move = await IntegrationService.create_payment_move(
        ctx.session, payment_id, client_id, amount, payment_mode,
        payment_date, commercial_id, reference
    )
    return {"move_id": move.id, "status": "created"}


for sub in (accounts, journals, taxes, fiscal_years, periods, partners, moves, invoices, payment_batches, bank_accounts, assets, budgets, exchange_rates, integrations):
    router.include_router(sub)
