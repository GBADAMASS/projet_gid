"""Commandes d'exploitation.

    python -m app.cli migrate                         # base centrale puis chaque base pays
    python -m app.cli downgrade country -1            # annuler la dernière migration (centrale ou pays)
    python -m app.cli makemigration country "message" # générer une migration (autogenerate, base TG de référence)
    python -m app.cli seed                            # données de démonstration (idempotent)
    python -m app.cli verify-audit                    # vérifier les chaînes d'audit
"""
import asyncio
import sys
from pathlib import Path

from alembic import command
from alembic.config import Config

from app.core.config import get_settings

ROOT = Path(__file__).resolve().parents[1]


def _cfg(name: str, country: str | None = None) -> Config:
    cfg = Config(str(ROOT / "alembic.ini"), ini_section=name)
    cfg.set_main_option("script_location", str(ROOT / "migrations" / name))
    if country:
        cfg.cmd_opts = type("Opts", (), {"x": [f"country={country}"]})()
    return cfg


def migrate() -> None:
    command.upgrade(_cfg("central"), "head")
    print("✔ base centrale à jour")
    for country in get_settings().countries:
        command.upgrade(_cfg("country", country), "head")
        print(f"✔ base {country} à jour")


def downgrade(target: str, rev: str) -> None:
    if target == "central":
        command.downgrade(_cfg("central"), rev)
    else:
        for country in get_settings().countries:
            command.downgrade(_cfg("country", country), rev)


def makemigration(target: str, message: str) -> None:
    country = None if target == "central" else next(iter(get_settings().countries))
    command.revision(_cfg(target, country), message=message, autogenerate=True)


def main(argv: list[str]) -> None:
    if not argv:
        print(__doc__)
        return
    cmd, *args = argv
    if cmd == "migrate":
        migrate()
    elif cmd == "downgrade":
        downgrade(args[0], args[1] if len(args) > 1 else "-1")
    elif cmd == "makemigration":
        makemigration(args[0], args[1] if len(args) > 1 else "migration")
    elif cmd == "seed":
        from app.seed import seed
        asyncio.run(seed())
    elif cmd == "verify-audit":
        from app.worker import verify_audit_chains
        print(verify_audit_chains())
    else:
        print(f"Commande inconnue : {cmd}\n{__doc__}")
        sys.exit(1)


if __name__ == "__main__":
    main(sys.argv[1:])
