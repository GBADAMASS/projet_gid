"""Module 1 · Centre de configuration : critères d'acceptation."""
from contextlib import asynccontextmanager

import pytest
from fastapi import Depends, FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import inspect

from app.core.config import get_settings
from app.core.deps import Ctx
from app.core.errors import install_error_handlers
from app.core.modules import clear_cache, module_enabled
from app.db.base import CentralBase
from app.modules.central.service import country_config

API = "/api/v1"


async def _new_type(client, h, code: str) -> str:
    r = await client.post(f"{API}/central/article-types", headers=h, json={
        "code": code, "label": f"Type {code}", "category": "bien_durable",
        "fields": [{"key": "marque", "label": "Marque", "fieldType": "text", "required": True}]})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _plan(type_id: str, lo: int, hi: int, label: str = "Tranche") -> dict:
    return {"articleTypeId": type_id, "countryCode": "TG", "label": label, "priceMin": lo, "priceMax": hi,
            "minDownPaymentBp": 2000, "durations": [6, 12], "frequency": "monthly"}


async def test_overlapping_plans_are_refused(client, headers):
    h = await headers("admin_central")
    type_id = await _new_type(client, h, "test_chevauchement")
    assert (await client.post(f"{API}/central/payment-plans", headers=h, json=_plan(type_id, 0, 100_000))).status_code == 201
    r = await client.post(f"{API}/central/payment-plans", headers=h, json=_plan(type_id, 50_000, 200_000))
    assert r.status_code == 422
    assert r.json()["code"] == "plan_chevauchement"
    # Tranches contiguës [0, 100 000[ et [100 000, 200 000[ : acceptées
    r = await client.post(f"{API}/central/payment-plans", headers=h, json=_plan(type_id, 100_000, 200_000))
    assert r.status_code == 201 and r.json()["gaps"] == []
    # Un trou est signalé (avertissement) sans bloquer la saisie
    r = await client.post(f"{API}/central/payment-plans", headers=h, json=_plan(type_id, 300_000, 400_000))
    assert r.status_code == 201 and r.json()["gaps"] == [[200_000, 300_000]]


async def test_plan_revision_creates_a_version_and_keeps_the_old_one(client, headers):
    h = await headers("admin_central")
    type_id = await _new_type(client, h, "test_version")
    plan = (await client.post(f"{API}/central/payment-plans", headers=h, json=_plan(type_id, 0, 1_000_000))).json()["plan"]
    r = await client.patch(f"{API}/central/payment-plans/{plan['id']}", headers=h,
                           json={"feesBp": 500, "reason": "Hausse des frais"})
    assert r.status_code == 200, r.text
    new = r.json()["plan"]
    assert new["version"] == 2 and new["planKey"] == plan["planKey"] and new["feesBp"] == 500
    history = (await client.get(f"{API}/central/payment-plans", headers=h,
                                params={"articleTypeId": type_id, "history": True})).json()
    old = next(p for p in history if p["id"] == plan["id"])
    assert old["validTo"] is not None and old["feesBp"] == 0  # un contrat qui a copié la v1 ne bouge pas


async def test_central_schema_has_no_operational_table():
    """La base centrale ne contient que de la configuration : toute nouvelle table doit être revue ici."""
    allowed = {"currency", "country", "company", "module_activation", "article_type", "article_field",
               "payment_plan", "threshold", "document_template", "validation_circuit", "config_version",
               "country_kpi", "audit_log", "error_event", "anchor_registry"}
    forbidden_columns = {"client_id", "customer_id", "sale_id", "payment_id", "installment_id", "stock_quant_id",
                         "employee_id", "phone", "national_id"}
    assert set(CentralBase.metadata.tables) <= allowed, set(CentralBase.metadata.tables) - allowed
    for table in CentralBase.metadata.tables.values():
        assert not forbidden_columns & {c.name for c in table.columns}, table.name

    from sqlalchemy import create_engine
    engine = create_engine(get_settings().database_url("central", sync=True))
    with engine.connect() as conn:
        real = set(inspect(conn).get_table_names()) - {"alembic_version"}
    engine.dispose()
    assert real <= allowed, real - allowed


async def test_country_keeps_working_with_last_snapshot_when_central_is_down():
    fresh = await country_config("TG")
    assert fresh["from_cache"] is False

    @asynccontextmanager
    async def broken_central():
        raise OSError("centre injoignable")
        yield  # pragma: no cover

    cached = await country_config("TG", central_factory=broken_central)
    assert cached["from_cache"] is True
    assert cached["version"] == fresh["version"]
    assert cached["data"]["modules"] == fresh["data"]["modules"]


@pytest.mark.parametrize("who,method,path,expected", [
    ("admin_central", "get", "/central/countries", 200),
    ("admin", "get", "/central/countries", 200),          # l'administrateur pays lit…
    ("admin", "post", "/central/thresholds", 403),        # …mais ne modifie pas
    ("direction", "get", "/consolidated/kpis", 200),
    ("direction", "post", "/central/countries", 403),
    ("comptable", "get", "/consolidated/kpis", 403),
    ("agent", "get", "/central/payment-plans", 403),
])
async def test_only_central_admin_edits_and_direction_reads_consolidated(client, headers, who, method, path, expected):
    body = {"key": "x.y", "countryCode": "TG", "value": 1, "unit": "amount", "label": "x"} if method == "post" else None
    r = await client.request(method.upper(), f"{API}{path}", headers=await headers(who), json=body)
    assert r.status_code == expected, (who, path, r.text)


async def test_disabled_module_refuses_its_routes(client, headers):
    """Le Niger démarre sans le module RH : ses routes sont refusées, celles du Togo passent."""
    app = FastAPI()
    install_error_handlers(app)

    @app.get("/hr/ping")
    async def hr_ping(_: Ctx = Depends(module_enabled("hr"))) -> dict:
        return {"ok": True}

    clear_cache()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as c:
        ne = await c.get("/hr/ping", headers=await headers("agent_ne"))
        tg = await c.get("/hr/ping", headers=await headers("agent"))
    assert ne.status_code == 403 and ne.json()["code"] == "module_inactif"
    assert tg.status_code == 200


async def test_config_changes_are_historised(client, headers):
    h = await headers("admin_central")
    r = await client.put(f"{API}/central/modules/ML/stock", headers=h, json={"active": False, "reason": "Pas encore de magasin"})
    assert r.status_code == 200 and r.json()["active"] is False
    hist = (await client.get(f"{API}/central/history", headers=h, params={"entity": "module_activation"})).json()
    assert hist["items"][0]["reason"] == "Pas encore de magasin"
    await client.put(f"{API}/central/modules/ML/stock", headers=h, json={"active": True, "reason": "Réactivation"})
