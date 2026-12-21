"""Module 8 · Encaissement et preuve de paiement — schemas Pydantic v2."""
from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import Field, field_validator

from app.core.schemas import Schema


# ── Paiements ──────────────────────────────────────────────────────────────────────────

class PaymentCreate(Schema):
    """Création d'un versement (ENC-02, ENC-06)."""
    client_id: UUID = Field(description="Client concerné")
    sale_id: UUID = Field(description="Référence vers la vente")
    installment_id: UUID = Field(description="Échéance imputée")
    amount: int = Field(gt=0, description="Montant en FCFA (entier)")
    mode: Literal["cash", "mobile_money", "qr"] = Field(description="Mode de paiement")
    commercial_id: UUID = Field(description="Commercial qui reçoit")
    device_id: UUID | None = Field(None, description="Appareil du commercial")
    gps_latitude: str | None = Field(None, max_length=20, description="Latitude GPS")
    gps_longitude: str | None = Field(None, max_length=20, description="Longitude GPS")
    receipt_number: str | None = Field(None, max_length=50, description="Numéro de reçu physique")


class PaymentOut(Schema):
    """Versement."""
    id: UUID
    client_id: UUID
    sale_id: UUID
    installment_id: UUID
    amount: int
    mode: str
    status: str
    rejection_reason: str | None
    commercial_id: UUID
    device_id: UUID | None
    gps_latitude: str | None
    gps_longitude: str | None
    receipt_number: str | None
    country_code: str
    created_at: datetime
    updated_at: datetime


class PaymentValidate(Schema):
    """Validation d'un versement (ENC-08)."""
    reason: str = Field(min_length=3, description="Motif de la validation")


class PaymentReject(Schema):
    """Rejet d'un versement (ENC-08)."""
    reason: str = Field(min_length=3, description="Motif du rejet")


# ── Preuves de paiement ─────────────────────────────────────────────────────────────────

class PaymentProofCreate(Schema):
    """Création d'une preuve de paiement (empreinte ou signature)."""
    payment_id: UUID
    proof_type: Literal["fingerprint", "signature"]
    encrypted_file: str | None = Field(None, description="Fichier chiffré")
    hash: str = Field(min_length=32, description="Hash de la preuve")


class PaymentProofOut(Schema):
    """Preuve de paiement."""
    id: UUID
    payment_id: UUID
    proof_type: str
    encrypted_file: str | None
    hash: str
    created_at: datetime


# ── Mobile Money ─────────────────────────────────────────────────────────────────────

class MobileMoneyTransactionCreate(Schema):
    """Création d'une transaction Mobile Money (ENC-06)."""
    payment_id: UUID | None = Field(None, description="Référence vers le paiement (None si webhook reçu avant création)")
    operator: str = Field(max_length=30, description="T-Money, Flooz, Orange Money, Moov Money")
    reference: str = Field(max_length=100, description="Référence de transaction unique")
    amount: int = Field(gt=0, description="Montant en FCFA")
    raw_payload: dict[str, Any] | None = Field(None, description="Payload brut de l'opérateur")


class MobileMoneyTransactionOut(Schema):
    """Transaction Mobile Money."""
    id: UUID
    payment_id: UUID
    operator: str
    reference: str
    amount: int
    status: str
    raw_payload: dict[str, Any] | None
    created_at: datetime
    updated_at: datetime


class MobileMoneyWebhookPayload(Schema):
    """Payload du webhook Mobile Money (signé par l'opérateur)."""
    transaction_id: str = Field(description="ID de transaction de l'opérateur")
    reference: str = Field(description="Référence de transaction unique")
    status: Literal["success", "failed"] = Field(description="Statut de la transaction")
    amount: int = Field(description="Montant en FCFA")
    operator: str = Field(description="Opérateur : T-Money, Flooz, Orange Money, Moov Money")
    phone: str = Field(description="Numéro de téléphone du client")
    timestamp: datetime = Field(description="Horodatage de la transaction")
    signature: str = Field(description="Signature HMAC pour vérification")


class MobileMoneyWebhookResponse(Schema):
    """Réponse du webhook Mobile Money."""
    status: Literal["received", "already_processed"]
    message: str


# ── Reçus ───────────────────────────────────────────────────────────────────────────

class ReceiptCreate(Schema):
    """Création d'un reçu (ENC-05)."""
    payment_id: UUID
    receipt_number: str = Field(max_length=50, description="Numéro de reçu")
    qr_code: str | None = Field(None, max_length=200, description="QR code")
    is_physical: bool = True
    sent_via: Literal["SMS", "WhatsApp", "email", "print"] | None = Field(None, description="Canal d'envoi")


class ReceiptOut(Schema):
    """Reçu."""
    id: UUID
    payment_id: UUID
    receipt_number: str
    qr_code: str | None
    is_physical: bool
    sent_via: str | None
    sent_at: datetime | None
    created_at: datetime


# ── QR commercial ─────────────────────────────────────────────────────────────────────

class CommercialQRCreate(Schema):
    """Génération d'un QR de paiement commercial (ENC-07)."""
    commercial_id: UUID
    expires_at: datetime | None = Field(None, description="Date d'expiration")


class CommercialQROut(Schema):
    """QR de paiement commercial."""
    id: UUID
    commercial_id: UUID
    qr_code: str
    is_active: bool
    expires_at: datetime | None
    created_at: datetime
    updated_at: datetime
