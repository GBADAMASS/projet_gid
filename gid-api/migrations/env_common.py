"""Environnement Alembic partagé par les deux arborescences (centrale et pays)."""
from alembic import context
from sqlalchemy import create_engine, pool

from app.core.config import get_settings
from app.modules import load_models


def run(target: str) -> None:
    load_models()
    from app.db.base import CentralBase, CountryBase

    metadata = CentralBase.metadata if target == "central" else CountryBase.metadata
    settings = get_settings()
    if target == "central":
        key = "central"
    else:
        key = context.get_x_argument(as_dictionary=True).get("country", "").upper()
        if key not in settings.countries:
            raise SystemExit(f"Précisez le pays : -x country=<{'|'.join(settings.countries)}>")
    url = settings.database_url(key, sync=True)

    if context.is_offline_mode():
        context.configure(url=url, target_metadata=metadata, literal_binds=True, compare_type=True)
        with context.begin_transaction():
            context.run_migrations()
        return

    engine = create_engine(url, poolclass=pool.NullPool)
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=metadata, compare_type=True)
        with context.begin_transaction():
            context.run_migrations()
