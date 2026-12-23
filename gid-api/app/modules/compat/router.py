"""PONT TEMPORAIRE pour le front React actuel (/api/v1/bootstrap et /api/v1/catalog).

Chaque assistant qui livre un module remplit la partie qui le concerne,
puis le front passe progressivement aux routes /api/v1 du module. À supprimer quand tout est porté.
"""
from fastapi import APIRouter
from sqlalchemy import select

from app.core.deps import CurrentCtx
from app.db.session import databases
from app.modules.catalog.models import Article, ArticleFamily
from app.modules.security.models import Agency, Role, User

router = APIRouter(tags=["Pont front (temporaire)"])

EMPTY_CASH = {"declared": 0, "received": 0, "validated": 0}
TYPE_ICONS = {"terrain": "sun", "vehicule": "bike", "bien_durable": "tv", "bien_courant": "refrigerator"}


async def _catalog_for(session, country: str) -> tuple[list[dict], list[dict]]:
    families = list((await session.execute(select(ArticleFamily).order_by(ArticleFamily.name))).scalars())
    articles = list((await session.execute(select(Article).order_by(Article.name))).scalars())
    categories = [{"id": str(f.id), "name": f.name, "icon": TYPE_ICONS.get(f.article_type_code, "smartphone")}
                  for f in families]
    products = [{"id": str(a.id), "name": a.name, "categoryId": str(a.family_id or ""),
                 "description": a.description or "", "prices": {country: a.sale_price},
                 "active": a.active, "interestCount": 0}
                for a in articles]
    return categories, products


@router.get("/catalog", summary="Catalogue public multi-pays — alimenté par le module CAT")
async def catalog() -> dict:
    categories_by_code: dict[str, dict] = {}
    products_by_code: dict[str, dict] = {}
    for code in databases.countries():
        async with databases.session(code) as session:
            families = list((await session.execute(select(ArticleFamily).order_by(ArticleFamily.name))).scalars())
            articles = list((await session.execute(select(Article).order_by(Article.name))).scalars())
            fam_id_to_code = {f.id: f.code for f in families}
            for f in families:
                categories_by_code.setdefault(f.code, {
                    "id": str(f.id), "name": f.name, "icon": TYPE_ICONS.get(f.article_type_code, "smartphone"),
                })
            for a in articles:
                cat_code = fam_id_to_code.get(a.family_id) if a.family_id else None
                cat_id = categories_by_code[cat_code]["id"] if cat_code and cat_code in categories_by_code else str(a.family_id or "")
                entry = products_by_code.setdefault(a.code, {
                    "id": str(a.id), "name": a.name, "categoryId": cat_id,
                    "description": a.description or "", "prices": {}, "active": a.active, "interestCount": 0,
                })
                entry["prices"][code] = a.sale_price
    return {"categories": list(categories_by_code.values()), "products": list(products_by_code.values())}


@router.get("/bootstrap", summary="Collections du front — agences, agents et catalogue réels, le reste vide jusqu'aux modules suivants")
async def bootstrap(ctx: CurrentCtx) -> dict:
    p = ctx.principal
    agency_rows = (await ctx.session.execute(
        select(Agency).where(Agency.active, p.agency_filter(Agency.id)).order_by(Agency.name))).scalars().all()
    agent_rows = (await ctx.session.execute(
        select(User).where(User.deleted_at.is_(None), User.roles.any(Role.code == "agent"),
                           p.agency_filter(User.agency_id)).order_by(User.full_name))).scalars().all()
    categories, products = await _catalog_for(ctx.session, p.country)
    agencies = [{"id": str(a.id), "name": a.name, "city": a.city, "country": p.country, "managerName": ""}
                for a in agency_rows]
    agents = [{"id": str(u.id), "fullName": u.full_name, "phone": u.phone or "", "agencyId": str(u.agency_id or ""),
               "country": p.country, "active": u.status == "active",
               "lastSeen": u.last_login_at.isoformat() if u.last_login_at else "", "online": False}
              for u in agent_rows]
    return {
        "categories": categories, "products": products, "agencies": agencies, "agents": agents, "clients": [],
        "operations": [], "visits": [], "alerts": [], "audit": [], "notifications": [], "monthlyRevenue": [],
        "cashSummary": {"TG": EMPTY_CASH, "NE": EMPTY_CASH, "ML": EMPTY_CASH},
        "country": ctx.principal.country,
    }
