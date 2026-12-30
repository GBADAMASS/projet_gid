"""Module ENC · Encaissement et preuve de paiement — tables de la base PAYS."""
from typing import Any

from sqlalchemy import (BigInteger, Boolean, CheckConstraint, Column, DateTime, ForeignKey, String, Text,
                        UniqueConstraint)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import CountryBase, Timestamps, UUIDPk

PAYMENT_MODES = ("cash", "mobile_money", "qr")
PAYMENT_STATUSES = ("declared", "pending_validation", "validated", "rejected")
PROOF_TYPES = ("fingerprint", "signature")
MM_OPERATORS = ("T-Money", "Flooz", "Orange Money", "Moov Money")
MM_STATUSES = ("pending", "success", "failed")
RECONCILIATION_STATUSES = ("matched", "unmatched", "error")
RECEIPT_VIA = ("SMS", "WhatsApp", "email", "print")


class Payment(UUIDPk, Timestamps, CountryBase):
    """Versement du client (ENC-01 à ENC-08)."""
    __tablename__ = "payment"
    __table_args__ = (
        CheckConstraint(f"mode IN {PAYMENT_MODES}", name="payment_mode"),
        CheckConstraint(f"status IN {PAYMENT_STATUSES}", name="payment_status"),
    )

    client_id: Mapped[str] = mapped_column(ForeignKey("app_user.id"), index=True)
    sale_id: Mapped[str | None] = mapped_column(String(36), index=True, doc="Référence vers la vente (module VTE) - FK à ajouter après création du module VTE")
    installment_id: Mapped[str | None] = mapped_column(String(36), index=True, doc="Échéance imputée - FK à ajouter après création du module VTE")
    amount: Mapped[int] = mapped_column(BigInteger, doc="Montant en FCFA (entier)")
    mode: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(12), default="declared")
    rejection_reason: Mapped[str | None] = mapped_column(Text)
    commercial_id: Mapped[str] = mapped_column(ForeignKey("app_user.id"), index=True)
    device_id: Mapped[str | None] = mapped_column(ForeignKey("device.id"))
    gps_latitude: Mapped[str | None] = mapped_column(String(20))
    gps_longitude: Mapped[str | None] = mapped_column(String(20))
    receipt_number: Mapped[str | None] = mapped_column(String(50))
    country_code: Mapped[str] = mapped_column(String(2))

    proofs: Mapped[list["PaymentProof"]] = relationship(cascade="all, delete-orphan", lazy="selectin")
    mobile_money_txn: Mapped["MobileMoneyTxn | None"] = relationship(cascade="all, delete-orphan", lazy="selectin")
    receipt: Mapped["Receipt | None"] = relationship(cascade="all, delete-orphan", lazy="selectin")


class PaymentProof(UUIDPk, Timestamps, CountryBase):
    """Preuve de paiement : empreinte ou signature chiffrée."""
    __tablename__ = "payment_proof"
    __table_args__ = (CheckConstraint(f"proof_type IN {PROOF_TYPES}", name="proof_type"),)

    payment_id: Mapped[str] = mapped_column(ForeignKey("payment.id", ondelete="CASCADE"), index=True)
    proof_type: Mapped[str] = mapped_column(String(20))
    encrypted_file: Mapped[str] = mapped_column(Text, doc="Fichier chiffré")
    hash: Mapped[str] = mapped_column(String(64), doc="Hash pour vérification")


class MobileMoneyTxn(UUIDPk, Timestamps, CountryBase):
    """Transaction Mobile Money (T-Money, Flooz, Orange Money, Moov Money)."""
    __tablename__ = "mobile_money_txn"
    __table_args__ = (
        UniqueConstraint("reference", name="mobile_money_txn_reference_unique"),
        CheckConstraint(f"status IN {MM_STATUSES}", name="mobile_money_status"),
    )

    payment_id: Mapped[str] = mapped_column(ForeignKey("payment.id", ondelete="CASCADE"), index=True)
    operator: Mapped[str] = mapped_column(String(30))
    reference: Mapped[str] = mapped_column(String(100), unique=True)
    amount: Mapped[int] = mapped_column(BigInteger, doc="Montant en FCFA")
    status: Mapped[str] = mapped_column(String(20), default="pending")
    raw_payload: Mapped[dict[str, Any] | None] = mapped_column(JSONB, doc="Payload brut de l'opérateur")

    reconciliation_log: Mapped["ReconciliationLog | None"] = relationship(cascade="all, delete-orphan", lazy="selectin")


class ReconciliationLog(UUIDPk, CountryBase):
    """Journal de rapprochement Mobile Money."""
    __tablename__ = "reconciliation_log"
    __table_args__ = (CheckConstraint(f"status IN {RECONCILIATION_STATUSES}", name="reconciliation_status"),)

    mobile_money_txn_id: Mapped[str] = mapped_column(ForeignKey("mobile_money_txn.id", ondelete="CASCADE"), index=True)
    payment_id: Mapped[str | None] = mapped_column(ForeignKey("payment.id", ondelete="SET NULL"))
    status: Mapped[str] = mapped_column(String(20))
    error_message: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default="now()")


class Receipt(UUIDPk, Timestamps, CountryBase):
    """Reçu physique ou électronique avec QR code."""
    __tablename__ = "receipt"
    __table_args__ = (UniqueConstraint("receipt_number", name="receipt_number_unique"),)

    payment_id: Mapped[str] = mapped_column(ForeignKey("payment.id", ondelete="CASCADE"), index=True)
    receipt_number: Mapped[str] = mapped_column(String(50), unique=True)
    qr_code: Mapped[str] = mapped_column(String(200))
    is_physical: Mapped[bool] = mapped_column(Boolean, default=False)
    sent_via: Mapped[str | None] = mapped_column(String(20))
    sent_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))


class CommercialQR(UUIDPk, Timestamps, CountryBase):
    """QR de paiement pour les commerciaux."""
    __tablename__ = "commercial_qr"
    __table_args__ = (UniqueConstraint("qr_code", name="commercial_qr_unique"),)

    commercial_id: Mapped[str] = mapped_column(ForeignKey("app_user.id"), index=True)
    qr_code: Mapped[str] = mapped_column(String(200), unique=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    expires_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True))
