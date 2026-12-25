"""Schémas Pydantic pour le module CLI."""
from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.modules.cli.models import (
    CARD_STATUSES,
    CLIENT_STATUSES,
    CONSENT_TYPES,
    DUPLICATE_CRITERES,
    DUPLICATE_STATUSES,
    SCORE_COLORS,
)


class TerritoryBase(BaseModel):
    code: str
    name: str
    parent_id: UUID | None = None
    type: str | None = None
    agency_id: UUID | None = None


class Territory(TerritoryBase):
    id: UUID
    created_at: datetime
    updated_at: datetime


class ClientConsentCreate(BaseModel):
    type: str = Field(..., description="Type de consentement")
    text_version: str = Field(..., description="Version du texte de consentement")
    consented: bool = Field(..., description="Consentement donné")
    consented_at: datetime = Field(..., description="Horodatage du consentement")
    signature: str | None = Field(None, description="Signature (base64 ou chemin)")

    @field_validator("type")
    @classmethod
    def validate_type(cls, v: str) -> str:
        if v not in CONSENT_TYPES:
            raise ValueError(f"Type doit être dans {CONSENT_TYPES}")
        return v


class ClientConsent(ClientConsentCreate):
    id: UUID
    client_id: UUID
    created_at: datetime
    updated_at: datetime


class BiometricRecord(BaseModel):
    encrypted_model: bytes = Field(..., description="Modèle biométrique chiffré (base64)")
    algorithm: str | None = Field(None, description="Algorithme utilisé")
    consent: ClientConsentCreate


class ClientBiometric(BaseModel):
    id: UUID
    client_id: UUID
    algorithm: str | None
    version: int
    consent_id: UUID
    created_at: datetime
    updated_at: datetime
    consent: ClientConsent | None = None


class ClientNeed(BaseModel):
    category: str | None = None
    article_type_code: str | None = None
    estimated_budget: int | None = None
    situation: str | None = None
    comment: str | None = None


class ClientCreate(BaseModel):
    first_name: str = Field(..., min_length=1, max_length=120)
    last_name: str = Field(..., min_length=1, max_length=120)
    phone: str = Field(..., description="Numéro de téléphone (format local)")
    piece_type: str | None = None
    piece_number: str | None = None
    birth_date: date | None = None
    address: str | None = None
    territory_id: UUID | None = None
    gps: str | None = Field(None, description="Coordonnées GPS au format 'lat,lon'")
    photo: str | None = Field(None, description="Chemin de la photo via interface stockage")
    commercial_id: UUID
    agency_id: UUID
    created_offline: bool = False
    client_op_id: UUID | None = None
    needs: list[ClientNeed] = []


class ClientUpdate(BaseModel):
    first_name: str | None = None
    last_name: str | None = None
    phone: str | None = None
    piece_type: str | None = None
    piece_number: str | None = None
    birth_date: date | None = None
    address: str | None = None
    territory_id: UUID | None = None
    gps: str | None = None
    photo: str | None = None


class Client(ClientCreate):
    id: UUID
    code: str
    phone_normalized: str
    piece_number_normalized: str | None
    status: str
    duplicate_of_id: UUID | None
    validated_at: datetime | None
    created_at: datetime
    updated_at: datetime


class ClientList(BaseModel):
    items: list[Client]
    total: int
    page: int
    per_page: int
    total_pages: int


class DuplicateAlert(BaseModel):
    id: UUID | None = None
    client_id: UUID
    existing_client_id: UUID
    criteria: str
    score: float | None = None
    status: str = "ouverte"
    created_at: datetime | None = None
    updated_at: datetime | None = None


class DuplicateList(BaseModel):
    items: list[DuplicateAlert]


class ValidationDecision(BaseModel):
    client_id: UUID
    decision: str = Field(..., description="'valide' ou 'rejete'")
    reason: str | None = None


class BatchValidationResult(BaseModel):
    total: int
    success: int
    failures: int
    results: list[dict[str, Any]]


class SyncResult(BaseModel):
    total: int
    created: int
    ignored: int
    errors: int
    results: list[dict[str, Any]]


class LedgerEntry(BaseModel):
    id: UUID
    client_id: UUID
    sale_id: UUID | None
    installment_id: UUID | None
    payment_id: UUID | None
    type: str
    amount: int
    balance_after: int
    date: datetime
    created_at: datetime


class ClientLedger(BaseModel):
    client_id: UUID
    entries: list[LedgerEntry]
    total_balance: int


class ClientCard(BaseModel):
    id: UUID
    client_id: UUID
    code: str
    qr: str
    issued_at: date | None
    status: str
    created_at: datetime
    updated_at: datetime


class RegularityScore(BaseModel):
    id: UUID
    client_id: UUID
    color: str
    delays_30d: int
    calculated_at: datetime
    created_at: datetime
    updated_at: datetime


class ProductDetail(BaseModel):
    sale_id: UUID
    article: str
    total_price: int
    balance: int
    schedule: list[dict[str, Any]]
    payments: list[dict[str, Any]]
    proofs: list[str]
    documents: list[str]


class Error(BaseModel):
    code: str
    message: str
    details: dict[str, Any] | None = None


class DuplicateError(Error):
    criteria: str
    existing_client: Client
