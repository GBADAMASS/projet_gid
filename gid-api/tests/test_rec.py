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
            "canal": "sms",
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
            "canal": "sms",
            "template_id": "00000000-0000-0000-0000-000000000001",
            "actif": True,
        }
    )
    assert r.status_code == 201
    data = r.json()
    assert data["nom"] == "Règle test"
    assert data["decalageJours"] == 7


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


@pytest.mark.asyncio
async def test_list_routes_return_pages(client: AsyncClient, headers):
    """Les listes REC renvoient une page (items/total…) en camelCase, filtres compris."""
    h = await headers("superviseur")
    any_id = "0190a000-0000-7000-8000-000000000000"
    for path in (
        "/api/v1/rec/reminder-rules",
        "/api/v1/rec/overdue-cases",
        f"/api/v1/rec/overdue-cases?clientId={any_id}&statut=ouvert",
        "/api/v1/rec/payment-promises",
        f"/api/v1/rec/payment-promises?caseId={any_id}&statut=en_attente",
        "/api/v1/rec/penalties?installmentId=1",
        f"/api/v1/rec/claims?clientId={any_id}",
    ):
        r = await client.get(path, headers=h)
        assert r.status_code == 200, (path, r.text)
        body = r.json()
        assert set(body) == {"items", "total", "page", "size", "pages"}, path


@pytest.mark.asyncio
async def test_overdue_case_list_serialises_camel_case(client: AsyncClient, headers, session):
    """Un dossier de retard listé expose les champs attendus par le front (types/rec.ts)."""
    import datetime as dt

    from sqlalchemy import delete

    from app.modules.rec.integration import RecIntegrationService
    from app.modules.rec.models import OverdueCase
    from app.modules.vte.models import Installment, InstallmentContract, PaymentPlanConfig
    from tests.test_integration import _vte_installment

    contract, inst = await _vte_installment(session, dt.date.today() - dt.timedelta(days=5))
    case = await RecIntegrationService.detect_overdue_case(session, inst.id)
    await session.commit()  # l'API lit avec sa propre session
    try:
        r = await client.get(f"/api/v1/rec/overdue-cases?clientId={case.client_id}",
                             headers=await headers("superviseur"))
        assert r.status_code == 200, r.text
        item = next(i for i in r.json()["items"] if i["id"] == str(case.id))
        assert {"installmentId", "saleId", "clientId", "joursRetard", "statut", "agentId", "ouvertLe"} <= set(item)
        assert item["installmentId"] == inst.id and item["saleId"] == contract.id and item["statut"] == "ouvert"
    finally:  # nettoyage : la donnée a été validée pour être vue par l'API
        plan_id = contract.payment_plan_id
        await session.execute(delete(OverdueCase).where(OverdueCase.id == case.id))
        await session.execute(delete(Installment).where(Installment.id == inst.id))
        await session.execute(delete(InstallmentContract).where(InstallmentContract.id == contract.id))
        await session.execute(delete(PaymentPlanConfig).where(PaymentPlanConfig.id == plan_id))
        await session.commit()
