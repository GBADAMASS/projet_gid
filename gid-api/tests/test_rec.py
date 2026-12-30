"""Tests pour le module REC (Relances et recouvrement)."""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_create_reminder_rule_requires_permission(client: AsyncClient, headers):
    """Test que la création de règle de relance nécessite la permission rec.reminder_rules.create."""
    h = await headers("agent")
    r = await client.post(
        "/api/v1/rec/reminder-rules",
        headers=h,
        json={
            "nom": "Règle test",
            "decalage_jours": 7,
            "canal": "SMS",
            "template_id": "00000000-0000-0000-0000-000000000001",
            "actif": True,
        }
    )
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_create_reminder_rule_success(client: AsyncClient, headers):
    """Test la création réussie d'une règle de relance."""
    h = await headers("admin")
    r = await client.post(
        "/api/v1/rec/reminder-rules",
        headers=h,
        json={
            "nom": "Règle test",
            "decalage_jours": 7,
            "canal": "SMS",
            "template_id": "00000000-0000-0000-0000-000000000001",
            "actif": True,
        }
    )
    assert r.status_code == 201
    data = r.json()
    assert data["nom"] == "Règle test"
    assert data["decalage_jours"] == 7


@pytest.mark.asyncio
async def test_list_reminder_rules_requires_permission(client: AsyncClient, headers):
    """Test que la liste des règles nécessite la permission rec.reminder_rules.view."""
    h = await headers("client")
    r = await client.get("/api/v1/rec/reminder-rules", headers=h)
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_create_overdue_case_requires_permission(client: AsyncClient, headers):
    """Test que la création de cas de retard nécessite la permission rec.overdue_cases.create."""
    h = await headers("client")
    r = await client.post(
        "/api/v1/rec/overdue-cases",
        headers=h,
        json={
            "client_id": "00000000-0000-0000-0000-000000000001",
            "sale_id": "00000000-0000-0000-0000-000000000001",
            "amount_due": 5000,
            "days_overdue": 15,
        }
    )
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_create_payment_promise_requires_permission(client: AsyncClient, headers):
    """Test que la création de promesse nécessite la permission rec.payment_promises.create."""
    h = await headers("client")
    r = await client.post(
        "/api/v1/rec/payment-promises",
        headers=h,
        json={
            "overdue_case_id": "00000000-0000-0000-0000-000000000001",
            "promised_amount": 5000,
            "promised_date": "2026-12-31",
        }
    )
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_create_penalty_requires_permission(client: AsyncClient, headers):
    """Test que la création de pénalité nécessite la permission rec.penalties.create."""
    h = await headers("agent")
    r = await client.post(
        "/api/v1/rec/penalties",
        headers=h,
        json={
            "overdue_case_id": "00000000-0000-0000-0000-000000000001",
            "amount": 500,
            "reason": "Retard excessif",
        }
    )
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_create_claim_requires_permission(client: AsyncClient, headers):
    """Test que la création de réclamation nécessite la permission rec.claims.create."""
    h = await headers("client")
    r = await client.post(
        "/api/v1/rec/claims",
        headers=h,
        json={
            "client_id": "00000000-0000-0000-0000-000000000001",
            "type": "product_defect",
            "description": "Produit défectueux",
        }
    )
    assert r.status_code == 403
