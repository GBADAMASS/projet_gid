"""Modèles du module VTE (Vente/Contrat/Échelonnement)."""
from datetime import date, datetime
from uuid import UUID

from sqlalchemy import BigInteger, Boolean, CheckConstraint, Date, DateTime, ForeignKey, Integer, String, Text, Enum as SQLEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import JSONB, UUID as UUIDFk

from app.db.base import CountryBase, Timestamps, UUIDPk


class PaymentPlanConfig(CountryBase, Timestamps):
    """Configuration d'échelonnement par pays (CFG-04)."""
    __tablename__ = "payment_plan_config"
    __table_args__ = (
        CheckConstraint("installment_count > 0", name="installment_count_positive"),
        CheckConstraint("fee_percent >= 0", name="fee_percent_positive"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    installment_count: Mapped[int] = mapped_column(Integer, doc="Nombre d'échéances")
    fee_percent: Mapped[int] = mapped_column(Integer, doc="Frais en points de base")
    frequency: Mapped[str] = mapped_column(String(20), doc="hebdomadaire, bimensuelle, mensuelle")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    country_code: Mapped[str] = mapped_column(String(2), index=True)
    contracts_count: Mapped[int] = mapped_column(Integer, default=0, doc="Nombre de contrats utilisant ce plan")


class InstallmentContract(CountryBase, Timestamps):
    """Contrat d'échelonnement."""
    __tablename__ = "installment_contract"
    __table_args__ = (
        CheckConstraint("principal_amount >= 0", name="principal_positive"),
        CheckConstraint("fee_amount >= 0", name="fee_positive"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    payment_plan_id: Mapped[int] = mapped_column(ForeignKey("payment_plan_config.id"), index=True)
    plan_name: Mapped[str | None] = mapped_column(String(120))
    client_id: Mapped[UUID] = mapped_column(UUIDFk, index=True, doc="Référence au client du module CLI")
    client_name: Mapped[str | None] = mapped_column(String(160))
    dossier: Mapped[str | None] = mapped_column(String(80), doc="Numéro de dossier du client")
    country_code: Mapped[str] = mapped_column(String(2), index=True)
    purchase_id: Mapped[int] = mapped_column(Integer, doc="Référence à la vente")
    product_name: Mapped[str | None] = mapped_column(String(200))
    principal_amount: Mapped[int] = mapped_column(BigInteger, doc="Montant principal (FCFA)")
    fee_amount: Mapped[int] = mapped_column(BigInteger, doc="Montant des frais (FCFA)")
    fee_percent: Mapped[int] = mapped_column(Integer, doc="Pourcentage des frais")
    total_amount: Mapped[int] = mapped_column(BigInteger, doc="Montant total (principal + frais)")
    paid_amount: Mapped[int] = mapped_column(BigInteger, default=0, doc="Montant payé")
    balance: Mapped[int] = mapped_column(BigInteger, doc="Solde restant")
    installment_count: Mapped[int] = mapped_column(Integer, doc="Nombre d'échéances")
    frequency: Mapped[str] = mapped_column(String(20), doc="hebdomadaire, bimensuelle, mensuelle")
    status: Mapped[str] = mapped_column(String(20), doc="actif, solde, archive")
    rescheduled_from_id: Mapped[int | None] = mapped_column(ForeignKey("installment_contract.id"))
    superseded_by_id: Mapped[int | None] = mapped_column(ForeignKey("installment_contract.id"))
    reschedule_reason: Mapped[str | None] = mapped_column(Text)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Installment(CountryBase, Timestamps):
    """Échéance de paiement."""
    __tablename__ = "installment"
    __table_args__ = (
        CheckConstraint("amount >= 0", name="amount_positive"),
        CheckConstraint("balance >= 0", name="balance_positive"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    contract_id: Mapped[int] = mapped_column(ForeignKey("installment_contract.id"), index=True)
    number: Mapped[int] = mapped_column(Integer, doc="Numéro de l'échéance (1, 2, 3...)")
    due_date: Mapped[date] = mapped_column(Date, index=True)
    amount: Mapped[int] = mapped_column(BigInteger, doc="Montant dû (FCFA)")
    paid_amount: Mapped[int] = mapped_column(BigInteger, default=0, doc="Montant payé")
    balance: Mapped[int] = mapped_column(BigInteger, doc="Solde restant")
    status: Mapped[str] = mapped_column(String(20), doc="a_venir, en_retard, partiellement_paye, paye")
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class InstallmentPayment(CountryBase, Timestamps):
    """Paiement d'échéance."""
    __tablename__ = "installment_payment"
    __table_args__ = (
        CheckConstraint("amount > 0", name="amount_positive"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    contract_id: Mapped[int] = mapped_column(ForeignKey("installment_contract.id"), index=True)
    installment_id: Mapped[int] = mapped_column(ForeignKey("installment.id"), index=True)
    amount: Mapped[int] = mapped_column(BigInteger, doc="Montant payé (FCFA)")
    paid_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_by_id: Mapped[UUID] = mapped_column(UUIDFk, doc="Référence à l'utilisateur")
    created_by_name: Mapped[str | None] = mapped_column(String(160))


class CollectionCase(CountryBase, Timestamps):
    """Cas de recouvrement."""
    __tablename__ = "collection_case"
    __table_args__ = (
        CheckConstraint("balance >= 0", name="balance_positive"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    installment_contract_id: Mapped[int] = mapped_column(ForeignKey("installment_contract.id"), index=True)
    client_id: Mapped[UUID] = mapped_column(UUIDFk, index=True, doc="Référence au client du module CLI")
    client_name: Mapped[str | None] = mapped_column(String(160))
    dossier: Mapped[str | None] = mapped_column(String(80))
    country_code: Mapped[str] = mapped_column(String(2), index=True)
    agent_name: Mapped[str | None] = mapped_column(String(160))
    agency_name: Mapped[str | None] = mapped_column(String(160))
    status: Mapped[str] = mapped_column(String(20), doc="a_traiter, promesse, en_cours, contentieux, solde")
    balance: Mapped[int] = mapped_column(BigInteger, doc="Solde restant")
    total_amount: Mapped[int] = mapped_column(BigInteger, doc="Montant total du contrat")
    promise_date: Mapped[date | None] = mapped_column(Date)
    promise_amount: Mapped[int | None] = mapped_column(BigInteger)
    last_contact_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    notes: Mapped[str | None] = mapped_column(Text)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ClientScore(CountryBase, Timestamps):
    """Score de régularité du client."""
    __tablename__ = "client_score"
    __table_args__ = (
        CheckConstraint("score >= 0 AND score <= 100", name="score_range"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    client_id: Mapped[UUID] = mapped_column(UUIDFk, unique=True, index=True, doc="Référence au client du module CLI")
    country_code: Mapped[str] = mapped_column(String(2), index=True)
    score: Mapped[int] = mapped_column(Integer, doc="Score de 0 à 100")
    on_time_installments: Mapped[int] = mapped_column(Integer, default=0)
    late_installments: Mapped[int] = mapped_column(Integer, default=0)
    missed_installments: Mapped[int] = mapped_column(Integer, default=0)
    computed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Commission(CountryBase, Timestamps):
    """Commission d'agent."""
    __tablename__ = "commission"
    __table_args__ = (
        CheckConstraint("commission_amount >= 0", name="commission_positive"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    agent_id: Mapped[UUID] = mapped_column(UUIDFk, index=True, doc="Référence à l'utilisateur du module security")
    agent_name: Mapped[str | None] = mapped_column(String(160))
    country_code: Mapped[str] = mapped_column(String(2), index=True)
    period_start: Mapped[date] = mapped_column(Date)
    period_end: Mapped[date] = mapped_column(Date)
    conversion_amount: Mapped[int] = mapped_column(BigInteger, doc="Montant des conversions")
    collection_amount: Mapped[int] = mapped_column(BigInteger, doc="Montant collecté")
    conversion_count: Mapped[int] = mapped_column(Integer, doc="Nombre de conversions")
    per_conversion: Mapped[int] = mapped_column(BigInteger, doc="Commission par conversion")
    eligible_sales: Mapped[int] = mapped_column(BigInteger, doc="Ventes éligibles aux commissions")
    commission_rate: Mapped[int] = mapped_column(Integer, doc="Taux de commission")
    rate_on_collected: Mapped[int] = mapped_column(Integer, doc="Taux sur le montant collecté")
    conversion_commission: Mapped[int] = mapped_column(BigInteger, doc="Commission sur conversions")
    collection_commission: Mapped[int] = mapped_column(BigInteger, doc="Commission sur encaissements")
    commission_amount: Mapped[int] = mapped_column(BigInteger, doc="Montant total de la commission")
    status: Mapped[str] = mapped_column(String(20), doc="brouillon, valide, paye")
    validated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
