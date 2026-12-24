"""Tests pour le module RH (Ressources humaines et paie)."""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_create_org_unit_requires_permission(client: AsyncClient, headers):
    """Test que la création d'unité organisationnelle nécessite la permission rh.org_units.create."""
    h = await headers("agent")
    r = await client.post(
        "/api/v1/rh/org-units",
        headers=h,
        json={
            "name": "Direction",
            "code": "DIR",
        }
    )
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_create_org_unit_success(client: AsyncClient, headers):
    """Test la création réussie d'une unité organisationnelle."""
    h = await headers("admin")
    r = await client.post(
        "/api/v1/rh/org-units",
        headers=h,
        json={
            "name": "Direction",
            "code": "DIR",
        }
    )
    assert r.status_code == 201
    data = r.json()
    assert data["name"] == "Direction"
    assert data["code"] == "DIR"


@pytest.mark.asyncio
async def test_list_org_units_requires_permission(client: AsyncClient, headers):
    """Test que la liste des unités nécessite la permission rh.org_units.view."""
    h = await headers("client")
    r = await client.get("/api/v1/rh/org-units", headers=h)
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_create_employee_requires_permission(client: AsyncClient, headers):
    """Test que la création d'employé nécessite la permission rh.employees.create."""
    h = await headers("agent")
    r = await client.post(
        "/api/v1/rh/employees",
        headers=h,
        json={
            "first_name": "Jean",
            "last_name": "Dupont",
            "email": "jean.dupont@example.com",
            "phone": "+22890123456",
            "position_id": "00000000-0000-0000-0000-000000000001",
            "org_unit_id": "00000000-0000-0000-0000-000000000001",
            "hire_date": "2026-12-24",
        }
    )
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_create_position_requires_permission(client: AsyncClient, headers):
    """Test que la création de poste nécessite la permission rh.positions.create."""
    h = await headers("agent")
    r = await client.post(
        "/api/v1/rh/positions",
        headers=h,
        json={
            "title": "Commercial",
            "code": "COMM",
            "department": "Ventes",
            "grade": "A1",
        }
    )
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_create_leave_request_requires_permission(client: AsyncClient, headers):
    """Test que la création de demande de congé nécessite la permission rh.leave_requests.create."""
    h = await headers("client")
    r = await client.post(
        "/api/v1/rh/leave-requests",
        headers=h,
        json={
            "employee_id": "00000000-0000-0000-0000-000000000001",
            "leave_type_id": "00000000-0000-0000-0000-000000000001",
            "start_date": "2026-12-25",
            "end_date": "2026-12-26",
            "reason": "Vacances",
        }
    )
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_create_payslip_requires_permission(client: AsyncClient, headers):
    """Test que la création de bulletin nécessite la permission rh.payroll.create."""
    h = await headers("agent")
    r = await client.post(
        "/api/v1/rh/payslips",
        headers=h,
        json={
            "employee_id": "00000000-0000-0000-0000-000000000001",
            "payroll_run_id": "00000000-0000-0000-0000-000000000001",
            "period_start": "2026-12-01",
            "period_end": "2026-12-31",
            "gross_salary": 200000,
            "net_salary": 180000,
        }
    )
    assert r.status_code == 403
