"""Module REC · Relances et recouvrement : tests unitaires."""
import pytest
from uuid import uuid7

from .conftest import API


@pytest.fixture(scope="function")
async def rec_headers(client, headers):
    """En-têtes d'authentification pour les tests REC (admin)."""
    return await headers("admin")


# ── Règles de relance ────────────────────────────────────────────────────────────────

async def test_create_reminder_rule(client, rec_headers):
    """Création d'une règle de relance."""
    rule_data = {
        "nom": "Relance J+7",
        "decalage_jours": 7,
        "canal": "sms",
        "template_id": str(uuid7()),
        "actif": True,
    }
    r = await client.post(f"{API}/rec/reminder-rules", headers=rec_headers, json=rule_data)
    assert r.status_code == 201, r.text
    data = r.json()
    assert data["nom"] == "Relance J+7"
    assert data["decalage_jours"] == 7
    assert data["canal"] == "sms"


async def test_list_reminder_rules(client, rec_headers):
    """Liste des règles de relance."""
    r = await client.get(f"{API}/rec/reminder-rules", headers=rec_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


async def test_get_reminder_rule(client, rec_headers):
    """Récupération d'une règle de relance."""
    # Créer une règle
    rule_data = {
        "nom": "Relance J+14",
        "decalage_jours": 14,
        "canal": "whatsapp",
        "template_id": str(uuid7()),
        "actif": True,
    }
    create_r = await client.post(f"{API}/rec/reminder-rules", headers=rec_headers, json=rule_data)
    rule_id = create_r.json()["id"]
    
    # Récupérer la règle
    r = await client.get(f"{API}/rec/reminder-rules/{rule_id}", headers=rec_headers)
    assert r.status_code == 200, r.text
    assert r.json()["id"] == rule_id


async def test_update_reminder_rule(client, rec_headers):
    """Mise à jour d'une règle de relance."""
    # Créer une règle
    rule_data = {
        "nom": "Relance J+30",
        "decalage_jours": 30,
        "canal": "email",
        "template_id": str(uuid7()),
        "actif": True,
    }
    create_r = await client.post(f"{API}/rec/reminder-rules", headers=rec_headers, json=rule_data)
    rule_id = create_r.json()["id"]
    
    # Mettre à jour
    update_data = {"nom": "Relance J+30 modifiée", "actif": False}
    r = await client.patch(f"{API}/rec/reminder-rules/{rule_id}", headers=rec_headers, json=update_data)
    assert r.status_code == 200, r.text
    assert r.json()["nom"] == "Relance J+30 modifiée"
    assert r.json()["actif"] is False


async def test_delete_reminder_rule(client, rec_headers):
    """Suppression d'une règle de relance."""
    # Créer une règle
    rule_data = {
        "nom": "Relance à supprimer",
        "decalage_jours": 5,
        "canal": "sms",
        "template_id": str(uuid7()),
        "actif": True,
    }
    create_r = await client.post(f"{API}/rec/reminder-rules", headers=rec_headers, json=rule_data)
    rule_id = create_r.json()["id"]
    
    # Supprimer
    r = await client.delete(f"{API}/rec/reminder-rules/{rule_id}", headers=rec_headers)
    assert r.status_code == 200, r.text


# ── Cas de retard ─────────────────────────────────────────────────────────────────────

async def test_create_overdue_case(client, rec_headers):
    """Création d'un cas de retard."""
    case_data = {
        "installment_id": str(uuid7()),
        "sale_id": str(uuid7()),
        "client_id": str(uuid7()),
        "jours_retard": 15,
        "statut": "ouvert",
        "agent_id": str(uuid7()),
    }
    r = await client.post(f"{API}/rec/overdue-cases", headers=rec_headers, json=case_data)
    assert r.status_code == 201, r.text
    assert r.json()["jours_retard"] == 15
    assert r.json()["statut"] == "ouvert"


async def test_list_overdue_cases(client, rec_headers):
    """Liste des cas de retard."""
    r = await client.get(f"{API}/rec/overdue-cases", headers=rec_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


async def test_update_overdue_case(client, rec_headers):
    """Mise à jour d'un cas de retard."""
    # Créer un cas
    case_data = {
        "installment_id": str(uuid7()),
        "sale_id": str(uuid7()),
        "client_id": str(uuid7()),
        "jours_retard": 10,
        "statut": "ouvert",
        "agent_id": str(uuid7()),
    }
    create_r = await client.post(f"{API}/rec/overdue-cases", headers=rec_headers, json=case_data)
    case_id = create_r.json()["id"]
    
    # Mettre à jour
    update_data = {"statut": "promesse"}
    r = await client.patch(f"{API}/rec/overdue-cases/{case_id}", headers=rec_headers, json=update_data)
    assert r.status_code == 200, r.text
    assert r.json()["statut"] == "promesse"


# ── Promesses de paiement ───────────────────────────────────────────────────────────────

async def test_create_payment_promise(client, rec_headers):
    """Création d'une promesse de paiement."""
    # Créer un cas de retard d'abord
    case_data = {
        "installment_id": str(uuid7()),
        "sale_id": str(uuid7()),
        "client_id": str(uuid7()),
        "jours_retard": 20,
        "statut": "ouvert",
        "agent_id": str(uuid7()),
    }
    case_r = await client.post(f"{API}/rec/overdue-cases", headers=rec_headers, json=case_data)
    case_id = case_r.json()["id"]
    
    # Créer une promesse
    promise_data = {
        "case_id": case_id,
        "date_promise": "2024-02-01",
        "montant": 50000,
        "statut": "en_attente",
        "note": "Promesse client",
    }
    r = await client.post(f"{API}/rec/payment-promises", headers=rec_headers, json=promise_data)
    assert r.status_code == 201, r.text


async def test_update_payment_promise(client, rec_headers):
    """Mise à jour d'une promesse de paiement."""
    # Créer un cas et une promesse
    case_data = {
        "installment_id": str(uuid7()),
        "sale_id": str(uuid7()),
        "client_id": str(uuid7()),
        "jours_retard": 25,
        "statut": "ouvert",
        "agent_id": str(uuid7()),
    }
    case_r = await client.post(f"{API}/rec/overdue-cases", headers=rec_headers, json=case_data)
    case_id = case_r.json()["id"]
    
    promise_data = {
        "case_id": case_id,
        "date_promise": "2024-02-15",
        "montant": 30000,
        "statut": "en_attente",
    }
    promise_r = await client.post(f"{API}/rec/payment-promises", headers=rec_headers, json=promise_data)
    promise_id = promise_r.json()["id"]
    
    # Mettre à jour
    update_data = {"statut": "tenue"}
    r = await client.patch(f"{API}/rec/payment-promises/{promise_id}", headers=rec_headers, json=update_data)
    assert r.status_code == 200, r.text
    assert r.json()["statut"] == "tenue"


# ── Pénalités ────────────────────────────────────────────────────────────────────────

async def test_create_penalty(client, rec_headers):
    """Création d'une pénalité."""
    penalty_data = {
        "installment_id": str(uuid7()),
        "periode": "2024-01",
        "regle": {"taux": 0.05, "type": "fixe"},
        "montant": 2500,
    }
    r = await client.post(f"{API}/rec/penalties", headers=rec_headers, json=penalty_data)
    assert r.status_code == 201, r.text
    assert r.json()["montant"] == 2500


async def test_list_penalties(client, rec_headers):
    """Liste des pénalités d'une échéance."""
    installment_id = str(uuid7())
    r = await client.get(f"{API}/rec/penalties", headers=rec_headers, params={"installment_id": installment_id})
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Réclamations ─────────────────────────────────────────────────────────────────────

async def test_create_claim(client, rec_headers):
    """Création d'une réclamation."""
    claim_data = {
        "client_id": str(uuid7()),
        "sale_id": str(uuid7()),
        "objet": "Produit non conforme",
        "statut": "ouverte",
        "canal": "whatsapp",
        "responsable_id": str(uuid7()),
    }
    r = await client.post(f"{API}/rec/claims", headers=rec_headers, json=claim_data)
    assert r.status_code == 201, r.text
    assert r.json()["objet"] == "Produit non conforme"


async def test_list_claims(client, rec_headers):
    """Liste des réclamations."""
    r = await client.get(f"{API}/rec/claims", headers=rec_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


async def test_update_claim(client, rec_headers):
    """Mise à jour d'une réclamation."""
    # Créer une réclamation
    claim_data = {
        "client_id": str(uuid7()),
        "sale_id": str(uuid7()),
        "objet": "Erreur de facturation",
        "statut": "ouverte",
        "canal": "email",
        "responsable_id": str(uuid7()),
    }
    create_r = await client.post(f"{API}/rec/claims", headers=rec_headers, json=claim_data)
    claim_id = create_r.json()["id"]
    
    # Mettre à jour
    update_data = {"statut": "en_cours"}
    r = await client.patch(f"{API}/rec/claims/{claim_id}", headers=rec_headers, json=update_data)
    assert r.status_code == 200, r.text
    assert r.json()["statut"] == "en_cours"


# ── Événements de réclamation ─────────────────────────────────────────────────────────

async def test_create_claim_event(client, rec_headers):
    """Création d'un événement sur une réclamation."""
    # Créer une réclamation
    claim_data = {
        "client_id": str(uuid7()),
        "sale_id": str(uuid7()),
        "objet": "Demande de remboursement",
        "statut": "ouverte",
        "canal": "email",
        "responsable_id": str(uuid7()),
    }
    claim_r = await client.post(f"{API}/rec/claims", headers=rec_headers, json=claim_data)
    claim_id = claim_r.json()["id"]
    
    # Créer un événement
    event_data = {
        "claim_id": claim_id,
        "auteur_id": str(uuid7()),
        "type": "commentaire",
        "texte": "Client contacté, enquête en cours",
    }
    r = await client.post(f"{API}/rec/claim-events", headers=rec_headers, json=event_data)
    assert r.status_code == 201, r.text


async def test_list_claim_events(client, rec_headers):
    """Liste des événements d'une réclamation."""
    # Créer une réclamation et un événement
    claim_data = {
        "client_id": str(uuid7()),
        "sale_id": str(uuid7()),
        "objet": "Litige",
        "statut": "ouverte",
        "canal": "whatsapp",
        "responsable_id": str(uuid7()),
    }
    claim_r = await client.post(f"{API}/rec/claims", headers=rec_headers, json=claim_data)
    claim_id = claim_r.json()["id"]
    
    event_data = {
        "claim_id": claim_id,
        "auteur_id": str(uuid7()),
        "type": "action",
        "texte": "Ouverture du dossier",
    }
    await client.post(f"{API}/rec/claim-events", headers=rec_headers, json=event_data)
    
    # Lister les événements
    r = await client.get(f"{API}/rec/claim-events", headers=rec_headers, params={"claim_id": claim_id})
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)
