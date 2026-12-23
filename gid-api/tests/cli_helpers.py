"""Helpers pour les tests CLI autonomes (sans modifier conftest.py ni seed.py)."""
from uuid import uuid4, UUID
from datetime import date
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.cli.models import Client, ClientCard, ClientLedgerEntry
from app.modules.security.models import User
from app.modules.security.auth_service import login
from app.db.session import databases


async def create_user_in_db(session: AsyncSession, user_id: UUID, phone: str, email: str, full_name: str, 
                            role: str, country_code: str = "tg", agency_id: UUID | None = None) -> User:
    """Crée un utilisateur dans la base de test."""
    user = User(
        id=user_id,
        phone=phone,
        email=email,
        full_name=full_name,
        password_hash="$argon2id$v=19$m=65536,t=2,p=1$dummy",  # hash factice, ne sera pas utilisé
        role=role,
        country_code=country_code,
        agency_id=agency_id,
        status="active",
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
        date=date.today(),
        type=entry_type,
        amount=amount,
        description=description,
    )
    session.add(entry)
    await session.flush()
    return entry


async def setup_cli_test_data(country: str = "tg"):
    """Crée les données de test pour les tests de périmètre CLI.
    
    Crée dans la base du pays spécifié (tg par défaut) :
    - Deux agences (IDs générés)
    - Deux commerciaux avec comptes utilisateurs
    - Un superviseur par agence
    - Un utilisateur client rattaché à son dossier
    - Deux clients rattachés à des commerciaux différents
    - Deux clients à valider dans chaque agence
    
    Retourne un dict avec tous les IDs et les numéros de téléphone pour login.
    """
    async with databases.session(country) as session:
        # Deux agences (IDs générés, pas de table Agency dans CLI)
        agency1_id = uuid4()
        agency2_id = uuid4()

        # Deux commerciaux
        commercial1_id = uuid4()
        commercial1_phone = f"+{228 if country == 'tg' else 227 if country == 'ne' else 223} 90 11 22 33"
        commercial1 = await create_user_in_db(
            session, commercial1_id, commercial1_phone, "commercial1@example.com", "Commercial 1", 
            "agent", country_code=country, agency_id=agency1_id
        )

        commercial2_id = uuid4()
        commercial2_phone = f"+{228 if country == 'tg' else 227 if country == 'ne' else 223} 90 11 22 34"
        commercial2 = await create_user_in_db(
            session, commercial2_id, commercial2_phone, "commercial2@example.com", "Commercial 2", 
            "agent", country_code=country, agency_id=agency2_id
        )

        # Un superviseur par agence
        supervisor1_id = uuid4()
        supervisor1_phone = f"+{228 if country == 'tg' else 227 if country == 'ne' else 223} 90 00 33 44"
        supervisor1 = await create_user_in_db(
            session, supervisor1_id, supervisor1_phone, "supervisor1@example.com", "Supervisor 1", 
            "superviseur", country_code=country, agency_id=agency1_id
        )

        supervisor2_id = uuid4()
        supervisor2_phone = f"+{228 if country == 'tg' else 227 if country == 'ne' else 223} 90 00 33 45"
        supervisor2 = await create_user_in_db(
            session, supervisor2_id, supervisor2_phone, "supervisor2@example.com", "Supervisor 2", 
            "superviseur", country_code=country, agency_id=agency2_id
        )

        # Un utilisateur client rattaché à son dossier
        client_user_id = uuid4()
        client_user_phone = f"+{228 if country == 'tg' else 227 if country == 'ne' else 223} 90 12 34 56"
        client_user = await create_user_in_db(
            session, client_user_id, client_user_phone, "client@example.com", "Client Test", 
            "client", country_code=country, agency_id=agency1_id
        )

        # Client rattaché à ce client utilisateur
        client_self_id = uuid4()
        client_self = await create_client_in_db(
            session, client_self_id, "CLI000001", "Kouassi", "Aho", client_user_phone, 
            commercial1_id, agency1_id
        )
        await create_client_card_in_db(session, client_self_id, "CARD000001")
        await create_ledger_entry_in_db(session, client_self_id, "credit", 1000, "Test")

        # Deux clients rattachés à des commerciaux différents
        client1_id = uuid4()
        client1_phone = f"+{228 if country == 'tg' else 227 if country == 'ne' else 223} 90 12 34 57"
        client1 = await create_client_in_db(
            session, client1_id, "CLI000002", "Kouassi", "Aho", client1_phone, 
            commercial1_id, agency1_id
        )

        client2_id = uuid4()
        client2_phone = f"+{228 if country == 'tg' else 227 if country == 'ne' else 223} 90 12 34 58"
        client2 = await create_client_in_db(
            session, client2_id, "CLI000003", "Koffi", "Kouame", client2_phone, 
            commercial2_id, agency2_id
        )

        # Clients à valider dans chaque agence
        client_to_validate1_id = uuid4()
        client_to_validate1_phone = f"+{228 if country == 'tg' else 227 if country == 'ne' else 223} 90 12 34 59"
        client_to_validate1 = await create_client_in_db(
            session, client_to_validate1_id, "CLI000004", "Test", "Client1", client_to_validate1_phone, 
            commercial1_id, agency1_id, status="a_valider"
        )

        client_to_validate2_id = uuid4()
        client_to_validate2_phone = f"+{228 if country == 'tg' else 227 if country == 'ne' else 223} 90 12 34 60"
        client_to_validate2 = await create_client_in_db(
            session, client_to_validate2_id, "CLI000005", "Test", "Client2", client_to_validate2_phone, 
            commercial2_id, agency2_id, status="a_valider"
        )

        await session.commit()

        return {
            "country": country,
            "agency1_id": agency1_id,
            "agency2_id": agency2_id,
            "commercial1_id": commercial1_id,
            "commercial1_phone": commercial1_phone,
            "commercial2_id": commercial2_id,
            "commercial2_phone": commercial2_phone,
            "supervisor1_id": supervisor1_id,
            "supervisor1_phone": supervisor1_phone,
            "supervisor2_id": supervisor2_id,
            "supervisor2_phone": supervisor2_phone,
            "client_user_id": client_user_id,
            "client_user_phone": client_user_phone,
            "client_self_id": client_self_id,
            "client1_id": client1_id,
            "client2_id": client2_id,
            "client_to_validate1_id": client_to_validate1_id,
            "client_to_validate2_id": client_to_validate2_id,
        }


async def get_auth_token_for_user(phone: str, password: str = "password") -> dict[str, str]:
    """Génère un jeton d'authentification en utilisant la vraie fonction login du projet.
    
    Utilise la même convention que les tests existants : le pays est déduit du numéro de téléphone
    par la fonction login elle-même (via _candidate_countries et country_from_phone).
    """
    result = await login(phone, password, country=None, device_id="test-device", ip="127.0.0.1")
    return {"Authorization": f"Bearer {result['access_token']}"}
