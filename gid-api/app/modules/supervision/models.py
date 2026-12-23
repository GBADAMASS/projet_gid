"""Module SUP · Supervision, géosuivi et pilotage — 10 tables de la base PAYS."""
from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import (BigInteger, Boolean, CheckConstraint, Date, DateTime, ForeignKey, Integer, Numeric,
                        String, Text, UniqueConstraint, func)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import CountryBase, Timestamps, UUIDPk

WORK_DAY_STATUSES = ("ouverte", "cloturee")
DAY_CLOSE_STATUSES = ("en_cours", "cloturee", "constat")
ALERT_KINDS = ("inactivite", "hors_zone", "ecart_caisse", "synchro_attente", "autre")
ALERT_SEVERITIES = ("info", "moyenne", "haute")
ALERT_STATUSES = ("ouverte", "vue", "traitee")


class WorkDay(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "work_day"
    __table_args__ = (
        UniqueConstraint("commercial_id", "day", name="uq_work_day_commercial_day"),
        CheckConstraint(f"status IN {WORK_DAY_STATUSES}", name="status"),
    )

    commercial_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="RESTRICT"), index=True)
    day: Mapped[date] = mapped_column(Date, index=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    gps_start: Mapped[dict[str, Any] | None] = mapped_column(JSONB, doc="{lat, lng}")
    gps_end: Mapped[dict[str, Any] | None] = mapped_column(JSONB, doc="{lat, lng}")
    status: Mapped[str] = mapped_column(String(16), default="ouverte")


class LocationPing(UUIDPk, CountryBase):
    __tablename__ = "location_ping"

    work_day_id: Mapped[UUID] = mapped_column(ForeignKey("work_day.id", ondelete="CASCADE"), index=True)
    point: Mapped[dict[str, Any]] = mapped_column(JSONB, doc="{lat, lng}")
    accuracy_m: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    battery: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class VisitPlan(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "visit_plan"

    commercial_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="RESTRICT"), index=True)
    day: Mapped[date] = mapped_column(Date, index=True)
    client_id: Mapped[UUID] = mapped_column(index=True, doc="Référence client (module CLI)")
    position: Mapped[int | None] = mapped_column(Integer)
    planned_reason: Mapped[str | None] = mapped_column(Text)


class Visit(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "visit"

    plan_id: Mapped[UUID | None] = mapped_column(ForeignKey("visit_plan.id", ondelete="SET NULL"), index=True)
    client_id: Mapped[UUID] = mapped_column(index=True)
    work_day_id: Mapped[UUID | None] = mapped_column(ForeignKey("work_day.id", ondelete="SET NULL"), index=True)
    arrived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    departed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    done: Mapped[bool] = mapped_column(Boolean, default=False)
    missed_reason: Mapped[str | None] = mapped_column(Text)
    gps: Mapped[dict[str, Any] | None] = mapped_column(JSONB)


class GeoCharterSignature(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "geo_charter_signature"

    commercial_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="RESTRICT"), index=True)
    version: Mapped[str] = mapped_column(String(30))
    signed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    signature: Mapped[str | None] = mapped_column(Text)


class DayClose(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "day_close"
    __table_args__ = (CheckConstraint(f"status IN {DAY_CLOSE_STATUSES}", name="status"),)

    work_day_id: Mapped[UUID] = mapped_column(ForeignKey("work_day.id", ondelete="CASCADE"), unique=True)
    commercial_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="RESTRICT"), index=True)
    cash_declared: Mapped[int | None] = mapped_column(BigInteger)
    cash_handed: Mapped[int | None] = mapped_column(BigInteger)
    stock_in_hand: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    variances: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    status: Mapped[str] = mapped_column(String(16), default="en_cours")
    supervisor_id: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"), index=True)
    commercial_signature: Mapped[str | None] = mapped_column(Text)
    supervisor_signature: Mapped[str | None] = mapped_column(Text)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Alert(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "alert"
    __table_args__ = (
        CheckConstraint(f"kind IN {ALERT_KINDS}", name="kind"),
        CheckConstraint(f"severity IN {ALERT_SEVERITIES}", name="severity"),
        CheckConstraint(f"status IN {ALERT_STATUSES}", name="status"),
    )

    kind: Mapped[str] = mapped_column(String(24), index=True)
    commercial_id: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"), index=True)
    severity: Mapped[str] = mapped_column(String(16), default="moyenne")
    status: Mapped[str] = mapped_column(String(16), default="ouverte", index=True)
    details: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    handled_by: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"))


class Objective(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "objective"

    commercial_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="RESTRICT"), index=True)
    period_start: Mapped[date] = mapped_column(Date)
    period_end: Mapped[date] = mapped_column(Date)
    indicator: Mapped[str] = mapped_column(String(60))
    target: Mapped[Decimal] = mapped_column(Numeric(18, 4))


class RankingSnapshot(UUIDPk, CountryBase):
    __tablename__ = "ranking_snapshot"

    period: Mapped[date] = mapped_column(Date, index=True)
    commercial_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="RESTRICT"), index=True)
    indicator: Mapped[str] = mapped_column(String(60))
    value: Mapped[Decimal] = mapped_column(Numeric(18, 4))
    rank: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class KpiSnapshot(UUIDPk, CountryBase):
    __tablename__ = "kpi_snapshot"

    day: Mapped[date] = mapped_column(Date, index=True)
    agency_id: Mapped[UUID | None] = mapped_column(ForeignKey("agency.id", ondelete="SET NULL"), index=True)
    indicator: Mapped[str] = mapped_column(String(60), index=True)
    value: Mapped[Decimal] = mapped_column(Numeric(18, 4))
    pushed_to_central: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
