"""Module 13 · Comptabilité complète — service métier."""
from datetime import date
from typing import Optional
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFound, BusinessRule
from app.core.ids import uuid7
from app.modules.cpt.models import (
    Account, Journal, Tax, FiscalYear, Period, Partner, Move, MoveLine, PostingRule,
    Invoice, PaymentBatch, Reconciliation, BankAccount, BankStatement, BankLine,
    Asset, Depreciation, AnalyticAccount, Budget, ExchangeRate, OcrDocument,
)
from app.modules.cpt.schemas import (
    AccountCreate, AccountOut, AccountUpdate,
    JournalCreate, JournalOut,
    TaxCreate, TaxOut,
    FiscalYearCreate, FiscalYearOut, FiscalYearUpdate,
    PeriodCreate, PeriodOut, PeriodUpdate,
    PartnerCreate, PartnerOut, PartnerUpdate,
    MoveCreate, MoveOut, MoveUpdate, MoveLineCreate, MoveLineOut,
    InvoiceCreate, InvoiceOut, InvoiceUpdate,
    PaymentBatchCreate, PaymentBatchOut, PaymentBatchUpdate,
    BankAccountCreate, BankAccountOut,
    AssetCreate, AssetOut, AssetUpdate,
    BudgetCreate, BudgetOut, BudgetUpdate,
    ExchangeRateCreate, ExchangeRateOut,
)


class AccountService:
    """Service métier pour le plan comptable."""

    @staticmethod
    async def create(db: AsyncSession, data: AccountCreate) -> AccountOut:
        """Créer un compte."""
        account = Account(
            id=uuid7(),
            code=data.code,
            libelle=data.libelle,
            type=data.account_type,
            parent_id=data.parent_id,
            lettrable=data.lettrable,
            devise=data.devise,
            actif=data.actif,
        )
        db.add(account)
        await db.commit()
        await db.refresh(account)
        return AccountOut.model_validate(account)

    @staticmethod
    async def get(db: AsyncSession, account_id: UUID) -> AccountOut:
        """Récupérer un compte."""
        account = await db.get(Account, account_id)
        if not account:
            raise NotFound("Compte non trouvé")
        return AccountOut.model_validate(account)

    @staticmethod
    async def list(db: AsyncSession, skip: int = 0, limit: int = 100) -> list[AccountOut]:
        """Lister les comptes."""
        result = await db.execute(
            select(Account)
            .offset(skip)
            .limit(limit)
            .order_by(Account.code)
        )
        return [AccountOut.model_validate(a) for a in result.scalars().all()]

    @staticmethod
    async def update(db: AsyncSession, account_id: UUID, data: AccountUpdate) -> AccountOut:
        """Mettre à jour un compte."""
        account = await db.get(Account, account_id)
        if not account:
            raise NotFound("Compte non trouvé")
        
        if data.libelle is not None:
            account.libelle = data.libelle
        if data.lettrable is not None:
            account.lettrable = data.lettrable
        if data.devise is not None:
            account.devise = data.devise
        if data.actif is not None:
            account.actif = data.actif
        
        await db.commit()
        await db.refresh(account)
        return AccountOut.model_validate(account)


class JournalService:
    """Service métier pour les journaux."""

    @staticmethod
    async def create(db: AsyncSession, data: JournalCreate) -> JournalOut:
        """Créer un journal."""
        journal = Journal(
            id=uuid7(),
            code=data.code,
            nom=data.nom,
            type=data.journal_type,
            compte_defaut_id=data.compte_defaut_id,
        )
        db.add(journal)
        await db.commit()
        await db.refresh(journal)
        return JournalOut.model_validate(journal)

    @staticmethod
    async def get(db: AsyncSession, journal_id: UUID) -> JournalOut:
        """Récupérer un journal."""
        journal = await db.get(Journal, journal_id)
        if not journal:
            raise NotFound("Journal non trouvé")
        return JournalOut.model_validate(journal)

    @staticmethod
    async def list(db: AsyncSession, skip: int = 0, limit: int = 100) -> list[JournalOut]:
        """Lister les journaux."""
        result = await db.execute(
            select(Journal)
            .offset(skip)
            .limit(limit)
            .order_by(Journal.code)
        )
        return [JournalOut.model_validate(j) for j in result.scalars().all()]


class TaxService:
    """Service métier pour les taxes."""

    @staticmethod
    async def create(db: AsyncSession, data: TaxCreate) -> TaxOut:
        """Créer une taxe."""
        tax = Tax(
            id=uuid7(),
            code=data.code,
            nom=data.nom,
            taux=data.taux,
            type=data.tax_type,
            compte_id=data.compte_id,
        )
        db.add(tax)
        await db.commit()
        await db.refresh(tax)
        return TaxOut.model_validate(tax)

    @staticmethod
    async def get(db: AsyncSession, tax_id: UUID) -> TaxOut:
        """Récupérer une taxe."""
        tax = await db.get(Tax, tax_id)
        if not tax:
            raise NotFound("Taxe non trouvée")
        return TaxOut.model_validate(tax)

    @staticmethod
    async def list(db: AsyncSession, skip: int = 0, limit: int = 100) -> list[TaxOut]:
        """Lister les taxes."""
        result = await db.execute(
            select(Tax)
            .offset(skip)
            .limit(limit)
            .order_by(Tax.code)
        )
        return [TaxOut.model_validate(t) for t in result.scalars().all()]


class FiscalYearService:
    """Service métier pour les exercices fiscaux."""

    @staticmethod
    async def create(db: AsyncSession, data: FiscalYearCreate) -> FiscalYearOut:
        """Créer un exercice fiscal."""
        fiscal_year = FiscalYear(
            id=uuid7(),
            code=data.code,
            debut=data.debut,
            fin=data.fin,
            statut=data.statut,
        )
        db.add(fiscal_year)
        await db.commit()
        await db.refresh(fiscal_year)
        return FiscalYearOut.model_validate(fiscal_year)

    @staticmethod
    async def get(db: AsyncSession, fiscal_year_id: UUID) -> FiscalYearOut:
        """Récupérer un exercice fiscal."""
        fiscal_year = await db.get(FiscalYear, fiscal_year_id)
        if not fiscal_year:
            raise NotFound("Exercice fiscal non trouvé")
        return FiscalYearOut.model_validate(fiscal_year)

    @staticmethod
    async def list(db: AsyncSession, skip: int = 0, limit: int = 100) -> list[FiscalYearOut]:
        """Lister les exercices fiscaux."""
        result = await db.execute(
            select(FiscalYear)
            .offset(skip)
            .limit(limit)
            .order_by(FiscalYear.debut.desc())
        )
        return [FiscalYearOut.model_validate(f) for f in result.scalars().all()]

    @staticmethod
    async def update(db: AsyncSession, fiscal_year_id: UUID, data: FiscalYearUpdate) -> FiscalYearOut:
        """Mettre à jour un exercice fiscal."""
        fiscal_year = await db.get(FiscalYear, fiscal_year_id)
        if not fiscal_year:
            raise NotFound("Exercice fiscal non trouvé")
        
        if data.statut is not None:
            fiscal_year.statut = data.statut
        
        await db.commit()
        await db.refresh(fiscal_year)
        return FiscalYearOut.model_validate(fiscal_year)


class PeriodService:
    """Service métier pour les périodes."""

    @staticmethod
    async def create(db: AsyncSession, data: PeriodCreate) -> PeriodOut:
        """Créer une période."""
        period = Period(
            id=uuid7(),
            fiscal_year_id=data.fiscal_year_id,
            debut=data.debut,
            fin=data.fin,
            statut=data.statut,
        )
        db.add(period)
        await db.commit()
        await db.refresh(period)
        return PeriodOut.model_validate(period)

    @staticmethod
    async def get(db: AsyncSession, period_id: UUID) -> PeriodOut:
        """Récupérer une période."""
        period = await db.get(Period, period_id)
        if not period:
            raise NotFound("Période non trouvée")
        return PeriodOut.model_validate(period)

    @staticmethod
    async def list_by_fiscal_year(db: AsyncSession, fiscal_year_id: UUID) -> list[PeriodOut]:
        """Lister les périodes d'un exercice."""
        result = await db.execute(
            select(Period)
            .where(Period.fiscal_year_id == fiscal_year_id)
            .order_by(Period.debut)
        )
        return [PeriodOut.model_validate(p) for p in result.scalars().all()]

    @staticmethod
    async def update(db: AsyncSession, period_id: UUID, data: PeriodUpdate) -> PeriodOut:
        """Mettre à jour une période."""
        period = await db.get(Period, period_id)
        if not period:
            raise NotFound("Période non trouvée")
        
        if data.statut is not None:
            period.statut = data.statut
        
        await db.commit()
        await db.refresh(period)
        return PeriodOut.model_validate(period)


class PartnerService:
    """Service métier pour les tiers."""

    @staticmethod
    async def create(db: AsyncSession, data: PartnerCreate) -> PartnerOut:
        """Créer un tiers."""
        partner = Partner(
            id=uuid7(),
            code=data.code,
            nom=data.nom,
            type=data.partner_type,
            client_id=data.client_id,
            compte_client_id=data.compte_client_id,
            compte_fournisseur_id=data.compte_fournisseur_id,
            nif=data.nif,
        )
        db.add(partner)
        await db.commit()
        await db.refresh(partner)
        return PartnerOut.model_validate(partner)

    @staticmethod
    async def get(db: AsyncSession, partner_id: UUID) -> PartnerOut:
        """Récupérer un tiers."""
        partner = await db.get(Partner, partner_id)
        if not partner:
            raise NotFound("Tiers non trouvé")
        return PartnerOut.model_validate(partner)

    @staticmethod
    async def list(db: AsyncSession, skip: int = 0, limit: int = 100) -> list[PartnerOut]:
        """Lister les tiers."""
        result = await db.execute(
            select(Partner)
            .offset(skip)
            .limit(limit)
            .order_by(Partner.code)
        )
        return [PartnerOut.model_validate(p) for p in result.scalars().all()]

    @staticmethod
    async def update(db: AsyncSession, partner_id: UUID, data: PartnerUpdate) -> PartnerOut:
        """Mettre à jour un tiers."""
        partner = await db.get(Partner, partner_id)
        if not partner:
            raise NotFound("Tiers non trouvé")
        
        if data.nom is not None:
            partner.nom = data.nom
        if data.compte_client_id is not None:
            partner.compte_client_id = data.compte_client_id
        if data.compte_fournisseur_id is not None:
            partner.compte_fournisseur_id = data.compte_fournisseur_id
        if data.nif is not None:
            partner.nif = data.nif
        
        await db.commit()
        await db.refresh(partner)
        return PartnerOut.model_validate(partner)


class MoveService:
    """Service métier pour les écritures comptables."""

    @staticmethod
    async def create(db: AsyncSession, data: MoveCreate) -> MoveOut:
        """Créer une écriture."""
        move = Move(
            id=uuid7(),
            numero=data.numero,
            journal_id=data.journal_id,
            period_id=data.period_id,
            date=data.date_comptable,
            libelle=data.libelle,
            etat=data.etat,
            source_type=data.source_type,
            evenement=data.evenement,
            source_id=data.source_id,
            devise=data.devise,
        )
        db.add(move)
        await db.commit()
        await db.refresh(move)
        return MoveOut.model_validate(move)

    @staticmethod
    async def get(db: AsyncSession, move_id: UUID) -> MoveOut:
        """Récupérer une écriture."""
        move = await db.get(Move, move_id)
        if not move:
            raise NotFound("Écriture non trouvée")
        return MoveOut.model_validate(move)

    @staticmethod
    async def update(db: AsyncSession, move_id: UUID, data: MoveUpdate) -> MoveOut:
        """Mettre à jour une écriture."""
        move = await db.get(Move, move_id)
        if not move:
            raise NotFound("Écriture non trouvée")
        
        if data.libelle is not None:
            move.libelle = data.libelle
        if data.etat is not None:
            move.etat = data.etat
        
        await db.commit()
        await db.refresh(move)
        return MoveOut.model_validate(move)


class InvoiceService:
    """Service métier pour les factures."""

    @staticmethod
    async def create(db: AsyncSession, data: InvoiceCreate) -> InvoiceOut:
        """Créer une facture."""
        invoice = Invoice(
            id=uuid7(),
            numero=data.numero,
            type=data.invoice_type,
            partner_id=data.partner_id,
            sale_id=data.sale_id,
            date_facture=data.date_facture,
            echeance=data.echeance,
            statut=data.statut,
            total_ht=data.total_ht,
            total_taxe=data.total_taxe,
            total_ttc=data.total_ttc,
        )
        db.add(invoice)
        await db.commit()
        await db.refresh(invoice)
        return InvoiceOut.model_validate(invoice)

    @staticmethod
    async def get(db: AsyncSession, invoice_id: UUID) -> InvoiceOut:
        """Récupérer une facture."""
        invoice = await db.get(Invoice, invoice_id)
        if not invoice:
            raise NotFound("Facture non trouvée")
        return InvoiceOut.model_validate(invoice)

    @staticmethod
    async def list_by_partner(db: AsyncSession, partner_id: UUID, skip: int = 0, limit: int = 100) -> list[InvoiceOut]:
        """Lister les factures d'un tiers."""
        result = await db.execute(
            select(Invoice)
            .where(Invoice.partner_id == partner_id)
            .offset(skip)
            .limit(limit)
            .order_by(Invoice.date.desc())
        )
        return [InvoiceOut.model_validate(i) for i in result.scalars().all()]

    @staticmethod
    async def update(db: AsyncSession, invoice_id: UUID, data: InvoiceUpdate) -> InvoiceOut:
        """Mettre à jour une facture."""
        invoice = await db.get(Invoice, invoice_id)
        if not invoice:
            raise NotFound("Facture non trouvée")
        
        if data.echeance is not None:
            invoice.echeance = data.echeance
        if data.statut is not None:
            invoice.statut = data.statut
        if data.total_ht is not None:
            invoice.total_ht = data.total_ht
        if data.total_taxe is not None:
            invoice.total_taxe = data.total_taxe
        if data.total_ttc is not None:
            invoice.total_ttc = data.total_ttc
        
        await db.commit()
        await db.refresh(invoice)
        return InvoiceOut.model_validate(invoice)


class PaymentBatchService:
    """Service métier pour les lots de paiement."""

    @staticmethod
    async def create(db: AsyncSession, data: PaymentBatchCreate) -> PaymentBatchOut:
        """Créer un lot de paiement."""
        batch = PaymentBatch(
            id=uuid7(),
            numero=data.numero,
            journal_id=data.journal_id,
            type=data.batch_type,
            date=data.payment_date,
            statut=data.statut,
        )
        db.add(batch)
        await db.commit()
        await db.refresh(batch)
        return PaymentBatchOut.model_validate(batch)

    @staticmethod
    async def get(db: AsyncSession, batch_id: UUID) -> PaymentBatchOut:
        """Récupérer un lot de paiement."""
        batch = await db.get(PaymentBatch, batch_id)
        if not batch:
            raise NotFound("Lot de paiement non trouvé")
        return PaymentBatchOut.model_validate(batch)

    @staticmethod
    async def update(db: AsyncSession, batch_id: UUID, data: PaymentBatchUpdate) -> PaymentBatchOut:
        """Mettre à jour un lot de paiement."""
        batch = await db.get(PaymentBatch, batch_id)
        if not batch:
            raise NotFound("Lot de paiement non trouvé")
        
        if data.statut is not None:
            batch.statut = data.statut
        
        await db.commit()
        await db.refresh(batch)
        return PaymentBatchOut.model_validate(batch)


class BankAccountService:
    """Service métier pour les comptes bancaires."""

    @staticmethod
    async def create(db: AsyncSession, data: BankAccountCreate) -> BankAccountOut:
        """Créer un compte bancaire."""
        account = BankAccount(
            id=uuid7(),
            nom=data.nom,
            iban=data.iban,
            journal_id=data.journal_id,
            devise=data.devise,
        )
        db.add(account)
        await db.commit()
        await db.refresh(account)
        return BankAccountOut.model_validate(account)

    @staticmethod
    async def get(db: AsyncSession, account_id: UUID) -> BankAccountOut:
        """Récupérer un compte bancaire."""
        account = await db.get(BankAccount, account_id)
        if not account:
            raise NotFound("Compte bancaire non trouvé")
        return BankAccountOut.model_validate(account)

    @staticmethod
    async def list(db: AsyncSession, skip: int = 0, limit: int = 100) -> list[BankAccountOut]:
        """Lister les comptes bancaires."""
        result = await db.execute(
            select(BankAccount)
            .offset(skip)
            .limit(limit)
            .order_by(BankAccount.nom)
        )
        return [BankAccountOut.model_validate(a) for a in result.scalars().all()]


class AssetService:
    """Service métier pour les immobilisations."""

    @staticmethod
    async def create(db: AsyncSession, data: AssetCreate) -> AssetOut:
        """Créer une immobilisation."""
        asset = Asset(
            id=uuid7(),
            code=data.code,
            libelle=data.libelle,
            compte_immo_id=data.compte_immo_id,
            compte_amort_id=data.compte_amort_id,
            date_acquisition=data.date_acquisition,
            valeur=data.valeur,
            duree_mois=data.duree_mois,
            methode=data.methode,
            statut=data.statut,
        )
        db.add(asset)
        await db.commit()
        await db.refresh(asset)
        return AssetOut.model_validate(asset)

    @staticmethod
    async def get(db: AsyncSession, asset_id: UUID) -> AssetOut:
        """Récupérer une immobilisation."""
        asset = await db.get(Asset, asset_id)
        if not asset:
            raise NotFound("Immobilisation non trouvée")
        return AssetOut.model_validate(asset)

    @staticmethod
    async def list(db: AsyncSession, skip: int = 0, limit: int = 100) -> list[AssetOut]:
        """Lister les immobilisations."""
        result = await db.execute(
            select(Asset)
            .offset(skip)
            .limit(limit)
            .order_by(Asset.code)
        )
        return [AssetOut.model_validate(a) for a in result.scalars().all()]

    @staticmethod
    async def update(db: AsyncSession, asset_id: UUID, data: AssetUpdate) -> AssetOut:
        """Mettre à jour une immobilisation."""
        asset = await db.get(Asset, asset_id)
        if not asset:
            raise NotFound("Immobilisation non trouvée")
        
        if data.statut is not None:
            asset.statut = data.statut
        
        await db.commit()
        await db.refresh(asset)
        return AssetOut.model_validate(asset)


class BudgetService:
    """Service métier pour les budgets."""

    @staticmethod
    async def create(db: AsyncSession, data: BudgetCreate) -> BudgetOut:
        """Créer un budget."""
        budget = Budget(
            id=uuid7(),
            nom=data.nom,
            fiscal_year_id=data.fiscal_year_id,
            statut=data.statut,
        )
        db.add(budget)
        await db.commit()
        await db.refresh(budget)
        return BudgetOut.model_validate(budget)

    @staticmethod
    async def get(db: AsyncSession, budget_id: UUID) -> BudgetOut:
        """Récupérer un budget."""
        budget = await db.get(Budget, budget_id)
        if not budget:
            raise NotFound("Budget non trouvé")
        return BudgetOut.model_validate(budget)

    @staticmethod
    async def list(db: AsyncSession, skip: int = 0, limit: int = 100) -> list[BudgetOut]:
        """Lister les budgets."""
        result = await db.execute(
            select(Budget)
            .offset(skip)
            .limit(limit)
            .order_by(Budget.nom)
        )
        return [BudgetOut.model_validate(b) for b in result.scalars().all()]

    @staticmethod
    async def update(db: AsyncSession, budget_id: UUID, data: BudgetUpdate) -> BudgetOut:
        """Mettre à jour un budget."""
        budget = await db.get(Budget, budget_id)
        if not budget:
            raise NotFound("Budget non trouvé")
        
        if data.statut is not None:
            budget.statut = data.statut
        
        await db.commit()
        await db.refresh(budget)
        return BudgetOut.model_validate(budget)


class ExchangeRateService:
    """Service métier pour les taux de change."""

    @staticmethod
    async def create(db: AsyncSession, data: ExchangeRateCreate) -> ExchangeRateOut:
        """Créer un taux de change."""
        rate = ExchangeRate(
            id=uuid7(),
            devise=data.devise,
            date=data.rate_date,
            taux=data.taux,
            source=data.source,
        )
        db.add(rate)
        await db.commit()
        await db.refresh(rate)
        return ExchangeRateOut.model_validate(rate)

    @staticmethod
    async def get(db: AsyncSession, rate_id: UUID) -> ExchangeRateOut:
        """Récupérer un taux de change."""
        rate = await db.get(ExchangeRate, rate_id)
        if not rate:
            raise NotFound("Taux de change non trouvé")
        return ExchangeRateOut.model_validate(rate)

    @staticmethod
    async def list(db: AsyncSession, skip: int = 0, limit: int = 100) -> list[ExchangeRateOut]:
        """Lister les taux de change."""
        result = await db.execute(
            select(ExchangeRate)
            .offset(skip)
            .limit(limit)
            .order_by(ExchangeRate.date.desc())
        )
        return [ExchangeRateOut.model_validate(r) for r in result.scalars().all()]
