"""Schémas Pydantic (JSON camelCase) du module Espace client (ESP)."""
from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import Field

from app.core.money import Amount
from app.core.schemas import Schema

Channel = Literal["sms", "whatsapp", "email"]


class RegisterOtpIn(Schema):
    phone: str = Field(min_length=8, max_length=24)
    country: str = Field(min_length=2, max_length=2)
    channel: Literal["sms", "whatsapp"] = "sms"


class RegisterVerifyIn(Schema):
    phone: str = Field(min_length=8, max_length=24)
    code: str = Field(min_length=6, max_length=6)


class RegisterCompleteIn(Schema):
    verification_token: str = Field(min_length=10)
    password: str = Field(min_length=8, max_length=120)
    full_name: str = Field(min_length=2, max_length=160)
    client_id: UUID | None = None


class LinkDossierIn(Schema):
    client_id: UUID


class PreferenceIn(Schema):
    preferred_channel: Channel | None = None
    sms: bool = True
    whatsapp: bool = True
    email: bool = False


class PreferenceOut(Schema):
    id: UUID
    client_id: UUID
    preferred_channel: str | None
    sms: bool
    whatsapp: bool
    email: bool


class InterestIn(Schema):
    article_id: UUID
    message: str | None = Field(default=None, max_length=1000)


class InterestOut(Schema):
    id: UUID
    client_id: UUID
    article_id: UUID
    message: str | None
    status: str
    commercial_id: UUID | None
    created_at: datetime


class SimulatePortalIn(Schema):
    article_id: UUID
    down_payment: Amount | None = None


class MonthlyStatementOut(Schema):
    id: UUID
    client_id: UUID
    month: date
    file_path: str
    generated_at: datetime
