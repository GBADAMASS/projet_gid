"""Module BLK : ancres idempotentes, soumission asynchrone, registre central, vérification publique."""
from uuid import uuid4

import pytest

from app.db.session import databases

OBJECT_ID = uuid4()
PAYLOAD = {"reference": "VTE-2026-0001", "montant": 150000, "echeances": 12}


async def test_anchor_lifecycle(client, headers):
    h = await headers("admin")

    # 1. Demande d'ancrage
    r = await client.post("/api/v1/blockchain/anchors", headers=h, json={
        "objetType": "contrat", "objetId": str(OBJECT_ID), "payload": PAYLOAD})
    assert r.status_code == 201, r.text
    anchor = r.json()["anchor"]
    assert anchor["statut"] == "en_file" and anchor["hash"]
    assert r.json()["cree"] is True

    # 2. Idempotence : même objet + même empreinte = même ancre, jamais de doublon
    r2 = await client.post("/api/v1/blockchain/anchors", headers=h, json={
        "objetType": "contrat", "objetId": str(OBJECT_ID), "payload": PAYLOAD})
    assert r2.status_code == 201 and r2.json()["cree"] is False
    assert r2.json()["anchor"]["id"] == anchor["id"]

    # 3. Payload différent = empreinte différente = nouvelle ancre
    r3 = await client.post("/api/v1/blockchain/anchors", headers=h, json={
        "objetType": "contrat", "objetId": str(OBJECT_ID), "payload": {**PAYLOAD, "montant": 999}})
    assert r3.json()["cree"] is True and r3.json()["anchor"]["id"] != anchor["id"]

    # 4. Soumission au réseau (tâche worker, mock en test)
    from app.modules.blockchain.service import submit_pending
    async with databases.session("TG") as s:
        stats = await submit_pending(s, "TG")
    assert stats["ancre"] >= 2

    # 5. L'ancre est confirmée avec tx_id et bloc
    r4 = await client.get(f"/api/v1/blockchain/anchors/{anchor['id']}", headers=h)
    assert r4.json()["statut"] == "ancre" and r4.json()["txId"] and r4.json()["canalReseau"] == "mock"

    # 6. Vérification publique (scan QR) : conforme avec le registre central
    r5 = await client.get(f"/api/v1/blockchain/verify/TG/{anchor['id']}")
    assert r5.status_code == 200, r5.text
    body = r5.json()
    assert body["conforme"] is True and body["registry"]["country"] == "TG"


async def test_anchor_permissions(client, headers):
    """Un client ne peut ni créer ni lister les ancres ; le module est désactivé au Niger."""
    h_client = await headers("client")
    r = await client.post("/api/v1/blockchain/anchors", headers=h_client, json={
        "objetType": "contrat", "objetId": str(uuid4()), "payload": {"a": 1}})
    assert r.status_code == 403
    r = await client.get("/api/v1/blockchain/anchors", headers=h_client)
    assert r.status_code == 403

    # Module blockchain désactivé pour le Niger (seed ACTIVE_MODULES) : la vérif publique refuse
    r = await client.get(f"/api/v1/blockchain/verify/NE/{uuid4()}")
    assert r.status_code == 403
    r = await client.get(f"/api/v1/blockchain/verify/XX/{uuid4()}")
    assert r.status_code == 404


async def test_smart_contract_events(client, headers):
    h = await headers("admin")
    r = await client.post("/api/v1/blockchain/contracts", headers=h, json={
        "type": "echelonnement", "saleId": str(uuid4()), "parametres": {"nbTranches": 12}})
    assert r.status_code == 201, r.text
    cid = r.json()["id"]

    r = await client.post(f"/api/v1/blockchain/contracts/{cid}/events", headers=h, json={
        "evenement": "deploiement", "donnees": {"ok": True}})
    assert r.status_code == 201, r.text

    r = await client.get(f"/api/v1/blockchain/contracts/{cid}/events", headers=h)
    assert [e["evenement"] for e in r.json()] == ["deploiement"]

    # Type inconnu refusé
    r = await client.post("/api/v1/blockchain/contracts", headers=h, json={"type": "inconnu"})
    assert r.status_code in (400, 422)
