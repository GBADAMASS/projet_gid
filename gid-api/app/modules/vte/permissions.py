"""Permissions du module VTE."""
from app.core.permissions import register

# Écrans du module VTE
register("vte", {
    "vte.payment_plans": "Plans d'échéancement",
    "vte.contracts": "Contrats",
    "vte.installments": "Échéances",
    "vte.payments": "Paiements",
    "vte.collection": "Encaissement",
})
