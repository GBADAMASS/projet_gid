"""Module 9 · Relances et recouvrement — tables de la base PAYS."""
from datetime import date
from typing import Any
from uuid import UUID

from sqlalchemy import (BigInteger, Boolean, CheckConstraint, Column, Date, DateTime, ForeignKey, Integer, String,
                        Table, Text, UniqueConstraint, func, Enum as SQLEnum)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import CountryBase, Timestamps, UUIDPk

REMINDER_CHANNELS = ("sms", "whatsapp", "email")
REMINDER_STATUSES = ("envoye", "en_echec", "en_attente")
OVERDUE_STATUSES = ("ouvert", "promesse", "reechelonne", "solde", "contentieux")
PROMISE_STATUSES = ("en_attente", "tenue", "non_tenue")
CLAIM_STATUSES = ("ouverte", "en_cours", "repondue", "close")
CLAIM_EVENT_TYPES = ("commentaire", "action", "decision")


class ReminderRule(UUIDPk, Timestamps, CountryBase):
    """Règle de relance automatique."""
    __tablename__ = "reminder_rule"
    __table_args__ = (
        CheckConstraint(f"canal IN {REMINDER_CHANNELS}", name="reminder_canal"),
    )

    nom: Mapped[str] = mapped_column(String(200), nullable=False)
    decalage_jours: Mapped[int] = mapped_column(Integer, nullable=False, doc="Nombre de jours après l'échéance")
    canal: Mapped[str] = mapped_column(String(20), nullable=False)
    template_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Référence vers le template de notification")
    actif: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    logs: Mapped[list["ReminderLog"]] = relationship(back_populates="rule", cascade="all, delete-orphan")


class ReminderLog(UUIDPk, CountryBase):
    """Journal des relances envoyées."""
    __tablename__ = "reminder_log"
    __table_args__ = (
        UniqueConstraint("installment_id", "rule_id", name="reminder_log_unique"),
    )

    installment_id: Mapped[int] = mapped_column(ForeignKey("installment.id", ondelete="CASCADE"), nullable=False,
                                                index=True, doc="Échéance VTE concernée")
    rule_id: Mapped[UUID] = mapped_column(ForeignKey("reminder_rule.id", ondelete="CASCADE"), nullable=False)
    envoye_le: Mapped[date] = mapped_column(Date, nullable=False, default=func.now())
    canal: Mapped[str | None] = mapped_column(String(20), nullable=True)
    statut: Mapped[str | None] = mapped_column(String(20), nullable=True)

    rule: Mapped["ReminderRule"] = relationship(back_populates="logs")


class OverdueCase(UUIDPk, Timestamps, CountryBase):
    """Cas de retard de paiement."""
    __tablename__ = "overdue_case"
    __table_args__ = (
        CheckConstraint(f"statut IN {OVERDUE_STATUSES}", name="overdue_status"),
        UniqueConstraint("installment_id", name="overdue_case_unique"),
    )

    installment_id: Mapped[int] = mapped_column(ForeignKey("installment.id", ondelete="CASCADE"), nullable=False,
                                                unique=True, index=True, doc="Échéance VTE en retard")
    sale_id: Mapped[int] = mapped_column(ForeignKey("installment_contract.id", ondelete="CASCADE"), nullable=False,
                                         index=True, doc="Contrat VTE concerné")
    client_id: Mapped[UUID] = mapped_column(nullable=False, doc="Client concerné")
    jours_retard: Mapped[int] = mapped_column(Integer, nullable=False, doc="Nombre de jours de retard")
    statut: Mapped[str] = mapped_column(String(20), default="ouvert", nullable=False)
    agent_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Agent en charge du recouvrement")
    ouvert_le: Mapped[date] = mapped_column(Date, nullable=False, default=func.now())

    promises: Mapped[list["PaymentPromise"]] = relationship(back_populates="case", cascade="all, delete-orphan")


class PaymentPromise(UUIDPk, Timestamps, CountryBase):
    """Promesse de paiement du client."""
    __tablename__ = "payment_promise"
    __table_args__ = (
        CheckConstraint(f"statut IN {PROMISE_STATUSES}", name="promise_status"),
    )

    case_id: Mapped[UUID] = mapped_column(ForeignKey("overdue_case.id", ondelete="CASCADE"), nullable=False)
    date_promise: Mapped[date] = mapped_column(Date, nullable=False, doc="Date promise de paiement")
    montant: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Montant promis en FCFA")
    statut: Mapped[str] = mapped_column(String(20), default="en_attente", nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True, doc="Note explicative")

    case: Mapped["OverdueCase"] = relationship(back_populates="promises")


class Penalty(UUIDPk, Timestamps, CountryBase):
    """Pénalité de retard."""
    __tablename__ = "penalty"
    __table_args__ = (
        UniqueConstraint("installment_id", "periode", name="penalty_unique"),
    )

    installment_id: Mapped[int] = mapped_column(ForeignKey("installment.id", ondelete="CASCADE"), nullable=False,
                                                index=True, doc="Échéance VTE concernée")
    periode: Mapped[date] = mapped_column(Date, nullable=False, doc="Période de la pénalité")
    regle: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True, doc="Règle de calcul appliquée")
    montant: Mapped[int] = mapped_column(BigInteger, nullable=False, doc="Montant de la pénalité en FCFA")
    appliquee_le: Mapped[date | None] = mapped_column(Date, nullable=True, doc="Date d'application")


class Claim(UUIDPk, Timestamps, CountryBase):
    """Réclamation client."""
    __tablename__ = "claim"
    __table_args__ = (
        CheckConstraint(f"statut IN {CLAIM_STATUSES}", name="claim_status"),
    )

    client_id: Mapped[UUID] = mapped_column(nullable=False, doc="Client qui réclame")
    sale_id: Mapped[int | None] = mapped_column(ForeignKey("installment_contract.id", ondelete="SET NULL"),
                                                nullable=True, index=True, doc="Contrat VTE concerné")
    objet: Mapped[str] = mapped_column(String(500), nullable=False, doc="Objet de la réclamation")
    statut: Mapped[str] = mapped_column(String(20), default="ouverte", nullable=False)
    canal: Mapped[str | None] = mapped_column(String(50), nullable=True, doc="Canal de la réclamation")
    ouverte_le: Mapped[date] = mapped_column(Date, nullable=False, default=func.now())
    delai_reponse: Mapped[date | None] = mapped_column(Date, nullable=True, doc="Date limite de réponse")
    responsable_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Responsable du traitement")

    events: Mapped[list["ClaimEvent"]] = relationship(back_populates="claim", cascade="all, delete-orphan")


class ClaimEvent(UUIDPk, CountryBase):
    """Événement sur une réclamation."""
    __tablename__ = "claim_event"
    __table_args__ = (
        CheckConstraint(f"type IN {CLAIM_EVENT_TYPES}", name="claim_event_type"),
    )

    claim_id: Mapped[UUID] = mapped_column(ForeignKey("claim.id", ondelete="CASCADE"), nullable=False)
    auteur_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Auteur de l'événement")
    type: Mapped[str] = mapped_column(String(20), nullable=False, doc="Type d'événement")
    texte: Mapped[str | None] = mapped_column(Text, nullable=True, doc="Contenu de l'événement")

    claim: Mapped["Claim"] = relationship(back_populates="events")
