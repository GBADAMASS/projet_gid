"""Registre des écrans soumis à droits (SEC-02).

Chaque module déclare ses écrans dans son fichier `permissions.py` :

    from app.core.permissions import register
    register("stock", {
        "stock.receipts": "Réceptions de marchandise",
        "stock.adjustments": "Ajustements de stock",
    })

La commande `python -m app.cli seed` crée les droits manquants (écran × action) dans chaque base pays.
Les droits sont TOUJOURS vérifiés côté serveur, via `require("stock.receipts", "create")`.
"""
from dataclasses import dataclass

ACTIONS = ("view", "create", "update", "validate", "export")
ACTION_LABELS = {"view": "voir", "create": "créer", "update": "modifier", "validate": "valider", "export": "exporter"}


@dataclass(frozen=True)
class Screen:
    module: str
    code: str
    label: str


SCREENS: dict[str, Screen] = {}


def register(module: str, screens: dict[str, str]) -> None:
    for code, label in screens.items():
        SCREENS[code] = Screen(module, code, label)


def all_permission_codes() -> list[str]:
    return [f"{s}:{a}" for s in SCREENS for a in ACTIONS]
