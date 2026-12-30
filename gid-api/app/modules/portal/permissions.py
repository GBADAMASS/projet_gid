"""Écrans du module Espace client (ESP) soumis à droits (SEC-02)."""
from app.core.permissions import register

register("portal", {
    "portal.profile": "Compte client et préférences",
    "portal.interests": "Manifestations d'intérêt et simulation",
    "portal.statements": "Reçus et récapitulatifs mensuels",
})
