"""Module 13 · Comptabilité complète — schemas Pydantic v2."""
from datetime import date, datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import Field

from app.core.schemas import Schema


# ── Plan comptable ───────────────────────────────────────────────────────────────

class AccountCreate(Schema):
    """Création d'un compte."""
    code: str = Field(max_length=20, description="Code du compte")
    libelle: str = Field(max_length=200, description="Libellé du compte")
    account_type: Literal["actif", "passif", "charge", "produit", "capitaux", "tiers", "stock", "banque", "caisse"] = Field(description="Type de compte")
    parent_id: UUID | None = Field(None, description="Compte parent")
    lettrable: bool = False
    devise: str | None = Field(None, max_length=3, description="Devise")
    actif: bool = True


class AccountOut(Schema):
    """Compte."""
    id: UUID
    code: str
    libelle: str
    account_type: str
    parent_id: UUID | None
    lettrable: bool
    devise: str | None
    actif: bool
    created_at: datetime
    updated_at: datetime


class AccountUpdate(Schema):
    """Mise à jour d'un compte."""
    libelle: str | None = Field(None, max_length=200)
    lettrable: bool | None = None
    devise: str | None = Field(None, max_length=3)
    actif: bool | None = None
    reason: str | None = Field(None, min_length=3, description="Motif de la modification")


# ── Journaux ─────────────────────────────────────────────────────────────────────

class JournalCreate(Schema):
    """Création d'un journal."""
    code: str = Field(max_length=20, description="Code du journal")
    nom: str = Field(max_length=200, description="Nom du journal")
    journal_type: Literal["vente", "achat", "caisse", "banque", "paie", "stock", "divers", "od"] = Field(description="Type de journal")
    compte_defaut_id: UUID | None = Field(None, description="Compte par défaut")


class JournalOut(Schema):
    """Journal."""
    id: UUID
    code: str
    nom: str
    journal_type: str
    compte_defaut_id: UUID | None
    created_at: datetime
    updated_at: datetime


# ── Taxes ───────────────────────────────────────────────────────────────────────

class TaxCreate(Schema):
    """Création d'une taxe."""
    code: str = Field(max_length=20, description="Code de la taxe")
    nom: str = Field(max_length=200, description="Nom de la taxe")
    taux: float = Field(ge=0, description="Taux en pourcentage")
    tax_type: Literal["tva", "retenue", "autre"] = Field(description="Type de taxe")
    compte_id: UUID | None = Field(None, description="Compte de taxe")


class TaxOut(Schema):
    """Taxe."""
    id: UUID
    code: str
    nom: str
    taux: float
    tax_type: str
    compte_id: UUID | None
    created_at: datetime
    updated_at: datetime


# ── Exercices fiscaux ─────────────────────────────────────────────────────────────

class FiscalYearCreate(Schema):
    """Création d'un exercice fiscal."""
    code: str = Field(max_length=20, description="Code de l'exercice")
    debut: date = Field(description="Date de début")
    fin: date = Field(description="Date de fin")
    statut: Literal["ouvert", "clos"] = "ouvert"


class FiscalYearOut(Schema):
    """Exercice fiscal."""
    id: UUID
    code: str
    debut: date
    fin: date
    statut: str
    created_at: datetime
    updated_at: datetime


class FiscalYearUpdate(Schema):
    """Mise à jour d'un exercice fiscal."""
    statut: Literal["ouvert", "clos"] | None = None


# ── Périodes ────────────────────────────────────────────────────────────────────

class PeriodCreate(Schema):
    """Création d'une période."""
    fiscal_year_id: UUID = Field(description="Exercice fiscal")
    debut: date = Field(description="Date de début")
    fin: date = Field(description="Date de fin")
    statut: Literal["ouverte", "verrouillee"] = "ouverte"


class PeriodOut(Schema):
    """Période."""
    id: UUID
    fiscal_year_id: UUID
    debut: date
    fin: date
    statut: str
    created_at: datetime
    updated_at: datetime


class PeriodUpdate(Schema):
    """Mise à jour d'une période."""
    statut: Literal["ouverte", "verrouillee"] | None = None


# ── Tiers ───────────────────────────────────────────────────────────────────────

class PartnerCreate(Schema):
    """Création d'un tiers."""
    code: str = Field(max_length=20, description="Code du tiers")
    nom: str = Field(max_length=200, description="Nom du tiers")
    partner_type: Literal["client", "fournisseur", "salarie", "autre"] = Field(description="Type de tiers")
    client_id: UUID | None = Field(None, description="Référence vers app_user si client")
    compte_client_id: UUID | None = Field(None, description="Compte client")
    compte_fournisseur_id: UUID | None = Field(None, description="Compte fournisseur")
    nif: str | None = Field(None, max_length=50, description="Numéro d'identification fiscale")


class PartnerOut(Schema):
    """Tiers."""
    id: UUID
    code: str
    nom: str
    partner_type: str
    client_id: UUID | None
    compte_client_id: UUID | None
    compte_fournisseur_id: UUID | None
    nif: str | None
    created_at: datetime
    updated_at: datetime


class PartnerUpdate(Schema):
    """Mise à jour d'un tiers."""
    nom: str | None = Field(None, max_length=200)
    compte_client_id: UUID | None = None
    compte_fournisseur_id: UUID | None = None
    nif: str | None = Field(None, max_length=50)


# ── Écritures comptables ─────────────────────────────────────────────────────────

class MoveCreate(Schema):
    """Création d'une écriture."""
    numero: str = Field(max_length=50, description="Numéro de l'écriture")
    journal_id: UUID = Field(description="Journal")
    period_id: UUID = Field(description="Période")
    date_comptable: date = Field(description="Date de l'écriture")
    libelle: str | None = Field(None, max_length=500, description="Libellé")
    etat: Literal["brouillon", "valide", "extourne"] = "brouillon"
    source_type: str | None = Field(None, max_length=50, description="Type de la source")
    evenement: str | None = Field(None, max_length=50, description="Événement déclencheur")
    source_id: UUID | None = Field(None, description="ID de la source")
    devise: str = "XOF"


class MoveOut(Schema):
    """Écriture."""
    id: UUID
    numero: str
    journal_id: UUID
    period_id: UUID
    date_comptable: date
    libelle: str | None
    etat: str
    source_type: str | None
    evenement: str | None
    source_id: UUID | None
    devise: str
    created_at: datetime
    updated_at: datetime


class MoveUpdate(Schema):
    """Mise à jour d'une écriture."""
    libelle: str | None = Field(None, max_length=500)
    etat: Literal["brouillon", "valide", "extourne"] | None = None


class MoveLineCreate(Schema):
    """Création d'une ligne d'écriture."""
    move_id: UUID = Field(description="Écriture")
    account_id: UUID = Field(description="Compte")
    partner_id: UUID | None = Field(None, description="Tiers")
    debit: int = Field(ge=0, description="Débit en FCFA")
    credit: int = Field(ge=0, description="Crédit en FCFA")
    devise: str | None = Field(None, max_length=3)
    montant_devise: int | None = Field(None, ge=0)
    taux: float | None = Field(None, ge=0)
    analytic_id: UUID | None = Field(None, description="Compte analytique")
    tax_id: UUID | None = Field(None, description="Taxe")
    echeance: date | None = Field(None, description="Date d'échéance")


class MoveLineOut(Schema):
    """Ligne d'écriture."""
    id: UUID
    move_id: UUID
    account_id: UUID
    partner_id: UUID | None
    debit: int
    credit: int
    devise: str | None
    montant_devise: int | None
    taux: float | None
    analytic_id: UUID | None
    tax_id: UUID | None
    echeance: date | None
    created_at: datetime
    updated_at: datetime


# ── Factures ─────────────────────────────────────────────────────────────────────

class InvoiceCreate(Schema):
    """Création d'une facture."""
    numero: str = Field(max_length=50, description="Numéro de facture")
    invoice_type: Literal["client", "fournisseur", "avoir_client", "avoir_fournisseur"] = Field(description="Type de facture")
    partner_id: UUID = Field(description="Tiers")
    sale_id: UUID | None = Field(None, description="Référence vers la vente")
    date_facture: date = Field(description="Date de facture")
    echeance: date | None = None
    statut: Literal["brouillon", "valide", "paye", "annule"] = "brouillon"
    total_ht: int | None = Field(None, ge=0, description="Total hors taxe")
    total_taxe: int | None = Field(None, ge=0, description="Total taxes")
    total_ttc: int | None = Field(None, ge=0, description="Total TTC")


class InvoiceOut(Schema):
    """Facture."""
    id: UUID
    numero: str
    invoice_type: str
    partner_id: UUID
    sale_id: UUID | None
    purchase_order_id: UUID | None
    goods_receipt_id: UUID | None
    date_facture: date
    echeance: date | None
    statut: str
    total_ht: int | None
    total_taxe: int | None
    total_ttc: int | None
    move_id: UUID | None
    origine_id: UUID | None
    created_at: datetime
    updated_at: datetime
    created_at: datetime
    updated_at: datetime


class InvoiceUpdate(Schema):
    """Mise à jour d'une facture."""
    echeance: date | None = None
    statut: Literal["brouillon", "valide", "paye", "annule"] | None = None
    total_ht: int | None = Field(None, ge=0)
    total_taxe: int | None = Field(None, ge=0)
    total_ttc: int | None = Field(None, ge=0)


# ── Lots de paiement ─────────────────────────────────────────────────────────────

class PaymentBatchCreate(Schema):
    """Création d'un lot de paiement."""
    numero: str = Field(max_length=50, description="Numéro du lot")
    journal_id: UUID | None = Field(None, description="Journal")
    batch_type: Literal["clients", "fournisseurs", "salaires"] = Field(description="Type de lot")
    payment_date: date = Field(description="Date du paiement")
    statut: Literal["brouillon", "valide", "paye"] = "brouillon"


class PaymentBatchOut(Schema):
    """Lot de paiement."""
    id: UUID
    numero: str
    journal_id: UUID | None
    batch_type: str
    payment_date: date
    statut: str
    total: int | None
    created_at: datetime
    updated_at: datetime


class PaymentBatchUpdate(Schema):
    """Mise à jour d'un lot de paiement."""
    statut: Literal["brouillon", "valide", "paye"] | None = None


# ── Comptes bancaires ─────────────────────────────────────────────────────────────

class BankAccountCreate(Schema):
    """Création d'un compte bancaire."""
    nom: str = Field(max_length=200, description="Nom du compte")
    iban: str | None = Field(None, max_length=50, description="IBAN")
    journal_id: UUID = Field(description="Journal associé")
    devise: str = "XOF"


class BankAccountOut(Schema):
    """Compte bancaire."""
    id: UUID
    nom: str
    iban: str | None
    journal_id: UUID
    devise: str
    created_at: datetime
    updated_at: datetime


# ── Immobilisations ───────────────────────────────────────────────────────────────

class AssetCreate(Schema):
    """Création d'une immobilisation."""
    code: str = Field(max_length=20, description="Code de l'immobilisation")
    libelle: str = Field(max_length=200, description="Libellé")
    compte_immo_id: UUID = Field(description="Compte d'immobilisation")
    compte_amort_id: UUID = Field(description="Compte d'amortissement")
    date_acquisition: date = Field(description="Date d'acquisition")
    valeur: int = Field(gt=0, description="Valeur d'acquisition en FCFA")
    duree_mois: int = Field(gt=0, description="Durée d'amortissement en mois")
    methode: Literal["lineaire", "degressif"] = "lineaire"
    statut: Literal["en_service", "cede", "amorti"] = "en_service"


class AssetOut(Schema):
    """Immobilisation."""
    id: UUID
    code: str
    libelle: str
    compte_immo_id: UUID
    compte_amort_id: UUID
    date_acquisition: date
    valeur: int
    duree_mois: int
    methode: str
    statut: str
    created_at: datetime
    updated_at: datetime


class AssetUpdate(Schema):
    """Mise à jour d'une immobilisation."""
    statut: Literal["en_service", "cede", "amorti"] | None = None


# ── Budgets ────────────────────────────────────────────────────────────────────

class BudgetCreate(Schema):
    """Création d'un budget."""
    nom: str = Field(max_length=200, description="Nom du budget")
    fiscal_year_id: UUID = Field(description="Exercice fiscal")
    statut: Literal["brouillon", "valide"] = "brouillon"


class BudgetOut(Schema):
    """Budget."""
    id: UUID
    nom: str
    fiscal_year_id: UUID
    statut: str
    created_at: datetime
    updated_at: datetime


class BudgetUpdate(Schema):
    """Mise à jour d'un budget."""
    statut: Literal["brouillon", "valide"] | None = None


# ── Taux de change ───────────────────────────────────────────────────────────────

class ExchangeRateCreate(Schema):
    """Création d'un taux de change."""
    devise: str = Field(max_length=3, description="Devise")
    rate_date: date = Field(description="Date du taux")
    taux: float = Field(gt=0, description="Taux de change")
    source: str | None = Field(None, max_length=50, description="Source du taux")


class ExchangeRateOut(Schema):
    """Taux de change."""
    id: UUID
    devise: str
    rate_date: date
    taux: float
    source: str | None
    created_at: datetime
    updated_at: datetime
