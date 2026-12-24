"""Routes du module Espace client (ESP) : /api/v1/portal/* et parcours d'inscription OTP /auth/register/*."""
from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import select

from app.core.config import get_settings
from app.core.deps import Ctx, require
from app.core.errors import Forbidden
from app.core.modules import module_enabled
from app.db.session import databases
from app.modules.portal import service as svc
from app.modules.portal.models import ClientAccount, Interest, MonthlyStatement, NotificationPreference
from app.modules.portal.schemas import (InterestIn, InterestOut, LinkDossierIn, MonthlyStatementOut, PreferenceIn,
                                        PreferenceOut, RegisterCompleteIn, RegisterOtpIn, RegisterVerifyIn,
                                        SimulatePortalIn)
from app.modules.security.auth_service import country_from_phone, normalize_phone
from app.modules.security.models import User
import jwt

router = APIRouter(tags=["Espace client (ESP)"])
portal = APIRouter(prefix="/portal", dependencies=[Depends(module_enabled("portal"))])


def can(screen: str, action: str):
    return Depends(require(screen, action))


def _resolve_country_from_phone(phone: str, fallback: str = "TG") -> str:
    norm = normalize_phone(phone)
    return (country_from_phone(norm) if norm else None) or fallback


# ── Inscription & vérification OTP (ESP-01) ────────────────────────────────────────────

@router.post("/auth/register/otp")
async def register_otp(body: RegisterOtpIn) -> dict:
    country = body.country.upper()
    async with databases.session(country) as session:
        res = await svc.request_otp(session, country=country, phone=body.phone, channel=body.channel)
        await session.commit()
        return res


@router.post("/auth/register/verify")
async def register_verify(body: RegisterVerifyIn, country: str | None = None) -> dict:
    target = (country or _resolve_country_from_phone(body.phone)).upper()
    async with databases.session(target) as session:
        res = await svc.verify_otp(session, country=target, phone=body.phone, code=body.code)
        await session.commit()
        return res


@router.post("/auth/register/complete", status_code=201)
async def register_complete(body: RegisterCompleteIn, country: str | None = None) -> dict:
    target = country.upper() if country else None
    if target is None:
        try:
            settings = get_settings()
            claims = jwt.decode(body.verification_token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
            target = str(claims.get("cty") or "TG").upper()
        except jwt.PyJWTError:
            target = "TG"
    async with databases.session(target) as session:
        res = await svc.complete_registration(
            session, country=target, verification_token=body.verification_token,
            password=body.password, full_name=body.full_name, client_id=body.client_id,
        )
        await session.commit()
        return res


# ── Espace client connecté ─────────────────────────────────────────────────────────────

async def _client_key(ctx: Ctx) -> UUID:
    acc = (await ctx.session.execute(
        select(ClientAccount).where(ClientAccount.user_id == ctx.principal.user_id)
    )).scalar_one_or_none()
    return acc.client_id or acc.id if acc else ctx.principal.user_id


@portal.post("/link-dossier")
async def link_dossier(body: LinkDossierIn, ctx: Ctx = can("portal.profile", "update")) -> dict:
    user = await ctx.session.get(User, ctx.principal.user_id)
    if user is None or user.phone is None:
        raise Forbidden("Compte client introuvable.")
    await svc.assert_dossier_link_allowed(ctx.session, client_id=body.client_id, phone=user.phone)
    acc = (await ctx.session.execute(
        select(ClientAccount).where(ClientAccount.user_id == ctx.principal.user_id)
    )).scalar_one_or_none()
    if acc is None:
        acc = ClientAccount(user_id=ctx.principal.user_id, client_id=body.client_id,
                            phone=ctx.principal.label, status="actif")
        ctx.session.add(acc)
    else:
        acc.client_id = body.client_id
    await ctx.session.commit()
    return {"clientId": acc.client_id, "linked": True}


@portal.get("/preferences", response_model=PreferenceOut | None)
async def get_preferences(ctx: Ctx = can("portal.profile", "view")) -> NotificationPreference | None:
    ckey = await _client_key(ctx)
    return (await ctx.session.execute(
        select(NotificationPreference).where(NotificationPreference.client_id == ckey)
    )).scalar_one_or_none()


@portal.put("/preferences", response_model=PreferenceOut)
async def put_preferences(body: PreferenceIn, ctx: Ctx = can("portal.profile", "update")) -> NotificationPreference:
    ckey = await _client_key(ctx)
    pref = await svc.upsert_preferences(ctx.session, client_id=ckey, data=body.model_dump())
    await ctx.session.commit()
    return pref


@portal.post("/simulate")
async def simulate_plans(body: SimulatePortalIn, ctx: Ctx = can("portal.interests", "view")) -> dict:
    return await svc.simulate_article_plans(ctx.session, country=ctx.principal.country,
                                            article_id=body.article_id, down_payment=body.down_payment)


@portal.get("/interests", response_model=list[InterestOut])
async def list_interests(ctx: Ctx = can("portal.interests", "view")) -> list:
    ckey = await _client_key(ctx)
    stmt = select(Interest).order_by(Interest.created_at.desc())
    if "client" in ctx.principal.roles and len(ctx.principal.roles) == 1:
        stmt = stmt.where(Interest.client_id == ckey)
    return list((await ctx.session.execute(stmt)).scalars())


@portal.post("/interests", response_model=InterestOut, status_code=201)
async def create_interest(body: InterestIn, ctx: Ctx = can("portal.interests", "create")) -> Interest:
    ckey = await _client_key(ctx)
    item = await svc.create_interest(ctx.session, actor=ctx.principal.actor, client_id=ckey,
                                     article_id=body.article_id, message=body.message)
    await ctx.session.commit()
    return item


@portal.get("/statements", response_model=list[MonthlyStatementOut])
async def list_statements(ctx: Ctx = can("portal.statements", "view")) -> list:
    ckey = await _client_key(ctx)
    return list((await ctx.session.execute(
        select(MonthlyStatement).where(MonthlyStatement.client_id == ckey).order_by(MonthlyStatement.month.desc())
    )).scalars())


@portal.post("/statements/generate", response_model=MonthlyStatementOut, status_code=201)
async def generate_statement(month: date, ctx: Ctx = can("portal.statements", "create")) -> MonthlyStatement:
    ckey = await _client_key(ctx)
    stmt = await svc.generate_monthly_statement(ctx.session, client_id=ckey, month=month)
    await ctx.session.commit()
    return stmt


router.include_router(portal)
