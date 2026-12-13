"""PONT TEMPORAIRE pour le front React actuel (ancien contrat Laravel /api/bootstrap et /api/catalog).

Renvoie des collections vides au bon format pour que le front démarre sur le nouveau socle.
Chaque assistant qui livre un module (catalogue, clients, versements…) remplit la partie qui le concerne,
puis le front passe progressivement aux routes /api/v1 du module. À supprimer quand tout est porté.
"""
from fastapi import APIRouter

from app.core.deps import CurrentCtx

router = APIRouter(tags=["Pont front (temporaire)"])

EMPTY_CASH = {"declared": 0, "received": 0, "validated": 0}


@router.get("/catalog", summary="Catalogue public — vide tant que le module 4 n'est pas livré")
async def catalog() -> dict:
    return {"categories": [], "products": []}


@router.get("/bootstrap", summary="Collections du front — vides tant que les modules 4 à 12 ne sont pas livrés")
async def bootstrap(ctx: CurrentCtx) -> dict:
    return {
        "categories": [], "products": [], "agencies": [], "agents": [], "clients": [], "operations": [],
        "visits": [], "alerts": [], "audit": [], "notifications": [], "monthlyRevenue": [],
        "cashSummary": {"TG": EMPTY_CASH, "NE": EMPTY_CASH, "ML": EMPTY_CASH},
        "country": ctx.principal.country,
    }
