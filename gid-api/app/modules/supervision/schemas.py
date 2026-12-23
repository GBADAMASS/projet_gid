"""Schémas Pydantic (JSON camelCase) du module Supervision (SUP)."""
from datetime import date, datetime
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

from pydantic import Field

from app.core.money import Amount
from app.core.schemas import Schema

AlertKind = Literal["inactivite", "hors_zone", "ecart_caisse", "synchro_attente", "autre"]
AlertSeverity = Literal["info", "moyenne", "haute"]
AlertStatus = Literal["ouverte", "vue", "traitee"]


class CharterSignIn(Schema):
    version: str = Field(min_length=1, max_length=30)
    signature: str = Field(min_length=1)


class WorkDayStartIn(Schema):
    day: date | None = None
    gps: dict[str, Any] | None = None


class WorkDayOut(Schema):
    id: UUID
    commercial_id: UUID
    day: date
    started_at: datetime | None
    ended_at: datetime | None
    gps_start: dict[str, Any] | None
    gps_end: dict[str, Any] | None
    status: str


class PingIn(Schema):
    lat: float
    lng: float
    accuracy_m: Decimal | None = None
    recorded_at: datetime
    battery: int | None = Field(default=None, ge=0, le=100)


class PingBatchIn(Schema):
    work_day_id: UUID | None = None
    points: list[PingIn] = Field(min_length=1, max_length=500)


class VisitPlanIn(Schema):
    commercial_id: UUID
    day: date
    client_id: UUID
    position: int | None = None
    planned_reason: str | None = None


class VisitPlanOut(Schema):
    id: UUID
    commercial_id: UUID
    day: date
    client_id: UUID
    position: int | None
    planned_reason: str | None


class VisitRecordIn(Schema):
    plan_id: UUID | None = None
    client_id: UUID
    work_day_id: UUID | None = None
    done: bool
    missed_reason: str | None = None
    gps: dict[str, Any] | None = None


class VisitOut(Schema):
    id: UUID
    plan_id: UUID | None
    client_id: UUID
    work_day_id: UUID | None
    done: bool
    missed_reason: str | None
    arrived_at: datetime | None
    departed_at: datetime | None


class DayCloseDeclareIn(Schema):
    cash_declared: Amount
    cash_handed: Amount
    stock_in_hand: dict[str, Any] | None = None
    commercial_signature: str | None = None


class DayCloseValidateIn(Schema):
    supervisor_signature: str = Field(min_length=1)
    variances: dict[str, Any] | None = None
    reason: str | None = None


class DayCloseOut(Schema):
    id: UUID
    work_day_id: UUID
    commercial_id: UUID
    cash_declared: int | None
    cash_handed: int | None
    variances: dict[str, Any] | None
    status: str
    supervisor_id: UUID | None
    closed_at: datetime | None


class AlertIn(Schema):
    kind: AlertKind
    commercial_id: UUID | None = None
    severity: AlertSeverity = "moyenne"
    details: dict[str, Any] | None = None


class AlertHandleIn(Schema):
    status: AlertStatus
    reason: str | None = None


class AlertOut(Schema):
    id: UUID
    kind: str
    commercial_id: UUID | None
    severity: str
    status: str
    details: dict[str, Any] | None
    handled_by: UUID | None
    created_at: datetime


class ObjectiveIn(Schema):
    commercial_id: UUID
    period_start: date
    period_end: date
    indicator: str = Field(min_length=1, max_length=60)
    target: Decimal = Field(gt=0)


class ObjectiveOut(Schema):
    id: UUID
    commercial_id: UUID
    period_start: date
    period_end: date
    indicator: str
    target: Decimal
