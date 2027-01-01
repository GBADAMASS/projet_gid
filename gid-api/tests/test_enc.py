"""Tests pour le module ENC (Encaissement et preuve de paiement)."""
import pytest
from httpx import AsyncClient


async def _client_id(client: AsyncClient, headers) -> str:
    """Identifiant du compte client de démonstration (le versement référence un utilisateur existant)."""
    r = await client.get("/api/v1/auth/me", headers=await headers("client"))
    return r.json()["user"]["id"]


@pytest.mark.asyncio
async def test_create_payment_requires_permission(client: AsyncClient, headers):
    """Test que la création de paiement nécessite la permission enc.payments.create."""
    # Client sans permission
    h = await headers("client")
    r = await client.post(
        "/api/v1/enc/payments",
        headers=h,
        json={
            "client_id": await _client_id(client, headers),
            "amount": 5000,
            "mode": "cash",
            "country_code": "TG",
        }
    )
    assert r.status_code == 403  # Forbidden


@pytest.mark.asyncio
async def test_create_payment_success(client: AsyncClient, headers):
    """Test la création réussie d'un paiement."""
    h = await headers("agent")
    r = await client.post(
        "/api/v1/enc/payments",
        headers=h,
        json={
            "client_id": await _client_id(client, headers),
            "amount": 5000,
            "mode": "cash",
            "country_code": "TG",
        }
    )
    assert r.status_code == 201
    data = r.json()
    assert data["status"] == "declared"
    assert data["amount"] == 5000
    assert data["mode"] == "cash"


@pytest.mark.asyncio
async def test_list_payments_requires_permission(client: AsyncClient, headers):
    """Test que la liste des paiements nécessite la permission enc.payments.view."""
    h = await headers("client")
    r = await client.get("/api/v1/enc/payments?client_id=00000000-0000-0000-0000-000000000001", headers=h)
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_validate_payment_requires_permission(client: AsyncClient, headers):
    """Test que la validation nécessite la permission enc.payments.validate."""
    h = await headers("agent")
    # D'abord créer un paiement
    r = await client.post(
        "/api/v1/enc/payments",
        headers=h,
        json={
            "client_id": await _client_id(client, headers),
            "amount": 5000,
            "mode": "cash",
            "country_code": "TG",
        }
    )
    payment_id = r.json()["id"]

    # Essayer de valider avec un agent (sans permission validate)
    r = await client.post(f"/api/v1/enc/payments/{payment_id}/validate", headers=h)
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_validate_payment_success(client: AsyncClient, headers):
    """Test la validation réussie d'un paiement (circuit 3 personnes)."""
    h = await headers("agent")
    # Créer un paiement
    r = await client.post(
        "/api/v1/enc/payments",
        headers=h,
        json={
            "client_id": await _client_id(client, headers),
            "amount": 5000,
            "mode": "cash",
            "country_code": "TG",
        }
    )
    payment_id = r.json()["id"]

    # Valider avec un comptable (validation comptable -> pending_validation)
    h_cpt = await headers("comptable")
    r = await client.post(
        f"/api/v1/enc/payments/{payment_id}/validate",
        headers=h_cpt,
        json={"reason": "Validation comptable"}
    )
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "pending_validation"
    assert data["receipt_number"] is None

    # Approbation finale avec un superviseur (supervision -> validated)
    h_sup = await headers("superviseur")
    r = await client.post(
        f"/api/v1/enc/payments/{payment_id}/approve-final",
        headers=h_sup,
        json={"reason": "Approbation finale"}
    )
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "validated"
    assert data["receipt_number"] is not None


@pytest.mark.asyncio
async def test_reject_payment_requires_permission(client: AsyncClient, headers):
    """Test que le rejet nécessite la permission enc.payments.validate."""
    h = await headers("agent")
    # Créer un paiement
    r = await client.post(
        "/api/v1/enc/payments",
        headers=h,
        json={
            "client_id": await _client_id(client, headers),
            "amount": 5000,
            "mode": "cash",
            "country_code": "TG",
        }
    )
    payment_id = r.json()["id"]

    # Essayer de rejeter avec un agent (sans permission validate)
    r = await client.post(
        f"/api/v1/enc/payments/{payment_id}/reject",
        headers=h,
        json={"reason": "Montant incorrect"}
    )
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_reject_payment_success(client: AsyncClient, headers):
    """Test le rejet réussi d'un paiement."""
    h = await headers("agent")
    # Créer un paiement
    r = await client.post(
        "/api/v1/enc/payments",
        headers=h,
        json={
            "client_id": await _client_id(client, headers),
            "amount": 5000,
            "mode": "cash",
            "country_code": "TG",
        }
    )
    payment_id = r.json()["id"]

    # Rejeter avec un superviseur
    h_sup = await headers("superviseur")
    r = await client.post(
        f"/api/v1/enc/payments/{payment_id}/reject",
        headers=h_sup,
        json={"reason": "Montant incorrect"}
    )
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "rejected"
    assert data["rejection_reason"] == "Montant incorrect"


@pytest.mark.asyncio
async def test_get_payment_requires_permission(client: AsyncClient, headers):
    """Test que la lecture d'un paiement nécessite la permission enc.payments.view."""
    h = await headers("client")
    r = await client.get("/api/v1/enc/payments/00000000-0000-0000-0000-000000000001", headers=h)
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_approve_final_imputes_vte_installment(client: AsyncClient, headers):
    """L'approbation finale impute le versement sur l'échéance VTE, dans la même transaction (sans HTTP)."""
    h_admin = await headers("admin")
    r = await client.post("/api/v1/payment-plans", headers=h_admin, json={
        "name": "ENC→VTE", "installment_count": 1, "fee_percent": 0, "frequency": "mensuelle", "country_code": "TG",
    })
    assert r.status_code == 201, r.text
    r = await client.post("/api/v1/contracts", headers=await headers("agent"), json={
        "payment_plan_id": r.json()["id"], "client_id": "11111111-1111-4111-8111-111111111111",
        "client_name": "Client ENC", "dossier": "DOS-ENC", "country_code": "TG", "purchase_id": 1,
        "product_name": "Téléphone", "principal_amount": 20000, "fee_percent": 0,
        "installment_count": 1, "frequency": "mensuelle",
    })
    assert r.status_code == 201, r.text
    contract = r.json()
    r = await client.post("/api/v1/installments", headers=h_admin, json={
        "contract_id": contract["id"], "number": 98, "due_date": "2027-02-01", "amount": 10000,
    })
    assert r.status_code == 201, r.text
    installment = r.json()

    h_agent = await headers("agent")
    r = await client.post("/api/v1/enc/payments", headers=h_agent, json={
        "client_id": await _client_id(client, headers), "sale_id": contract["id"],
        "installment_id": installment["id"], "amount": 4000, "mode": "cash", "country_code": "TG",
    })
    assert r.status_code == 201, r.text
    payment_id = r.json()["id"]
    r = await client.post(f"/api/v1/enc/payments/{payment_id}/validate", headers=await headers("comptable"),
                          json={"reason": "Validation comptable"})
    assert r.status_code == 200, r.text
    r = await client.post(f"/api/v1/enc/payments/{payment_id}/approve-final", headers=await headers("superviseur"),
                          json={"reason": "Approbation finale"})
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "validated"

    r = await client.get(f"/api/v1/contracts/{contract['id']}", headers=h_admin)
    assert r.status_code == 200, r.text
    assert r.json()["paid_amount"] == contract["paid_amount"] + 4000


@pytest.mark.asyncio
async def test_approve_final_closes_rec_overdue_case(client: AsyncClient, headers):
    """ENC → VTE → REC : le versement qui solde une échéance en retard clôt son dossier de recouvrement."""
    h_admin = await headers("admin")
    r = await client.post("/api/v1/payment-plans", headers=h_admin, json={
        "name": "ENC→REC", "installment_count": 1, "fee_percent": 0, "frequency": "mensuelle", "country_code": "TG",
    })
    r = await client.post("/api/v1/contracts", headers=await headers("agent"), json={
        "payment_plan_id": r.json()["id"], "client_id": "11111111-1111-4111-8111-111111111111",
        "client_name": "Client REC", "dossier": "DOS-REC", "country_code": "TG", "purchase_id": 1,
        "product_name": "Téléviseur", "principal_amount": 10000, "fee_percent": 0,
        "installment_count": 1, "frequency": "mensuelle",
    })
    contract = r.json()
    r = await client.post("/api/v1/installments", headers=h_admin, json={
        "contract_id": contract["id"], "number": 97, "due_date": "2026-11-01", "amount": 10000,
    })
    assert r.status_code == 201, r.text
    installment = r.json()

    # Détection du retard (ce que fait la tâche quotidienne)
    r = await client.post(f"/api/v1/rec/integrations/detect-overdue?installmentId={installment['id']}",
                          headers=h_admin)
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "detected"
    case_id = r.json()["case_id"]

    r = await client.post("/api/v1/enc/payments", headers=await headers("agent"), json={
        "client_id": await _client_id(client, headers), "sale_id": contract["id"],
        "installment_id": installment["id"], "amount": 10000, "mode": "cash", "country_code": "TG",
    })
    payment_id = r.json()["id"]
    await client.post(f"/api/v1/enc/payments/{payment_id}/validate", headers=await headers("comptable"),
                      json={"reason": "Validation comptable"})
    r = await client.post(f"/api/v1/enc/payments/{payment_id}/approve-final", headers=await headers("superviseur"),
                          json={"reason": "Approbation finale"})
    assert r.status_code == 200, r.text

    r = await client.get(f"/api/v1/rec/overdue-cases/{case_id}", headers=h_admin)
    assert r.status_code == 200, r.text
    assert r.json()["statut"] == "solde"
