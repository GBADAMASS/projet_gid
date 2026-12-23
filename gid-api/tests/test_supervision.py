"""Module SUP · Supervision, géosuivi et pilotage : critères d'acceptation."""
from datetime import UTC, date, datetime
from uuid import uuid4

import pytest

API = "/api/v1"


async def test_supervision_charter_workday_pings_and_day_close(client, headers):
    h_agent = await headers("agent")
    h_sup = await headers("superviseur")

    # Pointage refusé sans signature préalable de la charte
    no_charter = await client.post(f"{API}/supervision/workdays/start", headers=h_agent, json={})
    assert no_charter.status_code == 422 and no_charter.json()["code"] == "charte_non_signee"

    # Signature de la charte, puis pointage
    sig = await client.post(f"{API}/supervision/charter/sign", headers=h_agent,
                            json={"version": "v1.0", "signature": "sig-agent"})
    assert sig.status_code == 201

    wd = (await client.post(f"{API}/supervision/workdays/start", headers=h_agent,
                            json={"gps": {"lat": 6.1319, "lng": 1.2228}})).json()
    assert wd["status"] == "ouverte"

    # Envoi de pings GPS + calcul de trace
    now = datetime.now(UTC)
    pings = await client.post(f"{API}/supervision/pings", headers=h_agent, json={
        "workDayId": wd["id"],
        "points": [
            {"lat": 6.1319, "lng": 1.2228, "recordedAt": now.isoformat(), "battery": 95},
            {"lat": 6.1420, "lng": 1.2320, "recordedAt": now.isoformat(), "battery": 92},
        ],
    })
    assert pings.status_code == 200 and pings.json()["recorded"] == 2

    me_agent = (await client.get(f"{API}/auth/me", headers=h_agent)).json()["user"]
    trace = (await client.get(f"{API}/supervision/commercials/{me_agent['id']}/trace", headers=h_sup)).json()
    assert trace["distanceKm"] > 0 and len(trace["positions"]) == 2

    # Visite non réalisée sans motif refusée
    bad_visit = await client.post(f"{API}/supervision/visits", headers=h_agent, json={
        "clientId": str(uuid4()), "workDayId": wd["id"], "done": False,
    })
    assert bad_visit.status_code == 422

    # Clôture de journée avec écart -> génère alerte + exige motif contradictoire
    dc = (await client.post(f"{API}/supervision/workdays/{wd['id']}/close", headers=h_agent, json={
        "cashDeclared": 50_000, "cashHanded": 45_000, "commercialSignature": "sig-c",
    })).json()
    assert dc["status"] == "constat"

    # Auto-clôture par le commercial interdite
    self_close = await client.post(f"{API}/supervision/day-closes/{dc['id']}/validate", headers=h_agent,
                                   json={"supervisorSignature": "sig-s", "reason": "Test"})
    assert self_close.status_code in (403, 422)

    # Validation sans motif alors qu'il y a un écart -> 422
    no_reason = await client.post(f"{API}/supervision/day-closes/{dc['id']}/validate", headers=h_sup,
                                  json={"supervisorSignature": "sig-s"})
    assert no_reason.status_code == 422

    # Validation par le superviseur avec motif -> clôturée + KPI poussé au centre
    ok_close = await client.post(f"{API}/supervision/day-closes/{dc['id']}/validate", headers=h_sup,
                                 json={"supervisorSignature": "sig-s", "reason": "Écart retenu sur prime"})
    assert ok_close.status_code == 200 and ok_close.json()["status"] == "cloturee"
