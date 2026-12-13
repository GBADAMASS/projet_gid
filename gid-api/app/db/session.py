"""Accès aux bases : une base centrale + une base par pays.

Règle d'isolation : une requête n'ouvre QUE la base du pays de l'utilisateur (ou du jeton d'API).
Aucune requête SQL ne joint deux bases ; le transfert inter-pays passe par un service dédié.
"""
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import get_settings
from app.core.errors import AppError

CENTRAL = "central"


class Databases:
    def __init__(self) -> None:
        self._engines: dict[str, AsyncEngine] = {}
        self._makers: dict[str, async_sessionmaker[AsyncSession]] = {}

    def countries(self) -> list[str]:
        return list(get_settings().countries)

    def engine(self, key: str) -> AsyncEngine:
        settings = get_settings()
        if key != CENTRAL and key not in settings.countries:
            raise AppError(f"Pays inconnu : {key}.", code="pays_inconnu", status_code=400)
        if key not in self._engines:
            self._engines[key] = create_async_engine(settings.database_url(key), pool_pre_ping=True,
                                                     pool_size=5, max_overflow=10)
            self._makers[key] = async_sessionmaker(self._engines[key], expire_on_commit=False)
        return self._engines[key]

    def maker(self, key: str) -> async_sessionmaker[AsyncSession]:
        self.engine(key)
        return self._makers[key]

    @asynccontextmanager
    async def session(self, key: str) -> AsyncIterator[AsyncSession]:
        async with self.maker(key)() as session:
            yield session

    async def dispose(self) -> None:
        for engine in self._engines.values():
            await engine.dispose()
        self._engines.clear()
        self._makers.clear()


databases = Databases()


async def central_session() -> AsyncIterator[AsyncSession]:
    """Dépendance FastAPI : session sur la base centrale."""
    async with databases.session(CENTRAL) as session:
        yield session
