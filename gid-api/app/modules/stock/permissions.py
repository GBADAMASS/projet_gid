"""Écrans du module Stock (STK) soumis à droits (SEC-02)."""
from app.core.permissions import register

register("stock", {
    "stock.warehouses": "Entrepôts et emplacements",
    "stock.levels": "Niveaux, lots et séries",
    "stock.movements": "Mouvements et sorties FIFO/FEFO",
    "stock.handovers": "Remises au commercial (stock en main)",
    "stock.transfers": "Transferts inter-agences et inter-pays",
    "stock.inventories": "Inventaires à l'aveugle",
    "stock.adjustments": "Casse, pertes et ajustements",
    "stock.purchases": "Achats, réapprovisionnement et réceptions",
    "stock.valuation": "Valorisation, frais d'approche et consignation",
})
