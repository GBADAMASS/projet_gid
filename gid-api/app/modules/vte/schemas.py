"""Schémas Pydantic pour le module VTE."""
from datetime import date, datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, Field, ConfigDict


class PaymentPlanConfigBase(BaseModel):
    name: str = Field(..., max_length=120)
    installment_count: int = Field(..., gt=0)
    fee_percent: int = Field(..., ge=0)
    frequency: str = Field(..., pattern="^(hebdomadaire|bimensuelle|mensuelle)$")
    is_active: bool = True


class PaymentPlanConfigCreate(PaymentPlanConfigBase):
    country_code: str = Field(..., pattern="^(TG|NE|ML)$")


class PaymentPlanConfig(PaymentPlanConfigBase):
    id: int
    contracts_count: int
    country_code: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class InstallmentContractBase(BaseModel):
    principal_amount: int = Field(..., ge=0)
    fee_percent: int = Field(..., ge=0)
    installment_count: int = Field(..., gt=0)
    frequency: str = Field(..., pattern="^(hebdomadaire|bimensuelle|mensuelle)$")


class InstallmentContractCreate(InstallmentContractBase):
    payment_plan_id: int
    client_id: UUID
    client_name: Optional[str] = None
    dossier: Optional[str] = None
    country_code: str = Field(..., pattern="^(TG|NE|ML)$")
    purchase_id: int
    product_name: Optional[str] = None


class InstallmentContract(InstallmentContractBase):
    id: int
    payment_plan_id: int
    plan_name: Optional[str]
    client_id: UUID
    client_name: Optional[str]
    dossier: Optional[str]
    country_code: str
    purchase_id: int
    product_name: Optional[str]
    fee_amount: int
    total_amount: int
    paid_amount: int
    balance: int
    status: str
    rescheduled_from_id: Optional[int]
    superseded_by_id: Optional[int]
    reschedule_reason: Optional[str]
    archived_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class InstallmentCreate(BaseModel):
    contract_id: int
    number: int = Field(..., gt=0)
    due_date: date
    amount: int = Field(..., gt=0)


class Installment(InstallmentCreate):
    id: int
    paid_amount: int = 0
    balance: int
    status: str
    paid_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class InstallmentPaymentCreate(BaseModel):
    contract_id: int
    installment_id: int
    amount: int = Field(..., gt=0)


class InstallmentPayment(InstallmentPaymentCreate):
    id: int
    paid_at: datetime
    created_by_id: UUID
    created_by_name: Optional[str]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CollectionCaseCreate(BaseModel):
    contract_id: int
    status: str = Field(..., pattern="^(a_traiter|promesse|en_cours|contentieux|solde)$")
    notes: Optional[str] = None


class CollectionCase(CollectionCaseCreate):
    id: int
    client_id: UUID
    client_name: Optional[str]
    dossier: Optional[str]
    country_code: str
    agent_name: Optional[str]
    agency_name: Optional[str]
    balance: int
    total_amount: int
    promise_date: Optional[date]
    promise_amount: Optional[int]
    last_contact_at: Optional[datetime]
    closed_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ClientScore(BaseModel):
    id: int
    client_id: UUID
    country_code: str
    score: int = Field(..., ge=0, le=100)
    on_time_installments: int = 0
    late_installments: int = 0
    missed_installments: int = 0
    computed_at: datetime
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class Commission(BaseModel):
    id: int
    agent_id: UUID
    agent_name: Optional[str]
    country_code: str
    period_start: date
    period_end: date
    conversion_amount: int
    collection_amount: int
    conversion_count: int
    per_conversion: int
    eligible_sales: int
    commission_rate: int
    rate_on_collected: int
    conversion_commission: int
    collection_commission: int
    commission_amount: int
    status: str
    validated_at: Optional[datetime]
    paid_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
