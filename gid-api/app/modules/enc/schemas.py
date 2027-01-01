"""Schemas Pydantic pour le module ENC."""
from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class PaymentCreate(BaseModel):
    """Création d'un versement."""
    client_id: UUID
    # Identifiants du module VTE (entiers) : contrat de vente et échéance imputée
    sale_id: int | None = Field(None, description="Contrat de vente VTE")
    installment_id: int | None = Field(None, description="Échéance VTE imputée à l'approbation finale")
    amount: int = Field(gt=0, description="Montant en FCFA")
    mode: str = Field(description="cash, mobile_money, qr")
    device_id: UUID | None = None
    gps_latitude: str | None = None
    gps_longitude: str | None = None
    country_code: str = Field(min_length=2, max_length=2)


class PaymentOut(BaseModel):
    """Versement en lecture."""
    id: UUID
    client_id: UUID
    sale_id: str | None
    installment_id: str | None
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

    class Config:
        from_attributes = True


class PaymentValidate(BaseModel):
    """Validation ou rejet d'un versement."""
    reason: str | None = Field(None, description="Motif du rejet (obligatoire si rejet)")


class PaymentProofCreate(BaseModel):
    """Création d'une preuve de paiement."""
    payment_id: UUID
    proof_type: str = Field(description="fingerprint, signature")
    encrypted_file: str
    hash: str


class PaymentProofOut(BaseModel):
    """Preuve de paiement en lecture."""
    id: UUID
    payment_id: UUID
    proof_type: str
    hash: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class MobileMoneyInitiate(BaseModel):
    """Initiation d'un paiement Mobile Money."""
    payment_id: UUID
    operator: str = Field(description="T-Money, Flooz, Orange Money, Moov Money")
    phone: str = Field(description="Numéro de téléphone du client")
    amount: int = Field(gt=0, description="Montant en FCFA")


class MobileMoneyOut(BaseModel):
    """Transaction Mobile Money en lecture."""
    id: UUID
    payment_id: UUID
    operator: str
    reference: str
    amount: int
    status: str
    raw_payload: dict[str, Any] | None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ReceiptCreate(BaseModel):
    """Création d'un reçu."""
    payment_id: UUID
    is_physical: bool = False
    sent_via: str | None = Field(None, description="SMS, WhatsApp, email, print")


class ReceiptOut(BaseModel):
    """Reçu en lecture."""
    id: UUID
    payment_id: UUID
    receipt_number: str
    qr_code: str
    is_physical: bool
    sent_via: str | None
    sent_at: datetime | None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class CommercialQRCreate(BaseModel):
    """Génération d'un QR de paiement commercial."""
    commercial_id: UUID
    expires_hours: int | None = Field(None, gt=0, description="Durée de validité en heures")


class CommercialQROut(BaseModel):
    """QR de paiement commercial en lecture."""
    id: UUID
    commercial_id: UUID
    qr_code: str
    is_active: bool
    expires_at: datetime | None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
