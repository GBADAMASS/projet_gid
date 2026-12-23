"""Routes du module Supervision (SUP) : /api/v1/supervision/*."""
from datetime import UTC, date, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import select

from app.core import audit
from app.core.deps import Ctx, require
from app.core.modules import module_enabled
from app.modules.security.models import Role, User
from app.modules.supervision import service as svc
from app.modules.supervision.models import Alert, DayClose, GeoCharterSignature, Objective, Visit, VisitPlan, WorkDay
from app.modules.supervision.schemas import (AlertHandleIn, AlertIn, AlertOut, CharterSignIn, DayCloseDeclareIn,
                                             DayCloseOut, DayCloseValidateIn, ObjectiveIn, ObjectiveOut, PingBatchIn,
                                             VisitOut, VisitPlanIn, VisitPlanOut, VisitRecordIn, WorkDayOut,
                                             WorkDayStartIn)

router = APIRouter(prefix="/supervision", tags=["Supervision (SUP)"],
                   dependencies=[Depends(module_enabled("supervision"))])


def can(screen: str, action: str):
    return Depends(require(screen, action))


@router.post("/charter/sign", status_code=201)
async def sign_charter(body: CharterSignIn, ctx: Ctx = can("supervision.workdays", "create")) -> dict:
    sig = GeoCharterSignature(commercial_id=ctx.principal.user_id, version=body.version, signature=body.signature)
    ctx.session.add(sig)
    await ctx.session.flush()
    await audit.record(ctx.session, ctx.principal.actor, "supervision.charter.sign", "geo_charter_signature", sig.id,
                       after={"version": body.version})
    await ctx.session.commit()
    return {"id": sig.id, "version": sig.version, "signedAt": sig.signed_at}


@router.post("/workdays/start", response_model=WorkDayOut, status_code=201)
async def start_workday(body: WorkDayStartIn, ctx: Ctx = can("supervision.workdays", "create")) -> WorkDay:
    wd = await svc.start_work_day(
        ctx.session, actor=ctx.principal.actor, commercial_id=ctx.principal.user_id,
        day=body.day or datetime.now(UTC).date(), gps=body.gps,
    )
    await ctx.session.commit()
    return wd


@router.post("/pings")
async def push_pings(body: PingBatchIn, ctx: Ctx = can("supervision.tracking", "create")) -> dict:
    recorded = await svc.record_pings(
        ctx.session, commercial_id=ctx.principal.user_id, work_day_id=body.work_day_id,
        points=[p.model_dump() for p in body.points],
    )
    await ctx.session.commit()
    return {"recorded": recorded}


@router.get("/commercials")
async def list_commercials(ctx: Ctx = can("supervision.tracking", "view")) -> list[dict]:
    users = list((await ctx.session.execute(
        select(User).where(User.deleted_at.is_(None), User.roles.any(Role.code.in_(("agent", "commercial"))),
                           ctx.principal.agency_filter(User.agency_id)).order_by(User.full_name)
    )).scalars())
    today = datetime.now(UTC).date()
    out = []
    for u in users:
        wd = (await ctx.session.execute(
            select(WorkDay).where(WorkDay.commercial_id == u.id, WorkDay.day == today)
        )).scalar_one_or_none()
        out.append({
            "id": u.id, "fullName": u.full_name, "phone": u.phone, "agencyId": u.agency_id,
            "active": u.status == "active", "workDayStatus": wd.status if wd else None,
            "lastLoginAt": u.last_login_at,
        })
    return out


@router.get("/commercials/{commercial_id}/trace")
async def get_trace(commercial_id: UUID, day: date | None = None,
                    ctx: Ctx = can("supervision.tracking", "view")) -> dict:
    data = await svc.day_trace(ctx.session, commercial_id, day or datetime.now(UTC).date())
    return {
        "workDay": WorkDayOut.model_validate(data["workDay"]) if data["workDay"] else None,
        "distanceKm": data["distanceKm"],
        "positions": data["positions"],
    }


@router.get("/visit-plans", response_model=list[VisitPlanOut])
async def list_visit_plans(day: date | None = None, commercial_id: UUID | None = None,
                           ctx: Ctx = can("supervision.visits", "view")) -> list:
    stmt = select(VisitPlan).order_by(VisitPlan.day.desc(), VisitPlan.position.asc().nullslast())
    if day:
        stmt = stmt.where(VisitPlan.day == day)
    if commercial_id:
        stmt = stmt.where(VisitPlan.commercial_id == commercial_id)
    return list((await ctx.session.execute(stmt)).scalars())


@router.post("/visit-plans", response_model=VisitPlanOut, status_code=201)
async def create_visit_plan(body: VisitPlanIn, ctx: Ctx = can("supervision.visits", "create")) -> VisitPlan:
    vp = VisitPlan(**body.model_dump())
    ctx.session.add(vp)
    await ctx.session.commit()
    return vp


@router.get("/visits", response_model=list[VisitOut])
async def list_visits(work_day_id: UUID | None = None, done: bool | None = None,
                      ctx: Ctx = can("supervision.visits", "view")) -> list:
    stmt = select(Visit).order_by(Visit.created_at.desc())
    if work_day_id:
        stmt = stmt.where(Visit.work_day_id == work_day_id)
    if done is not None:
        stmt = stmt.where(Visit.done.is_(done))
    return list((await ctx.session.execute(stmt)).scalars())


@router.post("/visits", response_model=VisitOut, status_code=201)
async def record_visit(body: VisitRecordIn, ctx: Ctx = can("supervision.visits", "create")) -> Visit:
    v = await svc.record_visit(ctx.session, actor=ctx.principal.actor, commercial_id=ctx.principal.user_id,
                               data=body.model_dump())
    await ctx.session.commit()
    return v


@router.post("/workdays/{work_day_id}/close", response_model=DayCloseOut, status_code=201)
async def declare_day_close(work_day_id: UUID, body: DayCloseDeclareIn,
                            ctx: Ctx = can("supervision.closing", "create")) -> DayClose:
    dc = await svc.declare_day_close(ctx.session, actor=ctx.principal.actor, commercial_id=ctx.principal.user_id,
                                     work_day_id=work_day_id, data=body.model_dump())
    await ctx.session.commit()
    return dc


@router.post("/day-closes/{close_id}/validate", response_model=DayCloseOut)
async def validate_day_close(close_id: UUID, body: DayCloseValidateIn,
                             ctx: Ctx = can("supervision.closing", "validate")) -> DayClose:
    dc = await svc.validate_day_close(ctx.session, country=ctx.principal.country, actor=ctx.principal.actor,
                                      close_id=close_id, data=body.model_dump())
    await ctx.session.commit()
    return dc


@router.get("/alerts", response_model=list[AlertOut])
async def list_alerts(status: str | None = None, ctx: Ctx = can("supervision.alerts", "view")) -> list:
    stmt = select(Alert).order_by(Alert.created_at.desc())
    if status:
        stmt = stmt.where(Alert.status == status)
    return list((await ctx.session.execute(stmt)).scalars())


@router.post("/alerts", response_model=AlertOut, status_code=201)
async def create_alert(body: AlertIn, ctx: Ctx = can("supervision.alerts", "create")) -> Alert:
    al = Alert(**body.model_dump())
    ctx.session.add(al)
    await ctx.session.commit()
    return al


@router.patch("/alerts/{alert_id}", response_model=AlertOut)
async def handle_alert(alert_id: UUID, body: AlertHandleIn, ctx: Ctx = can("supervision.alerts", "update")) -> Alert:
    al = await svc.get_or_404(ctx.session, Alert, alert_id, "Alerte")
    al.status = body.status
    al.handled_by = ctx.principal.user_id
    await audit.record(ctx.session, ctx.principal.actor, "supervision.alert.handle", "alert", al.id,
                       after={"status": body.status}, reason=body.reason)
    await ctx.session.commit()
    return al


@router.get("/objectives", response_model=list[ObjectiveOut])
async def list_objectives(commercial_id: UUID | None = None, ctx: Ctx = can("supervision.dashboard", "view")) -> list:
    stmt = select(Objective).order_by(Objective.period_start.desc())
    if commercial_id:
        stmt = stmt.where(Objective.commercial_id == commercial_id)
    return list((await ctx.session.execute(stmt)).scalars())


@router.post("/objectives", response_model=ObjectiveOut, status_code=201)
async def create_objective(body: ObjectiveIn, ctx: Ctx = can("supervision.dashboard", "create")) -> Objective:
    obj = Objective(**body.model_dump())
    ctx.session.add(obj)
    await ctx.session.commit()
    return obj
