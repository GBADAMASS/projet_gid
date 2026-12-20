"""Module ENC · Encaissement et preuve de paiement : tests unitaires."""
import pytest
from uuid import uuid7

from app.db.session import databases

from .conftest import API, login


@pytest.fixture(scope="function")
async def enc_headers(client, headers):
    """En-têtes d'authentification pour les tests ENC (admin)."""
    return await headers("admin")


# ── Paiements ────────────────────────────────────────────────────────────────────────

async def test_create_payment(client, enc_headers):
    """Création d'un versement."""
    payment_data = {
        "client_id": str(uuid7()),
        "sale_id": str(uuid7()),
        "installment_id": str(uuid7()),
        "amount": 50000,
        "mode": "cash",
        "commercial_id": str(uuid7()),
        "device_id": str(uuid7()),
        "gps_latitude": "6.1733",
        "gps_longitude": "1.2333",
        "receipt_number": "REC-001",
    }
    r = await client.post(f"{API}/enc/payments", headers=enc_headers, json=payment_data)
    assert r.status_code == 201, r.text
    data = r.json()
    assert data["amount"] == 50000
    assert data["mode"] == "cash"
    assert data["status"] == "declared"


async def test_list_payments(client, enc_headers):
    """Liste des paiements."""
    r = await client.get(f"{API}/enc/payments", headers=enc_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


async def test_get_payment(client, enc_headers):
    """Récupération d'un paiement."""
    # D'abord créer un paiement
    payment_data = {
        "client_id": str(uuid7()),
        "sale_id": str(uuid7()),
        "installment_id": str(uuid7()),
        "amount": 30000,
        "mode": "cash",
        "commercial_id": str(uuid7()),
        "device_id": str(uuid7()),
    }
    create_r = await client.post(f"{API}/enc/payments", headers=enc_headers, json=payment_data)
    payment_id = create_r.json()["id"]
    
    # Récupérer le paiement
    r = await client.get(f"{API}/enc/payments/{payment_id}", headers=enc_headers)
    assert r.status_code == 200, r.text
    assert r.json()["id"] == payment_id


async def test_validate_payment(client, enc_headers):
    """Validation d'un versement."""
    # Créer un paiement
    payment_data = {
        "client_id": str(uuid7()),
        "sale_id": str(uuid7()),
        "installment_id": str(uuid7()),
        "amount": 25000,
        "mode": "cash",
        "commercial_id": str(uuid7()),
        "device_id": str(uuid7()),
    }
    create_r = await client.post(f"{API}/enc/payments", headers=enc_headers, json=payment_data)
    payment_id = create_r.json()["id"]
    
    # Valider le paiement
    r = await client.post(f"{API}/enc/payments/{payment_id}/validate", headers=enc_headers)
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "validated"


async def test_reject_payment(client, enc_headers):
    """Rejet d'un versement."""
    # Créer un paiement
    payment_data = {
        "client_id": str(uuid7()),
        "sale_id": str(uuid7()),
        "installment_id": str(uuid7()),
        "amount": 15000,
        "mode": "cash",
        "commercial_id": str(uuid7()),
        "device_id": str(uuid7()),
    }
    create_r = await client.post(f"{API}/enc/payments", headers=enc_headers, json=payment_data)
    payment_id = create_r.json()["id"]
    
    # Rejeter le paiement
    r = await client.post(f"{API}/enc/payments/{payment_id}/reject", headers=enc_headers, 
                         json={"rejection_reason": "Preuve insuffisante"})
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "rejected"
    assert r.json()["rejection_reason"] == "Preuve insuffisante"


# ── Preuves de paiement ───────────────────────────────────────────────────────────────

async def test_create_payment_proof(client, enc_headers):
    """Création d'une preuve de paiement."""
    # Créer un paiement d'abord
    payment_data = {
        "client_id": str(uuid7()),
        "sale_id": str(uuid7()),
        "installment_id": str(uuid7()),
        "amount": 10000,
        "mode": "cash",
        "commercial_id": str(uuid7()),
        "device_id": str(uuid7()),
    }
    create_r = await client.post(f"{API}/enc/payments", headers=enc_headers, json=payment_data)
    payment_id = create_r.json()["id"]
    
    # Créer une preuve
    proof_data = {
        "payment_id": payment_id,
        "proof_type": "fingerprint",
        "encrypted_file": "encrypted_data_here",
        "hash": "abc123def456",
    }
    r = await client.post(f"{API}/enc/payment-proofs", headers=enc_headers, json=proof_data)
    assert r.status_code == 201, r.text


# ── Mobile Money ───────────────────────────────────────────────────────────────────────

async def test_initiate_mobile_money(client, enc_headers):
    """Initiation d'un paiement Mobile Money."""
    # Créer un paiement d'abord
    payment_data = {
        "client_id": str(uuid7()),
        "sale_id": str(uuid7()),
        "installment_id": str(uuid7()),
        "amount": 20000,
        "mode": "mobile_money",
        "commercial_id": str(uuid7()),
        "device_id": str(uuid7()),
    }
    create_r = await client.post(f"{API}/enc/payments", headers=enc_headers, json=payment_data)
    payment_id = create_r.json()["id"]
    
    # Initier Mobile Money
    mm_data = {
        "payment_id": payment_id,
        "operator": "T-Money",
        "reference": "TM-123456",
        "amount": 20000,
    }
    r = await client.post(f"{API}/enc/mobile-money/initiate", headers=enc_headers, json=mm_data)
    assert r.status_code == 201, r.text


# ── Reçus ────────────────────────────────────────────────────────────────────────────

async def test_create_receipt(client, enc_headers):
    """Création d'un reçu."""
    # Créer un paiement validé
    payment_data = {
        "client_id": str(uuid7()),
        "sale_id": str(uuid7()),
        "installment_id": str(uuid7()),
        "amount": 35000,
        "mode": "cash",
        "commercial_id": str(uuid7()),
        "device_id": str(uuid7()),
    }
    create_r = await client.post(f"{API}/enc/payments", headers=enc_headers, json=payment_data)
    payment_id = create_r.json()["id"]
    
    # Valider le paiement
    await client.post(f"{API}/enc/payments/{payment_id}/validate", headers=enc_headers)
    
    # Créer un reçu
    receipt_data = {
        "payment_id": payment_id,
        "receipt_number": "REC-2024-001",
        "is_physical": False,
        "sent_via": "sms",
    }
    r = await client.post(f"{API}/enc/receipts", headers=enc_headers, json=receipt_data)
    assert r.status_code == 201, r.text


async def test_get_receipt(client, enc_headers):
    """Récupération d'un reçu."""
    # Créer un paiement et un reçu
    payment_data = {
        "client_id": str(uuid7()),
        "sale_id": str(uuid7()),
        "installment_id": str(uuid7()),
        "amount": 40000,
        "mode": "cash",
        "commercial_id": str(uuid7()),
        "device_id": str(uuid7()),
    }
    create_r = await client.post(f"{API}/enc/payments", headers=enc_headers, json=payment_data)
    payment_id = create_r.json()["id"]
    
    await client.post(f"{API}/enc/payments/{payment_id}/validate", headers=enc_headers)
    
    receipt_data = {
        "payment_id": payment_id,
        "receipt_number": "REC-2024-002",
        "is_physical": True,
    }
    receipt_r = await client.post(f"{API}/enc/receipts", headers=enc_headers, json=receipt_data)
    receipt_id = receipt_r.json()["id"]
    
    # Récupérer le reçu
    r = await client.get(f"{API}/enc/receipts/{receipt_id}", headers=enc_headers)
    assert r.status_code == 200, r.text


# ── QR commerciaux ────────────────────────────────────────────────────────────────────

async def test_create_commercial_qr(client, enc_headers):
    """Génération d'un QR de paiement commercial."""
    qr_data = {
        "commercial_id": str(uuid7()),
    }
    r = await client.post(f"{API}/enc/commercial-qr", headers=enc_headers, json=qr_data)
    assert r.status_code == 201, r.text
    assert "qr_code" in r.json()


async def test_deactivate_commercial_qr(client, enc_headers):
    """Désactivation d'un QR de paiement commercial."""
    # Créer un QR
    qr_data = {"commercial_id": str(uuid7())}
    create_r = await client.post(f"{API}/enc/commercial-qr", headers=enc_headers, json=qr_data)
    qr_id = create_r.json()["id"]
    
    # Désactiver le QR
    r = await client.post(f"{API}/enc/commercial-qr/{qr_id}/deactivate", headers=enc_headers)
    assert r.status_code == 200, r.text
    assert r.json()["is_active"] is False
