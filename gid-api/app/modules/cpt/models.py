"""Module 13 · Comptabilité complète — tables de la base PAYS."""
from datetime import date
from typing import Any
from uuid import UUID

from sqlalchemy import (BigInteger, Boolean, CheckConstraint, Column, Date, DateTime, ForeignKey, Integer, String,
                        Table, Text, UniqueConstraint, func, Enum as SQLEnum)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import CountryBase, Timestamps, UUIDPk

ACCOUNT_TYPES = ("actif", "passif", "charge", "produit", "capitaux", "tiers", "stock", "banque", "caisse")
JOURNAL_TYPES = ("vente", "achat", "caisse", "banque", "paie", "stock", "divers", "od")
TAX_TYPES = ("tva", "retenue", "autre")
FISCAL_STATUSES = ("ouvert", "clos")
PERIOD_STATUSES = ("ouverte", "verrouillee")
MOVE_STATUSES = ("brouillon", "valide", "extourne")
INVOICE_TYPES = ("client", "fournisseur", "avoir_client", "avoir_fournisseur")
INVOICE_STATUSES = ("brouillon", "valide", "paye", "annule")
PAYMENT_BATCH_TYPES = ("clients", "fournisseurs", "salaires")
PAYMENT_BATCH_STATUSES = ("brouillon", "valide", "paye")
RECONCILIATION_TYPES = ("lettrage", "rapprochement")
BANK_LINE_STATUSES = ("a_rapprocher", "rapprochee")
ASSET_STATUSES = ("en_service", "cede", "amorti")
DEPRECIATION_METHODS = ("lineaire", "degressif")
EXPENSE_STATUSES = ("brouillon", "soumise", "approuvee", "payee", "refusee")
CANDIDATE_STATUSES = ("recu", "entretien", "offre", "embauche", "refuse")
LEAVE_STATUSES = ("demande", "approuve", "refuse", "annule")
PAYSLIP_STATUSES = ("brouillon", "valide", "rectifie")
PAYROLL_STATUSES = ("calcul", "controle", "valide", "paye")
CONTRIBUTION_STATUSES = ("genere", "transmis")


class Account(UUIDPk, Timestamps, CountryBase):
    """Plan comptable."""
    __tablename__ = "account"
    __table_args__ = (
        CheckConstraint(f"type IN {ACCOUNT_TYPES}", name="account_type"),
    )

    code: Mapped[str] = mapped_column(String(20), nullable=False, unique=True)
    libelle: Mapped[str] = mapped_column(String(200), nullable=False)
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    parent_id: Mapped[UUID | None] = mapped_column(ForeignKey("account.id"), nullable=True, doc="Compte parent")
    lettrable: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    devise: Mapped[str | None] = mapped_column(String(3), nullable=True)
    actif: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    parent: Mapped["Account | None"] = relationship(back_populates="children", remote_side="Account.id")
    children: Mapped[list["Account"]] = relationship(back_populates="parent")


class Journal(UUIDPk, Timestamps, CountryBase):
    """Journaux comptables."""
    __tablename__ = "journal"
    __table_args__ = (
        CheckConstraint(f"type IN {JOURNAL_TYPES}", name="journal_type"),
    )

    code: Mapped[str] = mapped_column(String(20), nullable=False, unique=True)
    nom: Mapped[str] = mapped_column(String(200), nullable=False)
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    compte_defaut_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Compte par défaut")


class Tax(UUIDPk, Timestamps, CountryBase):
    """Taxes (TVA, retenues)."""
    __tablename__ = "tax"
    __table_args__ = (
        CheckConstraint(f"type IN {TAX_TYPES}", name="tax_type"),
    )

    code: Mapped[str] = mapped_column(String(20), nullable=False, unique=True)
    nom: Mapped[str] = mapped_column(String(200), nullable=False)
    taux: Mapped[float] = mapped_column(nullable=False, doc="Taux en pourcentage")
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    compte_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Compte de taxe")


class FiscalYear(UUIDPk, Timestamps, CountryBase):
    """Exercices fiscaux."""
    __tablename__ = "fiscal_year"
    __table_args__ = (
        CheckConstraint(f"statut IN {FISCAL_STATUSES}", name="fiscal_status"),
    )

    code: Mapped[str] = mapped_column(String(20), nullable=False, unique=True)
    debut: Mapped[date] = mapped_column(Date, nullable=False)
    fin: Mapped[date] = mapped_column(Date, nullable=False)
    statut: Mapped[str] = mapped_column(String(20), default="ouvert", nullable=False)

    periods: Mapped[list["Period"]] = relationship(back_populates="fiscal_year", cascade="all, delete-orphan")


class Period(UUIDPk, Timestamps, CountryBase):
    """Périodes comptables."""
    __tablename__ = "period"
    __table_args__ = (
        CheckConstraint(f"statut IN {PERIOD_STATUSES}", name="period_status"),
    )

    fiscal_year_id: Mapped[UUID] = mapped_column(ForeignKey("fiscal_year.id", ondelete="CASCADE"), nullable=False)
    debut: Mapped[date] = mapped_column(Date, nullable=False)
    fin: Mapped[date] = mapped_column(Date, nullable=False)
    statut: Mapped[str] = mapped_column(String(20), default="ouverte", nullable=False)

    fiscal_year: Mapped["FiscalYear"] = relationship(back_populates="periods")
    moves: Mapped[list["Move"]] = relationship(back_populates="period", cascade="all, delete-orphan")


class Partner(UUIDPk, Timestamps, CountryBase):
    """Tiers (clients, fournisseurs, salariés)."""
    __tablename__ = "partner"
    __table_args__ = (
        CheckConstraint("type IN ('client', 'fournisseur', 'salarie', 'autre')", name="partner_type"),
    )

    code: Mapped[str] = mapped_column(String(20), nullable=False, unique=True)
    nom: Mapped[str] = mapped_column(String(200), nullable=False)
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    client_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Référence vers app_user si client")
    compte_client_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Compte client")
    compte_fournisseur_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Compte fournisseur")
    nif: Mapped[str | None] = mapped_column(String(50), nullable=True)


class Move(UUIDPk, Timestamps, CountryBase):
    """Écritures comptables."""
    __tablename__ = "move"
    __table_args__ = (
        CheckConstraint(f"etat IN {MOVE_STATUSES}", name="move_status"),
        UniqueConstraint("source_type", "source_id", "evenement", name="move_source_unique"),
    )

    numero: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    journal_id: Mapped[UUID] = mapped_column(ForeignKey("journal.id"), nullable=False)
    period_id: Mapped[UUID] = mapped_column(ForeignKey("period.id", ondelete="CASCADE"), nullable=False)
    date_comptable: Mapped[date] = mapped_column(Date, nullable=False)
    libelle: Mapped[str | None] = mapped_column(String(500), nullable=True)
    etat: Mapped[str] = mapped_column(String(20), default="brouillon", nullable=False)
    source_type: Mapped[str | None] = mapped_column(String(50), nullable=True, doc="Type de la source (ex: sale, payment)")
    evenement: Mapped[str | None] = mapped_column(String(50), nullable=True, doc="Événement déclencheur")
    source_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="ID de la source")
    extourne_de_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="ID de l'écriture extournée")
    devise: Mapped[str] = mapped_column(String(3), default="XOF", nullable=False)

    journal: Mapped["Journal"] = relationship()
    period: Mapped["Period"] = relationship(back_populates="moves")
    lines: Mapped[list["MoveLine"]] = relationship(back_populates="move", cascade="all, delete-orphan")


class MoveLine(UUIDPk, Timestamps, CountryBase):
    """Lignes d'écriture."""
    __tablename__ = "move_line"
    __table_args__ = (
        CheckConstraint("debit>=0", name="move_line_debit_ge_0"),
        CheckConstraint("credit>=0", name="move_line_credit_ge_0"),
    )

    move_id: Mapped[UUID] = mapped_column(ForeignKey("move.id", ondelete="CASCADE"), nullable=False)
    account_id: Mapped[UUID] = mapped_column(ForeignKey("account.id"), nullable=False)
    partner_id: Mapped[UUID | None] = mapped_column(nullable=True)
    debit: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False, doc="Débit en FCFA")
    credit: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False, doc="Crédit en FCFA")
    devise: Mapped[str | None] = mapped_column(String(3), nullable=True)
    montant_devise: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Montant en devise d'origine")
    taux: Mapped[float | None] = mapped_column(nullable=True, doc="Taux de change")
    analytic_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Compte analytique")
    tax_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Taxe")
    echeance: Mapped[date | None] = mapped_column(Date, nullable=True, doc="Date d'échéance")
    lettrage_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="ID du lettrage")

    move: Mapped["Move"] = relationship(back_populates="lines")
    account: Mapped["Account"] = relationship()


class PostingRule(UUIDPk, Timestamps, CountryBase):
    """Règles d'écriture automatique."""
    __tablename__ = "posting_rule"
    __table_args__ = (
        UniqueConstraint("evenement", "family_id", name="posting_rule_unique"),
    )

    evenement: Mapped[str] = mapped_column(String(50), nullable=False, doc="Événement déclencheur")
    journal_id: Mapped[UUID] = mapped_column(ForeignKey("journal.id"), nullable=False)
    compte_debit_id: Mapped[UUID] = mapped_column(ForeignKey("account.id"), nullable=False)
    compte_credit_id: Mapped[UUID] = mapped_column(ForeignKey("account.id"), nullable=False)
    family_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Famille d'article")
    actif: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    journal: Mapped["Journal"] = relationship()
    compte_debit: Mapped["Account"] = relationship(foreign_keys=[compte_debit_id])
    compte_credit: Mapped["Account"] = relationship(foreign_keys=[compte_credit_id])


class Invoice(UUIDPk, Timestamps, CountryBase):
    """Factures clients/fournisseurs."""
    __tablename__ = "invoice"
    __table_args__ = (
        CheckConstraint(f"type IN {INVOICE_TYPES}", name="invoice_type"),
        CheckConstraint(f"statut IN {INVOICE_STATUSES}", name="invoice_status"),
    )

    numero: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    partner_id: Mapped[UUID] = mapped_column(ForeignKey("partner.id"), nullable=False)
    sale_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Référence vers la vente")
    purchase_order_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Référence vers le bon de commande")
    goods_receipt_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Référence vers le bon de réception")
    date_facture: Mapped[date] = mapped_column(Date, nullable=False)
    echeance: Mapped[date | None] = mapped_column(Date, nullable=True)
    statut: Mapped[str] = mapped_column(String(20), default="brouillon", nullable=False)
    total_ht: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Total hors taxe")
    total_taxe: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Total taxes")
    total_ttc: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Total TTC")
    move_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Écriture comptable générée")
    origine_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="ID de la facture d'origine pour avoirs")

    partner: Mapped["Partner"] = relationship()
    lines: Mapped[list["InvoiceLine"]] = relationship(back_populates="invoice", cascade="all, delete-orphan")


class InvoiceLine(UUIDPk, Timestamps, CountryBase):
    """Lignes de facture."""
    __tablename__ = "invoice_line"

    invoice_id: Mapped[UUID] = mapped_column(ForeignKey("invoice.id", ondelete="CASCADE"), nullable=False)
    article_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Référence vers l'article")
    libelle: Mapped[str | None] = mapped_column(String(500), nullable=True)
    quantite: Mapped[float] = mapped_column(nullable=False, doc="Quantité")
    prix_unitaire: Mapped[int] = mapped_column(BigInteger, nullable=False, doc="Prix unitaire en FCFA")
    tax_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Taxe")
    total: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Total ligne")

    invoice: Mapped["Invoice"] = relationship(back_populates="lines")


class PaymentBatch(UUIDPk, Timestamps, CountryBase):
    """Lots de paiement."""
    __tablename__ = "payment_batch"
    __table_args__ = (
        CheckConstraint(f"type IN {PAYMENT_BATCH_TYPES}", name="payment_batch_type"),
        CheckConstraint(f"statut IN {PAYMENT_BATCH_STATUSES}", name="payment_batch_status"),
    )

    numero: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    journal_id: Mapped[UUID | None] = mapped_column(ForeignKey("journal.id"), nullable=True)
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    statut: Mapped[str] = mapped_column(String(20), default="brouillon", nullable=False)
    total: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Total du lot")

    journal: Mapped["Journal"] = relationship()
    lines: Mapped[list["PaymentBatchLine"]] = relationship(back_populates="batch", cascade="all, delete-orphan")


class PaymentBatchLine(UUIDPk, Timestamps, CountryBase):
    """Lignes de lot de paiement."""
    __tablename__ = "payment_batch_line"

    batch_id: Mapped[UUID] = mapped_column(ForeignKey("payment_batch.id", ondelete="CASCADE"), nullable=False)
    partner_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Tiers concerné")
    invoice_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Facture concernée")
    payslip_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Bulletin de paie concerné")
    montant: Mapped[int] = mapped_column(BigInteger, nullable=False, doc="Montant en FCFA")
    arrondi: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False, doc="Arrondi")
    mode: Mapped[str | None] = mapped_column(String(20), nullable=True, doc="Mode de paiement")
    reference: Mapped[str | None] = mapped_column(String(100), nullable=True, doc="Référence de paiement")

    batch: Mapped["PaymentBatch"] = relationship(back_populates="lines")


class Reconciliation(UUIDPk, Timestamps, CountryBase):
    """Lettrage et rapprochement."""
    __tablename__ = "reconciliation"
    __table_args__ = (
        CheckConstraint(f"type IN {RECONCILIATION_TYPES}", name="reconciliation_type"),
    )

    code: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    partner_id: Mapped[UUID | None] = mapped_column(nullable=True)
    account_id: Mapped[UUID | None] = mapped_column(nullable=True)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    type: Mapped[str] = mapped_column(String(20), nullable=False)


class BankAccount(UUIDPk, Timestamps, CountryBase):
    """Comptes bancaires."""
    __tablename__ = "bank_account"

    nom: Mapped[str] = mapped_column(String(200), nullable=False)
    iban: Mapped[str | None] = mapped_column(String(50), nullable=True)
    journal_id: Mapped[UUID] = mapped_column(ForeignKey("journal.id"), nullable=False)
    devise: Mapped[str] = mapped_column(String(3), default="XOF", nullable=False)

    journal: Mapped["Journal"] = relationship()
    statements: Mapped[list["BankStatement"]] = relationship(back_populates="bank_account", cascade="all, delete-orphan")


class BankStatement(UUIDPk, Timestamps, CountryBase):
    """Relevés bancaires."""
    __tablename__ = "bank_statement"

    bank_account_id: Mapped[UUID] = mapped_column(ForeignKey("bank_account.id", ondelete="CASCADE"), nullable=False)
    debut: Mapped[date] = mapped_column(Date, nullable=False)
    fin: Mapped[date] = mapped_column(Date, nullable=False)
    solde_debut: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Solde début")
    solde_fin: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Solde fin")
    fichier: Mapped[str | None] = mapped_column(Text, nullable=True, doc="Fichier du relevé")

    bank_account: Mapped["BankAccount"] = relationship(back_populates="statements")
    lines: Mapped[list["BankLine"]] = relationship(back_populates="statement", cascade="all, delete-orphan")


class BankLine(UUIDPk, Timestamps, CountryBase):
    """Lignes de relevé bancaire."""
    __tablename__ = "bank_line"
    __table_args__ = (
        CheckConstraint(f"statut IN {BANK_LINE_STATUSES}", name="bank_line_status"),
    )

    statement_id: Mapped[UUID] = mapped_column(ForeignKey("bank_statement.id", ondelete="CASCADE"), nullable=False)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    libelle: Mapped[str | None] = mapped_column(String(500), nullable=True)
    montant: Mapped[int] = mapped_column(BigInteger, nullable=False, doc="Montant en FCFA")
    reference: Mapped[str | None] = mapped_column(String(100), nullable=True)
    move_line_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Ligne d'écriture rapprochée")
    statut: Mapped[str] = mapped_column(String(20), default="a_rapprocher", nullable=False)

    statement: Mapped["BankStatement"] = relationship(back_populates="lines")


class Asset(UUIDPk, Timestamps, CountryBase):
    """Immobilisations."""
    __tablename__ = "asset"
    __table_args__ = (
        CheckConstraint(f"methode IN {DEPRECIATION_METHODS}", name="asset_method"),
        CheckConstraint(f"statut IN {ASSET_STATUSES}", name="asset_status"),
    )

    code: Mapped[str] = mapped_column(String(20), nullable=False, unique=True)
    libelle: Mapped[str] = mapped_column(String(200), nullable=False)
    compte_immo_id: Mapped[UUID] = mapped_column(ForeignKey("account.id"), nullable=False, doc="Compte d'immobilisation")
    compte_amort_id: Mapped[UUID] = mapped_column(ForeignKey("account.id"), nullable=False, doc="Compte d'amortissement")
    date_acquisition: Mapped[date] = mapped_column(Date, nullable=False)
    valeur: Mapped[int] = mapped_column(BigInteger, nullable=False, doc="Valeur d'acquisition en FCFA")
    duree_mois: Mapped[int] = mapped_column(Integer, nullable=False, doc="Durée d'amortissement en mois")
    methode: Mapped[str] = mapped_column(String(20), default="lineaire", nullable=False)
    statut: Mapped[str] = mapped_column(String(20), default="en_service", nullable=False)

    compte_immo: Mapped["Account"] = relationship(foreign_keys=[compte_immo_id])
    compte_amort: Mapped["Account"] = relationship(foreign_keys=[compte_amort_id])
    depreciations: Mapped[list["Depreciation"]] = relationship(back_populates="asset", cascade="all, delete-orphan")


class Depreciation(UUIDPk, Timestamps, CountryBase):
    """Amortissements."""
    __tablename__ = "depreciation"
    __table_args__ = (
        UniqueConstraint("asset_id", "periode", name="depreciation_unique"),
    )

    asset_id: Mapped[UUID] = mapped_column(ForeignKey("asset.id", ondelete="CASCADE"), nullable=False)
    periode: Mapped[date] = mapped_column(Date, nullable=False)
    montant: Mapped[int] = mapped_column(BigInteger, nullable=False, doc="Montant d'amortissement en FCFA")
    move_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Écriture comptable générée")

    asset: Mapped["Asset"] = relationship(back_populates="depreciations")


class AnalyticAccount(UUIDPk, Timestamps, CountryBase):
    """Comptes analytiques."""
    __tablename__ = "analytic_account"

    code: Mapped[str] = mapped_column(String(20), nullable=False, unique=True)
    nom: Mapped[str] = mapped_column(String(200), nullable=False)
    parent_id: Mapped[UUID | None] = mapped_column(nullable=True)
    agency_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Agence concernée")


class Budget(UUIDPk, Timestamps, CountryBase):
    """Budgets."""
    __tablename__ = "budget"
    __table_args__ = (
        CheckConstraint("statut IN ('brouillon', 'valide')", name="budget_status"),
    )

    nom: Mapped[str] = mapped_column(String(200), nullable=False)
    fiscal_year_id: Mapped[UUID] = mapped_column(ForeignKey("fiscal_year.id"), nullable=False)
    statut: Mapped[str] = mapped_column(String(20), default="brouillon", nullable=False)

    fiscal_year: Mapped["FiscalYear"] = relationship()
    lines: Mapped[list["BudgetLine"]] = relationship(back_populates="budget", cascade="all, delete-orphan")


class BudgetLine(UUIDPk, Timestamps, CountryBase):
    """Lignes de budget."""
    __tablename__ = "budget_line"

    budget_id: Mapped[UUID] = mapped_column(ForeignKey("budget.id", ondelete="CASCADE"), nullable=False)
    account_id: Mapped[UUID] = mapped_column(ForeignKey("account.id"), nullable=False)
    analytic_id: Mapped[UUID | None] = mapped_column(nullable=True)
    periode: Mapped[date] = mapped_column(Date, nullable=False)
    montant: Mapped[int] = mapped_column(BigInteger, nullable=False, doc="Montant budgété en FCFA")

    budget: Mapped["Budget"] = relationship(back_populates="lines")
    account: Mapped["Account"] = relationship()


class ExchangeRate(UUIDPk, Timestamps, CountryBase):
    """Taux de change."""
    __tablename__ = "exchange_rate"
    __table_args__ = (
        UniqueConstraint("devise", "date", name="exchange_rate_unique"),
    )

    devise: Mapped[str] = mapped_column(String(3), nullable=False)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    taux: Mapped[float] = mapped_column(nullable=False, doc="Taux de change")
    source: Mapped[str | None] = mapped_column(String(50), nullable=True, doc="Source du taux")


class OcrDocument(UUIDPk, Timestamps, CountryBase):
    """Documents OCR (factures, relevés)."""
    __tablename__ = "ocr_document"
    __table_args__ = (
        CheckConstraint("type IN ('facture', 'releve')", name="ocr_type"),
        CheckConstraint("statut IN ('envoye', 'lu', 'echec', 'valide')", name="ocr_status"),
    )

    fichier: Mapped[str] = mapped_column(Text, nullable=False, doc="Fichier du document")
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    statut: Mapped[str] = mapped_column(String(20), default="envoye", nullable=False)
    texte: Mapped[str | None] = mapped_column(Text, nullable=True, doc="Texte extrait par OCR")
    resultat: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True, doc="Résultat structuré")
    invoice_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Facture créée")
