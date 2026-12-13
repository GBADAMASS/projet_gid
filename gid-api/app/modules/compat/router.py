"""PONT TEMPORAIRE pour le front React actuel (ancien contrat Laravel /api/bootstrap et /api/catalog).

Renvoie des collections vides au bon format pour que le front démarre sur le nouveau socle.
Chaque assistant qui livre un module (catalogue, clients, versements…) remplit la partie qui le concerne,
puis le front passe progressivement aux routes /api/v1 du module. À supprimer quand tout est porté.
"""
from fastapi import APIRouter
from sqlalchemy import select

from app.core.deps import CurrentCtx
from app.modules.security.models import Agency, Role, User

router = APIRouter(tags=["Pont front (temporaire)"])

EMPTY_CASH = {"declared": 0, "received": 0, "validated": 0}


@router.get("/catalog", summary="Catalogue public — vide tant que le module 4 n'est pas livré")
async def catalog() -> dict:
    return {"categories": [], "products": []}


@router.get("/bootstrap", summary="Collections du front — agences et agents réels, le reste vide jusqu'aux modules 4 à 12")
async def bootstrap(ctx: CurrentCtx) -> dict:
    p = ctx.principal
    agency_rows = (await ctx.session.execute(
        select(Agency).where(Agency.active, p.agency_filter(Agency.id)).order_by(Agency.name))).scalars().all()
    agent_rows = (await ctx.session.execute(
        select(User).where(User.deleted_at.is_(None), User.roles.any(Role.code == "agent"),
                           p.agency_filter(User.agency_id)).order_by(User.full_name))).scalars().all()
    agencies = [{"id": str(a.id), "name": a.name, "city": a.city, "country": p.country, "managerName": ""}
                for a in agency_rows]
    agents = [{"id": str(u.id), "fullName": u.full_name, "phone": u.phone or "", "agencyId": str(u.agency_id or ""),
               "country": p.country, "active": u.status == "active",
               "lastSeen": u.last_login_at.isoformat() if u.last_login_at else "", "online": False}
              for u in agent_rows]
    return {
        "categories": [], "products": [], "agencies": agencies, "agents": agents, "clients": [], "operations": [],
        "visits": [], "alerts": [], "audit": [], "notifications": [], "monthlyRevenue": [],
        "cashSummary": {"TG": EMPTY_CASH, "NE": EMPTY_CASH, "ML": EMPTY_CASH},
        "country": ctx.principal.country,
    }
