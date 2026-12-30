"""Écrans du module Catalogue (CAT) soumis à droits (SEC-02)."""
from app.core.permissions import register

register("catalog", {
    "catalog.articles": "Articles du catalogue",
    "catalog.families": "Familles, unités et nomenclatures",
    "catalog.sites": "Sites, parcelles et parcs",
    "catalog.prices": "Grilles tarifaires",
    "catalog.import": "Import catalogue",
})
