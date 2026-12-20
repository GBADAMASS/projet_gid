"""Module CPT · Comptabilité complète : tests unitaires."""
import pytest
from uuid import uuid7

from .conftest import API


@pytest.fixture(scope="function")
async def cpt_headers(client, headers):
    """En-têtes d'authentification pour les tests CPT (comptable)."""
    return await headers("comptable")


# ── Plan comptable (Accounts) ─────────────────────────────────────────────────────────

async def test_create_account(client, cpt_headers):
    """Création d'un compte."""
    account_data = {
        "code": "411000",
        "libelle": "Clients",
        "account_type": "tiers",
        "lettrable": True,
        "devise": "XOF",
        "actif": True,
    }
    r = await client.post(f"{API}/cpt/accounts", headers=cpt_headers, json=account_data)
    assert r.status_code == 201, r.text
    assert r.json()["code"] == "411000"
    assert r.json()["libelle"] == "Clients"


async def test_list_accounts(client, cpt_headers):
    """Liste des comptes."""
    r = await client.get(f"{API}/cpt/accounts", headers=cpt_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


async def test_update_account(client, cpt_headers):
    """Mise à jour d'un compte."""
    # Créer un compte
    account_data = {
        "code": "512000",
        "libelle": "Banque",
        "account_type": "banque",
        "lettrable": True,
        "actif": True,
    }
    create_r = await client.post(f"{API}/cpt/accounts", headers=cpt_headers, json=account_data)
    account_id = create_r.json()["id"]
    
    # Mettre à jour
    update_data = {"libelle": "Banque principale"}
    r = await client.patch(f"{API}/cpt/accounts/{account_id}", headers=cpt_headers, json=update_data)
    assert r.status_code == 200, r.text
    assert r.json()["libelle"] == "Banque principale"


async def test_delete_account(client, cpt_headers):
    """Suppression d'un compte."""
    # Créer un compte
    account_data = {
        "code": "999999",
        "libelle": "Compte test",
        "account_type": "autre",
        "actif": True,
    }
    create_r = await client.post(f"{API}/cpt/accounts", headers=cpt_headers, json=account_data)
    account_id = create_r.json()["id"]
    
    # Supprimer
    r = await client.delete(f"{API}/cpt/accounts/{account_id}", headers=cpt_headers)
    assert r.status_code == 200, r.text


# ── Journaux comptables (Journals) ──────────────────────────────────────────────────────

async def test_create_journal(client, cpt_headers):
    """Création d'un journal."""
    journal_data = {
        "code": "VT",
        "nom": "Journal des ventes",
        "journal_type": "vente",
    }
    r = await client.post(f"{API}/cpt/journals", headers=cpt_headers, json=journal_data)
    assert r.status_code == 201, r.text
    assert r.json()["code"] == "VT"


async def test_list_journals(client, cpt_headers):
    """Liste des journaux."""
    r = await client.get(f"{API}/cpt/journals", headers=cpt_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Taxes ─────────────────────────────────────────────────────────────────────────────

async def test_create_tax(client, cpt_headers):
    """Création d'une taxe."""
    tax_data = {
        "code": "TVA18",
        "nom": "TVA 18%",
        "taux": 18.0,
        "tax_type": "tva",
    }
    r = await client.post(f"{API}/cpt/taxes", headers=cpt_headers, json=tax_data)
    assert r.status_code == 201, r.text
    assert r.json()["taux"] == 18.0


async def test_list_taxes(client, cpt_headers):
    """Liste des taxes."""
    r = await client.get(f"{API}/cpt/taxes", headers=cpt_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Exercices fiscaux (Fiscal Years) ───────────────────────────────────────────────────

async def test_create_fiscal_year(client, cpt_headers):
    """Création d'un exercice fiscal."""
    year_data = {
        "code": "2024",
        "debut": "2024-01-01",
        "fin": "2024-12-31",
        "statut": "ouvert",
    }
    r = await client.post(f"{API}/cpt/fiscal-years", headers=cpt_headers, json=year_data)
    assert r.status_code == 201, r.text
    assert r.json()["code"] == "2024"


async def test_list_fiscal_years(client, cpt_headers):
    """Liste des exercices fiscaux."""
    r = await client.get(f"{API}/cpt/fiscal-years", headers=cpt_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Périodes comptables (Periods) ───────────────────────────────────────────────────────

async def test_create_period(client, cpt_headers):
    """Création d'une période comptable."""
    # Créer un exercice fiscal d'abord
    year_data = {
        "code": "2025",
        "debut": "2025-01-01",
        "fin": "2025-12-31",
        "statut": "ouvert",
    }
    year_r = await client.post(f"{API}/cpt/fiscal-years", headers=cpt_headers, json=year_data)
    year_id = year_r.json()["id"]
    
    # Créer une période
    period_data = {
        "fiscal_year_id": year_id,
        "debut": "2025-01-01",
        "fin": "2025-01-31",
        "statut": "ouverte",
    }
    r = await client.post(f"{API}/cpt/periods", headers=cpt_headers, json=period_data)
    assert r.status_code == 201, r.text


async def test_list_periods(client, cpt_headers):
    """Liste des périodes."""
    r = await client.get(f"{API}/cpt/periods", headers=cpt_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Tiers (Partners) ────────────────────────────────────────────────────────────────────

async def test_create_partner(client, cpt_headers):
    """Création d'un tiers."""
    partner_data = {
        "code": "CLI001",
        "nom": "Client Test",
        "partner_type": "client",
    }
    r = await client.post(f"{API}/cpt/partners", headers=cpt_headers, json=partner_data)
    assert r.status_code == 201, r.text
    assert r.json()["nom"] == "Client Test"


async def test_list_partners(client, cpt_headers):
    """Liste des tiers."""
    r = await client.get(f"{API}/cpt/partners", headers=cpt_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Écritures comptables (Moves) ────────────────────────────────────────────────────────

async def test_create_move(client, cpt_headers):
    """Création d'une écriture comptable."""
    # Créer un journal et une période
    journal_data = {"code": "OD", "nom": "Opérations diverses", "journal_type": "od"}
    journal_r = await client.post(f"{API}/cpt/journals", headers=cpt_headers, json=journal_data)
    journal_id = journal_r.json()["id"]
    
    year_data = {"code": "2026", "debut": "2026-01-01", "fin": "2026-12-31", "statut": "ouvert"}
    year_r = await client.post(f"{API}/cpt/fiscal-years", headers=cpt_headers, json=year_data)
    year_id = year_r.json()["id"]
    
    period_data = {"fiscal_year_id": year_id, "debut": "2026-01-01", "fin": "2026-01-31", "statut": "ouverte"}
    period_r = await client.post(f"{API}/cpt/periods", headers=cpt_headers, json=period_data)
    period_id = period_r.json()["id"]
    
    # Créer une écriture
    move_data = {
        "numero": "OD-2026-001",
        "journal_id": journal_id,
        "period_id": period_id,
        "date_comptable": "2026-01-15",
        "libelle": "Test écriture",
        "etat": "brouillon",
    }
    r = await client.post(f"{API}/cpt/moves", headers=cpt_headers, json=move_data)
    assert r.status_code == 201, r.text


async def test_validate_move(client, cpt_headers):
    """Validation d'une écriture comptable."""
    # Créer les prérequis
    journal_data = {"code": "ACH", "nom": "Achats", "journal_type": "achat"}
    journal_r = await client.post(f"{API}/cpt/journals", headers=cpt_headers, json=journal_data)
    journal_id = journal_r.json()["id"]
    
    year_data = {"code": "2027", "debut": "2027-01-01", "fin": "2027-12-31", "statut": "ouvert"}
    year_r = await client.post(f"{API}/cpt/fiscal-years", headers=cpt_headers, json=year_data)
    year_id = year_r.json()["id"]
    
    period_data = {"fiscal_year_id": year_id, "debut": "2027-01-01", "fin": "2027-01-31", "statut": "ouverte"}
    period_r = await client.post(f"{API}/cpt/periods", headers=cpt_headers, json=period_data)
    period_id = period_r.json()["id"]
    
    # Créer une écriture
    move_data = {
        "numero": "ACH-2027-001",
        "journal_id": journal_id,
        "period_id": period_id,
        "date_comptable": "2027-01-20",
        "libelle": "Achat test",
        "etat": "brouillon",
    }
    move_r = await client.post(f"{API}/cpt/moves", headers=cpt_headers, json=move_data)
    move_id = move_r.json()["id"]
    
    # Valider
    r = await client.post(f"{API}/cpt/moves/{move_id}/validate", headers=cpt_headers)
    assert r.status_code == 200, r.text


# ── Factures (Invoices) ────────────────────────────────────────────────────────────────

async def test_create_invoice(client, cpt_headers):
    """Création d'une facture."""
    # Créer un tiers
    partner_data = {"code": "FOU001", "nom": "Fournisseur Test", "partner_type": "fournisseur"}
    partner_r = await client.post(f"{API}/cpt/partners", headers=cpt_headers, json=partner_data)
    partner_id = partner_r.json()["id"]
    
    # Créer une facture
    invoice_data = {
        "numero": "FAC-2024-001",
        "invoice_type": "fournisseur",
        "partner_id": partner_id,
        "date_facture": "2024-01-15",
        "echeance": "2024-02-15",
        "statut": "brouillon",
        "total_ht": 100000,
        "total_taxe": 18000,
        "total_ttc": 118000,
    }
    r = await client.post(f"{API}/cpt/invoices", headers=cpt_headers, json=invoice_data)
    assert r.status_code == 201, r.text
    assert r.json()["numero"] == "FAC-2024-001"


async def test_validate_invoice(client, cpt_headers):
    """Validation d'une facture."""
    # Créer un tiers
    partner_data = {"code": "CLI002", "nom": "Client Facture", "partner_type": "client"}
    partner_r = await client.post(f"{API}/cpt/partners", headers=cpt_headers, json=partner_data)
    partner_id = partner_r.json()["id"]
    
    # Créer une facture
    invoice_data = {
        "numero": "FAC-2024-002",
        "invoice_type": "client",
        "partner_id": partner_id,
        "date_facture": "2024-01-20",
        "echeance": "2024-02-20",
        "statut": "brouillon",
        "total_ht": 50000,
        "total_taxe": 9000,
        "total_ttc": 59000,
    }
    invoice_r = await client.post(f"{API}/cpt/invoices", headers=cpt_headers, json=invoice_data)
    invoice_id = invoice_r.json()["id"]
    
    # Valider
    r = await client.post(f"{API}/cpt/invoices/{invoice_id}/validate", headers=cpt_headers)
    assert r.status_code == 200, r.text


# ── Lots de paiement (Payment Batches) ───────────────────────────────────────────────────

async def test_create_payment_batch(client, cpt_headers):
    """Création d'un lot de paiement."""
    # Créer un journal
    journal_data = {"code": "BQ", "nom": "Banque", "journal_type": "banque"}
    journal_r = await client.post(f"{API}/cpt/journals", headers=cpt_headers, json=journal_data)
    journal_id = journal_r.json()["id"]
    
    # Créer un lot
    batch_data = {
        "numero": "BATCH-2024-001",
        "journal_id": journal_id,
        "batch_type": "fournisseurs",
        "payment_date": "2024-01-25",
        "statut": "brouillon",
    }
    r = await client.post(f"{API}/cpt/payment-batches", headers=cpt_headers, json=batch_data)
    assert r.status_code == 201, r.text


async def test_validate_payment_batch(client, cpt_headers):
    """Validation d'un lot de paiement."""
    # Créer un journal
    journal_data = {"code": "CAI", "nom": "Caisse", "journal_type": "caisse"}
    journal_r = await client.post(f"{API}/cpt/journals", headers=cpt_headers, json=journal_data)
    journal_id = journal_r.json()["id"]
    
    # Créer un lot
    batch_data = {
        "numero": "BATCH-2024-002",
        "journal_id": journal_id,
        "batch_type": "clients",
        "payment_date": "2024-01-30",
        "statut": "brouillon",
    }
    batch_r = await client.post(f"{API}/cpt/payment-batches", headers=cpt_headers, json=batch_data)
    batch_id = batch_r.json()["id"]
    
    # Valider
    r = await client.post(f"{API}/cpt/payment-batches/{batch_id}/validate", headers=cpt_headers)
    assert r.status_code == 200, r.text


# ── Taux de change (Exchange Rates) ───────────────────────────────────────────────────────

async def test_create_exchange_rate(client, cpt_headers):
    """Création d'un taux de change."""
    rate_data = {
        "devise": "EUR",
        "rate_date": "2024-01-15",
        "taux": 655.957,
        "source": "BCEAO",
    }
    r = await client.post(f"{API}/cpt/exchange-rates", headers=cpt_headers, json=rate_data)
    assert r.status_code == 201, r.text
    assert r.json()["taux"] == 655.957


async def test_list_exchange_rates(client, cpt_headers):
    """Liste des taux de change."""
    r = await client.get(f"{API}/cpt/exchange-rates", headers=cpt_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)
