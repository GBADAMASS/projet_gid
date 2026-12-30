"""Helpers pour les tests CLI autonomes (sans modifier conftest.py ni seed.py)."""
from uuid import uuid4, UUID
from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_password
from app.modules.cli.models import Client, ClientCard, ClientLedgerEntry
from app.modules.security.models import Agency, Role, User
from app.modules.security.auth_service import login
from app.db.session import databases

DIAL = {"TG": "228", "NE": "227", "ML": "223"}


async def _roles(session: AsyncSession) -> dict[str, Role]:
    return {r.code: r for r in (await session.execute(select(Role))).scalars()}


async def create_user_in_db(session: AsyncSession, phone: str, full_name: str,
                            role_codes: list[str], country_code: str = "TG",
                            agency_id: UUID | None = None) -> User:
    """Crée un utilisateur de test (mot de passe « password », identifiant unique)."""
    roles = await _roles(session)
    ident = f"test.{uuid4().hex[:10]}"
    user = User(
        identifier=ident,
        phone=phone,
        email=f"{ident}@test.dev",
        full_name=full_name,
        password_hash=hash_password("password"),
        country_code=country_code,
        agency_id=agency_id,
        status="active",
        roles=[roles[c] for c in role_codes],
    )
    session.add(user)
    await session.flush()
    return user


async def create_client_in_db(session: AsyncSession, client_id: UUID, code: str, first_name: str, last_name: str,
                           phone: str, commercial_id: UUID, agency_id: UUID, status: str = "actif") -> Client:
    """Crée un client dans la base de test."""
    client = Client(
        id=client_id,
        code=code,
        first_name=first_name,
        last_name=last_name,
        phone=phone,
        phone_normalized=phone.replace("+", "").replace(" ", ""),
        commercial_id=commercial_id,
        agency_id=agency_id,
        status=status,
    )
    session.add(client)
    await session.flush()
    return client


async def create_client_card_in_db(session: AsyncSession, client_id: UUID, code: str) -> ClientCard:
    """Crée une carte client dans la base de test."""
    card = ClientCard(
        client_id=client_id,
        code=code,
        qr=code,
        issued_at=date.today(),
        status="active",
    )
    session.add(card)
    await session.flush()
    return card


async def create_ledger_entry_in_db(session: AsyncSession, client_id: UUID, entry_type: str, amount: int,
                                 description: str) -> ClientLedgerEntry:
    """Crée une entrée de carnet dans la base de test."""
    entry = ClientLedgerEntry(
        client_id=client_id,
        date=datetime.now(),
        type=entry_type,
        amount=amount,
        balance_after=amount,
    )
    session.add(entry)
    await session.flush()
    return entry


def _phone(country: str, suffix: str) -> str:
    """Numéro E.164 unique de test (préfixe 97xx, hors comptes de démonstration)."""
    return f"+{DIAL[country]}97{suffix}"


async def setup_cli_test_data(country: str = "TG"):
    """Crée les données de test pour les tests de périmètre CLI.

    Dans la base du pays spécifié :
    - deux agences existantes (seed),
    - deux commerciaux (rôle agent) dans des agences différentes,
    - un superviseur par agence,
    - un utilisateur client rattaché à son dossier,
    - deux clients rattachés à des commerciaux différents,
    - deux clients à valider dans chaque agence.

    Retourne un dict avec tous les IDs et les numéros de téléphone pour login.
    """
    country = country.upper()
    run = f"{uuid4().int % 10**8:08d}"
    async with databases.session(country) as session:
        agencies = (await session.execute(select(Agency).order_by(Agency.code))).scalars().all()
        assert len(agencies) >= 2, f"Il faut au moins 2 agences seedées pour {country}"
        agency1, agency2 = agencies[0], agencies[1]

        # Deux commerciaux
        commercial1_phone = _phone(country, run + "01")
        commercial1 = await create_user_in_db(
            session, commercial1_phone, "Commercial 1", ["agent", "commercial"],
            country_code=country, agency_id=agency1.id,
        )
        commercial2_phone = _phone(country, run + "02")
        commercial2 = await create_user_in_db(
            session, commercial2_phone, "Commercial 2", ["agent", "commercial"],
            country_code=country, agency_id=agency2.id,
        )

        # Un superviseur par agence
        supervisor1_phone = _phone(country, run + "11")
        supervisor1 = await create_user_in_db(
            session, supervisor1_phone, "Supervisor 1", ["superviseur"],
            country_code=country, agency_id=agency1.id,
        )
        supervisor2_phone = _phone(country, run + "12")
        supervisor2 = await create_user_in_db(
            session, supervisor2_phone, "Supervisor 2", ["superviseur"],
            country_code=country, agency_id=agency2.id,
        )

        # Un utilisateur client rattaché à son dossier
        client_user_phone = _phone(country, run + "21")
        client_user = await create_user_in_db(
            session, client_user_phone, "Client Test", ["client"],
            country_code=country, agency_id=agency1.id,
        )

        # Client rattaché à ce client utilisateur
        client_self_id = uuid4()
        await create_client_in_db(
            session, client_self_id, f"CLI{run}01", "Kouassi", "Aho", client_user_phone,
            commercial1.id, agency1.id,
        )
        await create_client_card_in_db(session, client_self_id, f"CARD{run}01")
        await create_ledger_entry_in_db(session, client_self_id, "versement", 1000, "Test")

        # Deux clients rattachés à des commerciaux différents
        client1_id = uuid4()
        await create_client_in_db(
            session, client1_id, f"CLI{run}02", "Kouassi", "Aho", _phone(country, run + "22"),
            commercial1.id, agency1.id,
        )
        client2_id = uuid4()
        await create_client_in_db(
            session, client2_id, f"CLI{run}03", "Koffi", "Kouame", _phone(country, run + "23"),
            commercial2.id, agency2.id,
        )

        # Clients à valider dans chaque agence
        client_to_validate1_id = uuid4()
        await create_client_in_db(
            session, client_to_validate1_id, f"CLI{run}04", "Test", "Client1", _phone(country, run + "24"),
            commercial1.id, agency1.id, status="a_valider",
        )
        client_to_validate2_id = uuid4()
        await create_client_in_db(
            session, client_to_validate2_id, f"CLI{run}05", "Test", "Client2", _phone(country, run + "25"),
            commercial2.id, agency2.id, status="a_valider",
        )

        await session.commit()

        return {
            "country": country,
            "agency1_id": agency1.id,
            "agency2_id": agency2.id,
            "commercial1_id": commercial1.id,
            "commercial1_phone": commercial1_phone,
            "commercial2_id": commercial2.id,
            "commercial2_phone": commercial2_phone,
            "supervisor1_id": supervisor1.id,
            "supervisor1_phone": supervisor1_phone,
            "supervisor2_id": supervisor2.id,
            "supervisor2_phone": supervisor2_phone,
            "client_user_id": client_user.id,
            "client_user_phone": client_user_phone,
            "client_self_id": client_self_id,
            "client1_id": client1_id,
            "client2_id": client2_id,
            "client_to_validate1_id": client_to_validate1_id,
            "client_to_validate2_id": client_to_validate2_id,
        }


async def get_auth_token_for_user(phone: str, password: str = "password") -> dict[str, str]:
    """Génère un jeton d'authentification via la vraie fonction login du projet."""
    result = await login(phone, password, country=None, device_id="test-device", ip="127.0.0.1")
    return {"Authorization": f"Bearer {result['access_token']}"}
