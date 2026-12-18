"""Module 8 · Encaissement et preuve de paiement — tables de la base PAYS."""
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import (BigInteger, Boolean, CheckConstraint, Column, DateTime, ForeignKey, Identity, Integer, String,
                        Table, Text, UniqueConstraint, func, Enum as SQLEnum)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import CountryBase, Timestamps, UUIDPk

PAYMENT_MODES = ("cash", "mobile_money", "qr")
PAYMENT_STATUSES = ("declared", "validated", "rejected")
PROOF_TYPES = ("fingerprint", "signature")


class Payment(UUIDPk, Timestamps, CountryBase):
    """Versement du client entre les mains du commercial (ENC-01 à ENC-08)."""
    __tablename__ = "payment"
    __table_args__ = (
        CheckConstraint(f"mode IN {PAYMENT_MODES}", name="payment_mode"),
        CheckConstraint(f"status IN {PAYMENT_STATUSES}", name="payment_status"),
    )

    client_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id"), nullable=False)
    sale_id: Mapped[UUID] = mapped_column(nullable=False, doc="Référence vers VTE")
    installment_id: Mapped[UUID] = mapped_column(nullable=False, doc="Échéance imputée")
    amount: Mapped[int] = mapped_column(BigInteger, nullable=False, doc="Montant en FCFA (entier)")
    mode: Mapped[str] = mapped_column(String(20), nullable=False)
    status: Mapped[str] = mapped_column(String(12), default="declared", nullable=False)
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    commercial_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id"), nullable=False)
    device_id: Mapped[UUID | None] = mapped_column(nullable=True)
    gps_latitude: Mapped[str | None] = mapped_column(String(20), nullable=True)
    gps_longitude: Mapped[str | None] = mapped_column(String(20), nullable=True)
    receipt_number: Mapped[str | None] = mapped_column(String(50), unique=True, nullable=True, doc="Numéro de reçu physique unique par pays")
    country_code: Mapped[str] = mapped_column(String(2), nullable=False)

    proofs: Mapped[list["PaymentProof"]] = relationship(back_populates="payment", cascade="all, delete-orphan")
    mobile_money_txns: Mapped[list["MobileMoneyTransaction"]] = relationship(back_populates="payment", cascade="all, delete-orphan")
    receipts: Mapped[list["Receipt"]] = relationship(back_populates="payment", cascade="all, delete-orphan")


class PaymentProof(UUIDPk, Timestamps, CountryBase):
    """Preuve de paiement (empreinte ou signature) - ENC-02."""
    __tablename__ = "payment_proof"
    __table_args__ = (
        CheckConstraint(f"proof_type IN {PROOF_TYPES}", name="proof_type"),
    )

    payment_id: Mapped[UUID] = mapped_column(ForeignKey("payment.id", ondelete="CASCADE"), nullable=False)
    proof_type: Mapped[str] = mapped_column(String(20), nullable=False)
    encrypted_file: Mapped[str | None] = mapped_column(Text, nullable=True, doc="Fichier chiffré")
    hash: Mapped[str] = mapped_column(String(64), nullable=False, doc="Hash de la preuve")

    payment: Mapped["Payment"] = relationship(back_populates="proofs")


class MobileMoneyTransaction(UUIDPk, Timestamps, CountryBase):
    """Transaction Mobile Money - ENC-06."""
    __tablename__ = "mobile_money_txn"

    payment_id: Mapped[UUID] = mapped_column(ForeignKey("payment.id", ondelete="CASCADE"), nullable=False)
    operator: Mapped[str] = mapped_column(String(30), nullable=False, doc="T-Money, Flooz, Orange Money, Moov Money")
    reference: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, doc="Référence de transaction unique")
    amount: Mapped[int] = mapped_column(BigInteger, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)
    raw_payload: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True, doc="Payload brut de l'opérateur")

    payment: Mapped["Payment"] = relationship(back_populates="mobile_money_txns")
    reconciliation_logs: Mapped[list["ReconciliationLog"]] = relationship(back_populates="mobile_money_txn", cascade="all, delete-orphan")


class ReconciliationLog(UUIDPk, CountryBase):
    """Journal de rapprochement Mobile Money."""
    __tablename__ = "reconciliation_log"

    mobile_money_txn_id: Mapped[UUID] = mapped_column(ForeignKey("mobile_money_txn.id", ondelete="CASCADE"), nullable=False)
    payment_id: Mapped[UUID | None] = mapped_column(ForeignKey("payment.id", ondelete="SET NULL"), nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, doc="matched, unmatched, error")
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    mobile_money_txn: Mapped["MobileMoneyTransaction"] = relationship(back_populates="reconciliation_logs")


class Receipt(UUIDPk, Timestamps, CountryBase):
    """Reçu physique et électronique - ENC-05."""
    __tablename__ = "receipt"

    payment_id: Mapped[UUID] = mapped_column(ForeignKey("payment.id", ondelete="CASCADE"), nullable=False)
    receipt_number: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    qr_code: Mapped[str | None] = mapped_column(String(200), nullable=True)
    is_physical: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    sent_via: Mapped[str | None] = mapped_column(String(20), nullable=True, doc="SMS, WhatsApp, email, print")
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    payment: Mapped["Payment"] = relationship(back_populates="receipts")


class CommercialQR(UUIDPk, Timestamps, CountryBase):
    """QR de paiement du commercial - ENC-07."""
    __tablename__ = "commercial_qr"

    commercial_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id"), nullable=False)
    qr_code: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
