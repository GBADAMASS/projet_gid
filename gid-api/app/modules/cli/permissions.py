"""Permissions pour le module CLI."""
from app.core.permissions import register

# Écrans du module CLI
register("cli", {
    "cli.clients": "Clients",
    "cli.census": "Recensement",
    "cli.ledger": "Carnet client",
})
