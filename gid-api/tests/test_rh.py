"""Module RH · Ressources humaines et paie : tests unitaires."""
import pytest
from uuid import uuid7

from .conftest import API


@pytest.fixture(scope="function")
async def rh_headers(client, headers):
    """En-têtes d'authentification pour les tests RH (admin)."""
    return await headers("admin")


# ── Unités organisationnelles (Org Units) ───────────────────────────────────────────────

async def test_create_org_unit(client, rh_headers):
    """Création d'une unité organisationnelle."""
    org_data = {
        "code": "DIR",
        "nom": "Direction générale",
        "responsable_id": str(uuid7()),
        "agency_id": str(uuid7()),
    }
    r = await client.post(f"{API}/rh/org-units", headers=rh_headers, json=org_data)
    assert r.status_code == 201, r.text
    assert r.json()["nom"] == "Direction générale"


async def test_list_org_units(client, rh_headers):
    """Liste des unités organisationnelles."""
    r = await client.get(f"{API}/rh/org-units", headers=rh_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


async def test_update_org_unit(client, rh_headers):
    """Mise à jour d'une unité organisationnelle."""
    # Créer une unité
    org_data = {"code": "COM", "nom": "Commercial"}
    create_r = await client.post(f"{API}/rh/org-units", headers=rh_headers, json=org_data)
    org_id = create_r.json()["id"]
    
    # Mettre à jour
    update_data = {"nom": "Service Commercial"}
    r = await client.patch(f"{API}/rh/org-units/{org_id}", headers=rh_headers, json=update_data)
    assert r.status_code == 200, r.text
    assert r.json()["nom"] == "Service Commercial"


async def test_delete_org_unit(client, rh_headers):
    """Suppression d'une unité organisationnelle."""
    # Créer une unité
    org_data = {"code": "TEST", "nom": "Unité test"}
    create_r = await client.post(f"{API}/rh/org-units", headers=rh_headers, json=org_data)
    org_id = create_r.json()["id"]
    
    # Supprimer
    r = await client.delete(f"{API}/rh/org-units/{org_id}", headers=rh_headers)
    assert r.status_code == 200, r.text


# ── Postes (Positions) ─────────────────────────────────────────────────────────────────

async def test_create_position(client, rh_headers):
    """Création d'un poste."""
    position_data = {
        "code": "DIR-001",
        "intitule": "Directeur commercial",
        "org_unit_id": str(uuid7()),
        "grade": "A1",
    }
    r = await client.post(f"{API}/rh/positions", headers=rh_headers, json=position_data)
    assert r.status_code == 201, r.text
    assert r.json()["intitule"] == "Directeur commercial"


async def test_list_positions(client, rh_headers):
    """Liste des postes."""
    r = await client.get(f"{API}/rh/positions", headers=rh_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Employés (Employees) ────────────────────────────────────────────────────────────────

async def test_create_employee(client, rh_headers):
    """Création d'un employé."""
    employee_data = {
        "matricule": "EMP001",
        "nom": "Doe",
        "prenom": "John",
        "naissance": "1990-01-15",
        "telephone": "+22890123456",
        "email": "john.doe@example.com",
        "date_embauche": "2023-01-01",
        "statut": "actif",
        "org_unit_id": str(uuid7()),
        "position_id": str(uuid7()),
    }
    r = await client.post(f"{API}/rh/employees", headers=rh_headers, json=employee_data)
    assert r.status_code == 201, r.text
    assert r.json()["matricule"] == "EMP001"


async def test_list_employees(client, rh_headers):
    """Liste des employés."""
    r = await client.get(f"{API}/rh/employees", headers=rh_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


async def test_update_employee(client, rh_headers):
    """Mise à jour d'un employé."""
    # Créer un employé
    employee_data = {
        "matricule": "EMP002",
        "nom": "Smith",
        "prenom": "Jane",
        "naissance": "1992-05-20",
        "telephone": "+22890123457",
        "email": "jane.smith@example.com",
        "date_embauche": "2023-06-01",
        "statut": "actif",
    }
    create_r = await client.post(f"{API}/rh/employees", headers=rh_headers, json=employee_data)
    employee_id = create_r.json()["id"]
    
    # Mettre à jour
    update_data = {"statut": "conge"}
    r = await client.patch(f"{API}/rh/employees/{employee_id}", headers=rh_headers, json=update_data)
    assert r.status_code == 200, r.text
    assert r.json()["statut"] == "conge"


# ── Contrats de travail (Employment Contracts) ───────────────────────────────────────────

async def test_create_contract(client, rh_headers):
    """Création d'un contrat de travail."""
    # Créer un employé d'abord
    employee_data = {
        "matricule": "EMP003",
        "nom": "Dupont",
        "prenom": "Pierre",
        "naissance": "1985-03-10",
        "telephone": "+22890123458",
        "email": "pierre.dupont@example.com",
        "date_embauche": "2022-01-01",
        "statut": "actif",
    }
    employee_r = await client.post(f"{API}/rh/employees", headers=rh_headers, json=employee_data)
    employee_id = employee_r.json()["id"]
    
    # Créer un contrat
    contract_data = {
        "employee_id": employee_id,
        "type": "cdi",
        "debut": "2022-01-01",
        "fin": None,
        "salaire_base": 300000,
        "devise": "XOF",
        "statut": "actif",
    }
    r = await client.post(f"{API}/rh/contracts", headers=rh_headers, json=contract_data)
    assert r.status_code == 201, r.text
    assert r.json()["type"] == "cdi"


async def test_list_employee_contracts(client, rh_headers):
    """Liste des contrats d'un employé."""
    # Créer un employé
    employee_data = {
        "matricule": "EMP004",
        "nom": "Martin",
        "prenom": "Alice",
        "naissance": "1988-07-22",
        "telephone": "+22890123459",
        "email": "alice.martin@example.com",
        "date_embauche": "2021-03-15",
        "statut": "actif",
    }
    employee_r = await client.post(f"{API}/rh/employees", headers=rh_headers, json=employee_data)
    employee_id = employee_r.json()["id"]
    
    # Lister les contrats
    r = await client.get(f"{API}/rh/employees/{employee_id}/contracts", headers=rh_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Événements de carrière (Career Events) ───────────────────────────────────────────────

async def test_create_career_event(client, rh_headers):
    """Création d'un événement de carrière."""
    # Créer un employé
    employee_data = {
        "matricule": "EMP005",
        "nom": "Brown",
        "prenom": "Bob",
        "naissance": "1995-11-30",
        "telephone": "+22890123460",
        "email": "bob.brown@example.com",
        "date_embauche": "2020-09-01",
        "statut": "actif",
    }
    employee_r = await client.post(f"{API}/rh/employees", headers=rh_headers, json=employee_data)
    employee_id = employee_r.json()["id"]
    
    # Créer un événement
    event_data = {
        "employee_id": employee_id,
        "type": "promotion",
        "date": "2023-06-01",
        "details": {"ancien_poste": "Commercial", "nouveau_poste": "Chef d'équipe"},
    }
    r = await client.post(f"{API}/rh/career-events", headers=rh_headers, json=event_data)
    assert r.status_code == 201, r.text


async def test_list_employee_career_events(client, rh_headers):
    """Liste des événements de carrière d'un employé."""
    # Créer un employé
    employee_data = {
        "matricule": "EMP006",
        "nom": "Wilson",
        "prenom": "Emma",
        "naissance": "1993-04-12",
        "telephone": "+22890123461",
        "email": "emma.wilson@example.com",
        "date_embauche": "2019-02-01",
        "statut": "actif",
    }
    employee_r = await client.post(f"{API}/rh/employees", headers=rh_headers, json=employee_data)
    employee_id = employee_r.json()["id"]
    
    # Lister les événements
    r = await client.get(f"{API}/rh/employees/{employee_id}/career-events", headers=rh_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Pointage (Attendance) ───────────────────────────────────────────────────────────────

async def test_create_attendance(client, rh_headers):
    """Création d'un pointage."""
    # Créer un employé
    employee_data = {
        "matricule": "EMP007",
        "nom": "Taylor",
        "prenom": "Tom",
        "naissance": "1991-08-25",
        "telephone": "+22890123462",
        "email": "tom.taylor@example.com",
        "date_embauche": "2021-01-10",
        "statut": "actif",
    }
    employee_r = await client.post(f"{API}/rh/employees", headers=rh_headers, json=employee_data)
    employee_id = employee_r.json()["id"]
    
    # Créer un pointage
    attendance_data = {
        "employee_id": employee_id,
        "jour": "2024-01-15",
        "source": "pointage",
        "heures": 8.0,
        "statut": "present",
    }
    r = await client.post(f"{API}/rh/attendance", headers=rh_headers, json=attendance_data)
    assert r.status_code == 201, r.text


async def test_list_employee_attendance(client, rh_headers):
    """Liste des pointages d'un employé."""
    # Créer un employé
    employee_data = {
        "matricule": "EMP008",
        "nom": "Anderson",
        "prenom": "Sarah",
        "naissance": "1994-06-18",
        "telephone": "+22890123463",
        "email": "sarah.anderson@example.com",
        "date_embauche": "2020-05-15",
        "statut": "actif",
    }
    employee_r = await client.post(f"{API}/rh/employees", headers=rh_headers, json=employee_data)
    employee_id = employee_r.json()["id"]
    
    # Lister les pointages
    r = await client.get(f"{API}/rh/employees/{employee_id}/attendance", headers=rh_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Types de congé (Leave Types) ─────────────────────────────────────────────────────────

async def test_create_leave_type(client, rh_headers):
    """Création d'un type de congé."""
    leave_type_data = {
        "code": "CONG_PAY",
        "libelle": "Congé payé",
        "payee": True,
        "jours_par_an": 25.0,
    }
    r = await client.post(f"{API}/rh/leave-types", headers=rh_headers, json=leave_type_data)
    assert r.status_code == 201, r.text
    assert r.json()["libelle"] == "Congé payé"


async def test_list_leave_types(client, rh_headers):
    """Liste des types de congé."""
    r = await client.get(f"{API}/rh/leave-types", headers=rh_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Soldes de congé (Leave Balances) ─────────────────────────────────────────────────────

async def test_create_leave_balance(client, rh_headers):
    """Création d'un solde de congé."""
    # Créer un employé et un type de congé
    employee_data = {
        "matricule": "EMP009",
        "nom": "Harris",
        "prenom": "David",
        "naissance": "1990-09-05",
        "telephone": "+22890123464",
        "email": "david.harris@example.com",
        "date_embauche": "2019-03-01",
        "statut": "actif",
    }
    employee_r = await client.post(f"{API}/rh/employees", headers=rh_headers, json=employee_data)
    employee_id = employee_r.json()["id"]
    
    leave_type_data = {"code": "CONG_EXC", "libelle": "Congé exceptionnel", "payee": True, "jours_par_an": 5.0}
    leave_type_r = await client.post(f"{API}/rh/leave-types", headers=rh_headers, json=leave_type_data)
    leave_type_id = leave_type_r.json()["id"]
    
    # Créer un solde
    balance_data = {
        "employee_id": employee_id,
        "leave_type_id": leave_type_id,
        "annee": 2024,
        "acquis": 5.0,
        "pris": 0.0,
    }
    r = await client.post(f"{API}/rh/leave-balances", headers=rh_headers, json=balance_data)
    assert r.status_code == 201, r.text


async def test_list_employee_leave_balances(client, rh_headers):
    """Liste des soldes de congé d'un employé."""
    # Créer un employé
    employee_data = {
        "matricule": "EMP010",
        "nom": "Clark",
        "prenom": "Laura",
        "naissance": "1992-02-28",
        "telephone": "+22890123465",
        "email": "laura.clark@example.com",
        "date_embauche": "2020-07-01",
        "statut": "actif",
    }
    employee_r = await client.post(f"{API}/rh/employees", headers=rh_headers, json=employee_data)
    employee_id = employee_r.json()["id"]
    
    # Lister les soldes
    r = await client.get(f"{API}/rh/employees/{employee_id}/leave-balances", headers=rh_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Demandes de congé (Leave Requests) ───────────────────────────────────────────────────

async def test_create_leave_request(client, rh_headers):
    """Création d'une demande de congé."""
    # Créer un employé et un type de congé
    employee_data = {
        "matricule": "EMP011",
        "nom": "White",
        "prenom": "James",
        "naissance": "1987-12-10",
        "telephone": "+22890123466",
        "email": "james.white@example.com",
        "date_embauche": "2018-01-15",
        "statut": "actif",
    }
    employee_r = await client.post(f"{API}/rh/employees", headers=rh_headers, json=employee_data)
    employee_id = employee_r.json()["id"]
    
    leave_type_data = {"code": "CONG_SANS", "libelle": "Congé sans solde", "payee": False, "jours_par_an": 10.0}
    leave_type_r = await client.post(f"{API}/rh/leave-types", headers=rh_headers, json=leave_type_data)
    leave_type_id = leave_type_r.json()["id"]
    
    # Créer une demande
    request_data = {
        "employee_id": employee_id,
        "leave_type_id": leave_type_id,
        "debut": "2024-02-01",
        "fin": "2024-02-05",
        "jours": 5.0,
        "statut": "demande",
    }
    r = await client.post(f"{API}/rh/leave-requests", headers=rh_headers, json=request_data)
    assert r.status_code == 201, r.text


async def test_list_employee_leave_requests(client, rh_headers):
    """Liste des demandes de congé d'un employé."""
    # Créer un employé
    employee_data = {
        "matricule": "EMP012",
        "nom": "King",
        "prenom": "Robert",
        "naissance": "1989-05-20",
        "telephone": "+22890123467",
        "email": "robert.king@example.com",
        "date_embauche": "2019-09-10",
        "statut": "actif",
    }
    employee_r = await client.post(f"{API}/rh/employees", headers=rh_headers, json=employee_data)
    employee_id = employee_r.json()["id"]
    
    # Lister les demandes
    r = await client.get(f"{API}/rh/employees/{employee_id}/leave-requests", headers=rh_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Structures de paie (Pay Structures) ──────────────────────────────────────────────────

async def test_create_pay_structure(client, rh_headers):
    """Création d'une structure de paie."""
    structure_data = {
        "code": "STD_TG",
        "nom": "Standard Togo",
        "pays_code": "TG",
    }
    r = await client.post(f"{API}/rh/pay-structures", headers=rh_headers, json=structure_data)
    assert r.status_code == 201, r.text
    assert r.json()["nom"] == "Standard Togo"


async def test_list_pay_structures(client, rh_headers):
    """Liste des structures de paie."""
    r = await client.get(f"{API}/rh/pay-structures", headers=rh_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Règles de commission (Commission Rules) ─────────────────────────────────────────────

async def test_create_commission_rule(client, rh_headers):
    """Création d'une règle de commission."""
    rule_data = {
        "code": "COM_VENTE",
        "nom": "Commission sur vente soldée",
        "base": "vente_soldee",
        "taux_pct": 5.0,
        "plafond": 100000,
        "valide_du": "2024-01-01",
        "valide_au": "2024-12-31",
    }
    r = await client.post(f"{API}/rh/commission-rules", headers=rh_headers, json=rule_data)
    assert r.status_code == 201, r.text
    assert r.json()["taux_pct"] == 5.0


async def test_list_commission_rules(client, rh_headers):
    """Liste des règles de commission."""
    r = await client.get(f"{API}/rh/commission-rules", headers=rh_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Ensembles de règles de paie (Payroll Rule Sets) ───────────────────────────────────────

async def test_create_payroll_rule_set(client, rh_headers):
    """Création d'un ensemble de règles de paie."""
    rule_set_data = {
        "pays_code": "TG",
        "version": 1,
        "valide_du": "2024-01-01",
        "valide_au": "2024-12-31",
        "source": "CNSS Togo",
        "statut": "actif",
    }
    r = await client.post(f"{API}/rh/payroll-rule-sets", headers=rh_headers, json=rule_set_data)
    assert r.status_code == 201, r.text


async def test_list_payroll_rule_sets(client, rh_headers):
    """Liste des ensembles de règles de paie."""
    r = await client.get(f"{API}/rh/payroll-rule-sets", headers=rh_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Exécutions de paie (Payroll Runs) ─────────────────────────────────────────────────────

async def test_create_payroll_run(client, rh_headers):
    """Création d'une exécution de paie."""
    # Créer un ensemble de règles
    rule_set_data = {
        "pays_code": "NE",
        "version": 1,
        "valide_du": "2024-01-01",
        "valide_au": "2024-12-31",
        "source": "CNSS Niger",
        "statut": "actif",
    }
    rule_set_r = await client.post(f"{API}/rh/payroll-rule-sets", headers=rh_headers, json=rule_set_data)
    rule_set_id = rule_set_r.json()["id"]
    
    # Créer une exécution
    run_data = {
        "periode": "2024-01-01",
        "rule_set_id": rule_set_id,
        "statut": "calcul",
    }
    r = await client.post(f"{API}/rh/payroll-runs", headers=rh_headers, json=run_data)
    assert r.status_code == 201, r.text


async def test_list_payroll_runs(client, rh_headers):
    """Liste des exécutions de paie."""
    r = await client.get(f"{API}/rh/payroll-runs", headers=rh_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


# ── Bulletins de paie (Payslips) ─────────────────────────────────────────────────────────

async def test_create_payslip(client, rh_headers):
    """Création d'un bulletin de paie."""
    # Créer une exécution de paie
    rule_set_data = {
        "pays_code": "ML",
        "version": 1,
        "valide_du": "2024-01-01",
        "valide_au": "2024-12-31",
        "source": "CNSS Mali",
        "statut": "actif",
    }
    rule_set_r = await client.post(f"{API}/rh/payroll-rule-sets", headers=rh_headers, json=rule_set_data)
    rule_set_id = rule_set_r.json()["id"]
    
    run_data = {"periode": "2024-01-01", "rule_set_id": rule_set_id, "statut": "calcul"}
    run_r = await client.post(f"{API}/rh/payroll-runs", headers=rh_headers, json=run_data)
    run_id = run_r.json()["id"]
    
    # Créer un employé
    employee_data = {
        "matricule": "EMP013",
        "nom": "Diallo",
        "prenom": "Amadou",
        "naissance": "1986-03-15",
        "telephone": "+22390123456",
        "email": "amadou.diallo@example.com",
        "date_embauche": "2020-01-01",
        "statut": "actif",
    }
    employee_r = await client.post(f"{API}/rh/employees", headers=rh_headers, json=employee_data)
    employee_id = employee_r.json()["id"]
    
    # Créer un bulletin
    payslip_data = {
        "run_id": run_id,
        "employee_id": employee_id,
        "brut": 350000,
        "net": 300000,
        "cotisations_salariales": 35000,
        "cotisations_patronales": 45000,
        "impot": 15000,
        "statut": "brouillon",
    }
    r = await client.post(f"{API}/rh/payslips", headers=rh_headers, json=payslip_data)
    assert r.status_code == 201, r.text


async def test_list_payslips_by_run(client, rh_headers):
    """Liste des bulletins d'une exécution."""
    # Créer une exécution
    rule_set_data = {
        "pays_code": "TG",
        "version": 2,
        "valide_du": "2024-01-01",
        "valide_au": "2024-12-31",
        "source": "CNSS Togo",
        "statut": "actif",
    }
    rule_set_r = await client.post(f"{API}/rh/payroll-rule-sets", headers=rh_headers, json=rule_set_data)
    rule_set_id = rule_set_r.json()["id"]
    
    run_data = {"periode": "2024-02-01", "rule_set_id": rule_set_id, "statut": "calcul"}
    run_r = await client.post(f"{API}/rh/payroll-runs", headers=rh_headers, json=run_data)
    run_id = run_r.json()["id"]
    
    # Lister les bulletins
    r = await client.get(f"{API}/rh/payroll-runs/{run_id}/payslips", headers=rh_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)


async def test_list_employee_payslips(client, rh_headers):
    """Liste des bulletins d'un employé."""
    # Créer un employé
    employee_data = {
        "matricule": "EMP014",
        "nom": "Kouassi",
        "prenom": "Kofi",
        "naissance": "1991-07-30",
        "telephone": "+22890123468",
        "email": "kofi.kouassi@example.com",
        "date_embauche": "2021-06-01",
        "statut": "actif",
    }
    employee_r = await client.post(f"{API}/rh/employees", headers=rh_headers, json=employee_data)
    employee_id = employee_r.json()["id"]
    
    # Lister les bulletins
    r = await client.get(f"{API}/rh/employees/{employee_id}/payslips", headers=rh_headers)
    assert r.status_code == 200, r.text
    assert isinstance(r.json(), list)
