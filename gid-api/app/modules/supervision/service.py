"""Logique métier du module Supervision (SUP) : pointage, trace GPS, visites, clôture contradictoire, KPI consolidés."""
from datetime import UTC, date, datetime
from decimal import Decimal
from math import asin, cos, radians, sin, sqrt
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import audit
from app.core.audit import Actor
from app.core.errors import BusinessRule, NotFound
from app.db.session import CENTRAL, databases
from app.modules.central.models import CountryKpi
from app.modules.supervision.models import (Alert, DayClose, GeoCharterSignature, KpiSnapshot, LocationPing,
                                            Objective, Visit, VisitPlan, WorkDay)


async def get_or_404(session: AsyncSession, model: Any, obj_id: UUID, label: str) -> Any:
    obj = await session.get(model, obj_id)
    if obj is None:
        raise NotFound(f"{label} introuvable.")
    return obj


def _haversine_km(p1: dict[str, Any], p2: dict[str, Any]) -> float:
    lat1, lon1 = radians(float(p1["lat"])), radians(float(p1["lng"]))
    lat2, lon2 = radians(float(p2["lat"])), radians(float(p2["lng"]))
    dlat, dlon = lat2 - lat1, lon2 - lon1
    a = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
    return 6371.0 * 2 * asin(sqrt(a))


async def start_work_day(session: AsyncSession, *, actor: Actor, commercial_id: UUID,
                         day: date, gps: dict[str, Any] | None) -> WorkDay:
    charter = (await session.execute(
        select(GeoCharterSignature).where(GeoCharterSignature.commercial_id == commercial_id).limit(1)
    )).scalar_one_or_none()
    if charter is None:
        raise BusinessRule("La charte de géolocalisation doit être signée avant le pointage de journée.",
                           code="charte_non_signee")
    existing = (await session.execute(
        select(WorkDay).where(WorkDay.commercial_id == commercial_id, WorkDay.day == day)
    )).scalar_one_or_none()
    if existing:
        return existing
    wd = WorkDay(commercial_id=commercial_id, day=day, started_at=datetime.now(UTC), gps_start=gps, status="ouverte")
    session.add(wd)
    await session.flush()
    await audit.record(session, actor, "supervision.workday.start", "work_day", wd.id,
                       after={"day": day.isoformat()})
    return wd


async def record_pings(session: AsyncSession, *, commercial_id: UUID, work_day_id: UUID | None,
                       points: list[dict[str, Any]]) -> int:
    if work_day_id:
        wd = await get_or_404(session, WorkDay, work_day_id, "Journée de travail")
    else:
        today = datetime.now(UTC).date()
        wd = (await session.execute(
            select(WorkDay).where(WorkDay.commercial_id == commercial_id, WorkDay.day == today)
        )).scalar_one_or_none()
        if wd is None:
            raise BusinessRule("Aucune journée ouverte pour ce commercial aujourd'hui.", code="journee_non_ouverte")
    count = 0
    for pt in points:
        session.add(LocationPing(
            work_day_id=wd.id, point={"lat": pt["lat"], "lng": pt["lng"]},
            accuracy_m=pt.get("accuracy_m"), recorded_at=pt["recorded_at"], battery=pt.get("battery"),
        ))
        count += 1
    await session.flush()
    return count


async def day_trace(session: AsyncSession, commercial_id: UUID, day: date) -> dict[str, Any]:
    wd = (await session.execute(
        select(WorkDay).where(WorkDay.commercial_id == commercial_id, WorkDay.day == day)
    )).scalar_one_or_none()
    if wd is None:
        return {"workDay": None, "distanceKm": 0.0, "positions": []}
    pings = list((await session.execute(
        select(LocationPing).where(LocationPing.work_day_id == wd.id).order_by(LocationPing.recorded_at.asc())
    )).scalars())
    dist = 0.0
    for a, b in zip(pings, pings[1:]):
        dist += _haversine_km(a.point, b.point)
    return {
        "workDay": wd,
        "distanceKm": round(dist, 2),
        "positions": [{"lat": p.point["lat"], "lng": p.point["lng"], "accuracyM": p.accuracy_m,
                       "recordedAt": p.recorded_at, "battery": p.battery} for p in pings],
    }


async def record_visit(session: AsyncSession, *, actor: Actor, commercial_id: UUID, data: dict[str, Any]) -> Visit:
    if not data["done"] and not (data.get("missed_reason") and data["missed_reason"].strip()):
        raise BusinessRule("Un motif est obligatoire lorsqu'une visite n'est pas réalisée.", code="motif_obligatoire",
                           fields={"missedReason": "Motif obligatoire."})
    now = datetime.now(UTC)
    v = Visit(
        plan_id=data.get("plan_id"), client_id=data["client_id"], work_day_id=data.get("work_day_id"),
        arrived_at=now if data["done"] else None, departed_at=now if data["done"] else None,
        done=data["done"], missed_reason=data.get("missed_reason"), gps=data.get("gps"),
    )
    session.add(v)
    await session.flush()
    await audit.record(session, actor, "supervision.visit.record", "visit", v.id,
                       after={"clientId": str(v.client_id), "done": v.done, "commercialId": str(commercial_id)},
                       reason=v.missed_reason)
    return v


async def declare_day_close(session: AsyncSession, *, actor: Actor, commercial_id: UUID,
                            work_day_id: UUID, data: dict[str, Any]) -> DayClose:
    wd = await get_or_404(session, WorkDay, work_day_id, "Journée de travail")
    if wd.commercial_id != commercial_id:
        raise BusinessRule("Cette journée appartient à un autre commercial.")
    # Vérifie que toutes les visites planifiées sans passage ont un motif
    planned = list((await session.execute(
        select(VisitPlan).where(VisitPlan.commercial_id == commercial_id, VisitPlan.day == wd.day)
    )).scalars())
    visits = list((await session.execute(select(Visit).where(Visit.work_day_id == wd.id))).scalars())
    by_client = {v.client_id: v for v in visits}
    for p in planned:
        v = by_client.get(p.client_id)
        if v is None or (not v.done and not v.missed_reason):
            raise BusinessRule("Toutes les visites non réalisées doivent être motivées avant clôture.",
                               code="visite_non_motivee")

    gap = data["cash_declared"] - data["cash_handed"]
    variances = {"cashGap": gap} if gap != 0 else None
    dc = (await session.execute(select(DayClose).where(DayClose.work_day_id == wd.id))).scalar_one_or_none()
    if dc is None:
        dc = DayClose(
            work_day_id=wd.id, commercial_id=commercial_id, cash_declared=data["cash_declared"],
            cash_handed=data["cash_handed"], stock_in_hand=data.get("stock_in_hand"),
            variances=variances, status="constat" if variances else "en_cours",
            commercial_signature=data.get("commercial_signature"),
        )
        session.add(dc)
    else:
        dc.cash_declared = data["cash_declared"]
        dc.cash_handed = data["cash_handed"]
        dc.variances = variances
        dc.status = "constat" if variances else "en_cours"
    if gap != 0:
        session.add(Alert(kind="ecart_caisse", commercial_id=commercial_id, severity="haute",
                          details={"workDayId": str(wd.id), "gap": gap}))
    await session.flush()
    return dc


async def validate_day_close(session: AsyncSession, *, country: str, actor: Actor,
                             close_id: UUID, data: dict[str, Any]) -> DayClose:
    dc = await get_or_404(session, DayClose, close_id, "Clôture de journée")
    if dc.commercial_id == actor.user_id:
        raise BusinessRule("Un superviseur distinct doit clôturer la journée.", code="separation_taches")
    has_variance = bool(dc.variances or data.get("variances"))
    if has_variance and not (data.get("reason") and data["reason"].strip()):
        raise BusinessRule("Un motif de constat contradictoire est obligatoire en cas d'écart.", code="motif_obligatoire")
    if data.get("variances"):
        dc.variances = data["variances"]
    dc.supervisor_id = actor.user_id
    dc.supervisor_signature = data["supervisor_signature"]
    dc.status = "cloturee"
    dc.closed_at = datetime.now(UTC)
    wd = await get_or_404(session, WorkDay, dc.work_day_id, "Journée")
    wd.status = "cloturee"
    wd.ended_at = dc.closed_at
    await session.flush()
    await audit.record(session, actor, "supervision.day_close.validate", "day_close", dc.id,
                       after={"status": "cloturee", "hasVariance": has_variance},
                       reason=data.get("reason"), require_reason=has_variance)
    await push_country_kpis_to_central(session, country=country, day=wd.day)
    return dc


async def push_country_kpis_to_central(session: AsyncSession, *, country: str, day: date) -> None:
    """Agrège les indicateurs pays et pousse vers central.country_kpi (CFG-08, sans donnée nominative)."""
    closed_count = len(list((await session.execute(
        select(DayClose).where(DayClose.status == "cloturee")
    )).scalars()))
    month_start = day.replace(day=1)
    session.add(KpiSnapshot(day=day, indicator="journees_cloturees", value=Decimal(closed_count), pushed_to_central=True))
    try:
        async with databases.session(CENTRAL) as central:
            stmt = insert(CountryKpi).values(
                country_code=country, kpi="journees_cloturees", period=month_start,
                value=closed_count, unit="count", pushed_at=datetime.now(UTC),
            )
            await central.execute(stmt.on_conflict_do_update(
                index_elements=["country_code", "kpi", "period"],
                set_={"value": stmt.excluded.value, "pushed_at": stmt.excluded.pushed_at},
            ))
            await central.commit()
    except Exception:  # noqa: BLE001
        pass
