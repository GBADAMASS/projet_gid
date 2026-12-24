"""Permissions du module VTE."""
from app.core.modules import register

register("vte", {
    "payment_plans": ["view", "create", "update"],
    "contracts": ["view", "create", "update", "validate", "reschedule", "archive"],
    "installments": ["view", "create", "update"],
    "payments": ["view", "create", "cancel"],
    "collection": ["view", "update"],
    "commissions": ["view", "validate", "pay"],
})
