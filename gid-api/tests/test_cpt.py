"""Tests pour le module CPT (Comptabilité complète)."""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_create_account_requires_permission(client: AsyncClient, headers):
    """Test que la création de compte nécessite la permission cpt.accounts.create."""
    h = await headers("agent")
    r = await client.post(
        "/api/v1/cpt/accounts",
        headers=h,
        json={
            "code": "401000",
            "libelle": "Ventes",
            "type": "produit",
        }
    )
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_create_account_success(client: AsyncClient, headers):
    """Test la création réussie d'un compte."""
    h = await headers("comptable")
    r = await client.post(
        "/api/v1/cpt/accounts",
        headers=h,
        json={
            "code": "401000",
            "libelle": "Ventes",
            "type": "produit",
        }
    )
    assert r.status_code == 201
    data = r.json()
    assert data["code"] == "401000"
    assert data["libelle"] == "Ventes"


@pytest.mark.asyncio
async def test_list_accounts_requires_permission(client: AsyncClient, headers):
    """Test que la liste des comptes nécessite la permission cpt.accounts.view."""
    h = await headers("client")
    r = await client.get("/api/v1/cpt/accounts", headers=h)
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_create_journal_requires_permission(client: AsyncClient, headers):
    """Test que la création de journal nécessite la permission cpt.journals.create."""
    h = await headers("agent")
    r = await client.post(
        "/api/v1/cpt/journals",
        headers=h,
        json={
            "code": "ACH",
            "nom": "Achats",
            "type": "achat",
        }
    )
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_create_invoice_requires_permission(client: AsyncClient, headers):
    """Test que la création de facture nécessite la permission cpt.invoices.create."""
    h = await headers("agent")
    r = await client.post(
        "/api/v1/cpt/invoices",
        headers=h,
        json={
            "partner_id": "00000000-0000-0000-0000-000000000001",
            "type": "client",
            "date_facture": "2026-12-24",
            "total_ttc": 50000,
        }
    )
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_create_move_requires_permission(client: AsyncClient, headers):
    """Test que la création d'écriture nécessite la permission cpt.moves.create."""
    h = await headers("agent")
    r = await client.post(
        "/api/v1/cpt/moves",
        headers=h,
        json={
            "journal_id": "00000000-0000-0000-0000-000000000001",
            "period_id": "00000000-0000-0000-0000-000000000001",
            "date_comptable": "2026-12-24",
            "libelle": "Test",
        }
    )
    assert r.status_code == 403
