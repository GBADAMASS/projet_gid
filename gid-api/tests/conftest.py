"""Tests sur de vraies bases PostgreSQL : gidtest_central, gidtest_togo, gidtest_niger, gidtest_mali.

Les bases sont recréées à chaque session, migrées par Alembic (les migrations sont donc testées) et remplies
avec les données de démonstration. Lancer : docker compose run --rm api pytest
"""
import os

os.environ.update({"DB_PREFIX": "gidtest", "APP_ENV": "test", "ENFORCE_2FA": "false", "NOTIFY_DRIVER": "log",
                   "BACKUP_DIR": "/tmp/gid-backups"})

import psycopg  # noqa: E402
import pytest  # noqa: E402
from httpx import ASGITransport, AsyncClient  # noqa: E402

from app.core.config import get_settings  # noqa: E402

PASSWORD = "password"
PHONES = {
    "client": "+22890123456", "agent": "+22890112233", "comptable": "+22890001122", "superviseur": "+22890003344",
    "direction": "+22890005566", "admin": "+22890007788", "admin_central": "+22890009900",
    "admin_ne": "+22790007788", "agent_ne": "+22790112233", "agent_ml": "+22390112233",
}


def _recreate_databases() -> None:
    s = get_settings()
    with psycopg.connect(host=s.db_host, port=s.db_port, user=s.db_user, password=s.db_password, dbname="postgres",
                         autocommit=True) as conn:
        for key in ["central", *s.countries]:
            name = s.database_name(key)
            conn.execute(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)')
            conn.execute(f'CREATE DATABASE "{name}"')


@pytest.fixture(scope="session", autouse=True)
async def databases_ready():
    _recreate_databases()
    from app.cli import migrate
    from app.seed import seed
    migrate()
    await seed()
    yield
    from app.db.session import databases
    await databases.dispose()


@pytest.fixture(scope="session")
async def client(databases_ready):
    from app.main import app
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


async def login(client: AsyncClient, who: str, password: str = PASSWORD, **extra) -> dict:
    phone = PHONES.get(who, who)
    r = await client.post("/api/v1/auth/login", json={"phone": phone, "password": password, **extra})
    assert r.status_code == 200, r.text
    return r.json()


async def auth(client: AsyncClient, who: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {(await login(client, who))['accessToken']}"}


@pytest.fixture(scope="session")
async def headers(client):
    """En-têtes d'authentification par profil, mis en cache pour la session de tests.
    
    Accepte soit un profil prédéfini (ex: "admin", "agent"), soit un dictionnaire avec
    user_id et role pour créer un token personnalisé.
    """
    cache: dict[str, dict[str, str]] = {}

    async def get(who: str | dict) -> dict[str, str]:
        if isinstance(who, dict):
            # Utilisateur personnalisé : générer un token directement
            from app.core.security import create_access_token
            user_id = who.get("user_id")
            role = who.get("role", "agent")
            if not user_id:
                raise ValueError("user_id requis pour un utilisateur personnalisé")
            token = create_access_token({"sub": str(user_id), "role": role, "country": "tg"})
            return {"Authorization": f"Bearer {token}"}
        
        if who not in cache:
            cache[who] = await auth(client, who)
        return cache[who]
    return get


@pytest.fixture
async def db():
    """Fixture pour accéder à la base de données country de test (togo)."""
    from app.db.session import databases
    async with databases.session("togo") as session:
        yield session
