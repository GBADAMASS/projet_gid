"""Registre des modules du PGI.

Pour ajouter un module (assistant) :
1. créer app/modules/<nom>/ avec models.py, schemas.py, service.py, router.py, permissions.py ;
2. l'ajouter à MODULES ci-dessous (ordre = ordre dans la documentation OpenAPI) ;
3. générer sa migration : python -m app.cli makemigration country "module <nom> : tables"
   (ou central, uniquement pour de la configuration sans donnée opérationnelle).
"""
from importlib import import_module

from fastapi import APIRouter

# (paquet, nom de l'attribut routeur). Le module « compat » est un pont temporaire pour le front.
MODULES: list[tuple[str, list[str]]] = [
    ("central", ["router", "consolidated_router"]),
    ("security", ["router"]),
    ("integrations", ["router"]),
    ("catalog", ["router"]),
    ("stock", ["router"]),
    ("supervision", ["router"]),
    ("portal", ["router"]),
    ("enc", ["router"]),
    ("rec", ["router"]),
    ("cpt", ["router"]),
    ("rh", ["router"]),
    ("compat", ["router"]),
    ("blockchain", ["router"]),
    ("cli", ["router", "census_router", "ledger_router"]),
    ("vte", ["router", "contracts_router", "installments_router", "payments_router", "collection_router"]),
]


def load_models() -> None:
    """Importe les modèles et les droits de chaque module (métadonnées SQLAlchemy et registre des écrans)."""
    import app.db.shared_models  # noqa: F401
    for name, _ in MODULES:
        for part in ("models", "permissions"):
            try:
                import_module(f"app.modules.{name}.{part}")
            except ModuleNotFoundError as exc:
                if exc.name != f"app.modules.{name}.{part}":
                    raise


def api_router() -> APIRouter:
    load_models()
    root = APIRouter()
    for name, attrs in MODULES:
        mod = import_module(f"app.modules.{name}.router")
        for attr in attrs:
            root.include_router(getattr(mod, attr))
    return root
