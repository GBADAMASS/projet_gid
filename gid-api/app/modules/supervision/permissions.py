"""Écrans du module Supervision (SUP) soumis à droits (SEC-02)."""
from app.core.permissions import register

register("supervision", {
    "supervision.workdays": "Pointage et journée de travail",
    "supervision.tracking": "Carte en direct et trace GPS",
    "supervision.visits": "Visites prévues et réalisées",
    "supervision.closing": "Clôture de journée et constats",
    "supervision.alerts": "Alertes terrain et incidents",
    "supervision.dashboard": "Pilotage, objectifs et classements",
})
