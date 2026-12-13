"""Module 2 · Utilisateurs, rôles et sécurité : critères d'acceptation."""
import pytest
from sqlalchemy import text

from app.core.audit import verify_chain
from app.db.session import databases

from .conftest import PHONES, login

API = "/api/v1"


async def _create_user(client, h, identifier: str, roles: list[str], **extra) -> dict:
    r = await client.post(f"{API}/users", headers=h, json={"identifier": identifier, "fullName": identifier.title(),
                                                           "roles": roles, "password": "Motdepasse-1234", **extra})
    assert r.status_code == 201, r.text
    return r.json()["user"]


# ── Droits par rôle sur chaque famille de routes ───────────────────────────────────────

@pytest.mark.parametrize("who,method,path,expected", [
    ("admin", "get", "/users", 200), ("direction", "get", "/users", 200), ("comptable", "get", "/users", 403),
    ("agent", "get", "/users", 403), ("client", "get", "/users", 403),
    ("direction", "post", "/users", 403),
    ("admin", "get", "/roles", 200), ("superviseur", "get", "/roles", 403),
    ("comptable", "get", "/audit", 200), ("agent", "get", "/audit", 403),
    ("comptable", "get", "/audit/export", 403), ("direction", "get", "/audit/export", 200),
    ("superviseur", "get", "/devices", 200), ("agent", "get", "/devices", 403),
    ("admin", "get", "/recycle-bin", 200), ("comptable", "get", "/recycle-bin", 403),
    ("admin", "get", "/admin/backups", 200), ("superviseur", "get", "/admin/backups", 403),
    ("admin", "get", "/integrations/clients", 200), ("agent", "get", "/integrations/clients", 403),
    ("admin", "get", "/ops/errors", 200), ("client", "get", "/ops/errors", 403),
])
async def test_role_permissions_per_route_family(client, headers, who, method, path, expected):
    r = await client.request(method.upper(), f"{API}{path}", headers=await headers(who),
                             json={} if method == "post" else None)
    assert r.status_code == expected, (who, path, r.status_code, r.text[:200])


async def test_unauthenticated_is_refused(client):
    r = await client.get(f"{API}/users")
    assert r.status_code == 401 and r.json()["detail"] == "Authentification requise."


# ── Isolation par pays ─────────────────────────────────────────────────────────────────

async def test_country_isolation(client, headers):
    tg_users = (await client.get(f"{API}/users", headers=await headers("admin"), params={"size": 500})).json()["items"]
    ne_users = (await client.get(f"{API}/users", headers=await headers("admin_ne"), params={"size": 500})).json()["items"]
    assert all(u["phone"] is None or u["phone"].startswith("+228") for u in tg_users)
    assert all(u["phone"] is None or u["phone"].startswith("+227") for u in ne_users)
    # Un identifiant togolais n'existe pas dans la base du Niger, même en le demandant directement.
    r = await client.get(f"{API}/users/{tg_users[0]['id']}", headers=await headers("admin_ne"))
    assert r.status_code == 404


async def test_country_admin_cannot_grant_central_admin(client, headers):
    r = await client.post(f"{API}/users", headers=await headers("admin"), json={
        "identifier": "escalade.tg", "fullName": "Escalade", "roles": ["admin_central"], "password": "Motdepasse-1234"})
    assert r.status_code == 403


# ── Connexion : blocage, jetons tournants, double authentification ─────────────────────

async def test_lockout_after_repeated_failures(client, headers):
    await _create_user(client, await headers("admin"), "blocage.tg", ["agent"], phone="+22891000001")
    for _ in range(4):
        r = await client.post(f"{API}/auth/login", json={"phone": "+22891000001", "password": "faux"})
        assert r.status_code == 401
    r = await client.post(f"{API}/auth/login", json={"phone": "+22891000001", "password": "faux"})
    assert r.status_code == 423
    r = await client.post(f"{API}/auth/login", json={"phone": "+22891000001", "password": "Motdepasse-1234"})
    assert r.status_code == 423  # même le bon mot de passe est refusé pendant le blocage


async def test_admin_unlocks_locked_account(client, headers):
    admin = await headers("admin")
    created = await _create_user(client, admin, "deblocage.tg", ["agent"], phone="+22891000009")
    user_id = created["id"]
    for _ in range(5):
        await client.post(f"{API}/auth/login", json={"phone": "+22891000009", "password": "faux"})
    item = (await client.get(f"{API}/users/{user_id}", headers=admin)).json()
    assert item["locked"] is True and item["role"] == "agent" and item["country"] == "TG"
    r = await client.patch(f"{API}/users/{user_id}", headers=admin, json={"unlock": True})
    assert r.status_code == 200 and r.json()["locked"] is False
    r = await client.post(f"{API}/auth/login", json={"phone": "+22891000009", "password": "Motdepasse-1234"})
    assert r.status_code == 200


async def test_agencies_and_bootstrap_follow_scope(client, headers):
    admin = await headers("admin")
    all_tg = (await client.get(f"{API}/agencies", headers=admin)).json()
    assert len(all_tg) >= 2 and all(a["country"] == "TG" for a in all_tg)
    boot = (await client.get(f"{API}/bootstrap", headers=admin)).json()
    assert {a["id"] for a in boot["agencies"]} == {a["id"] for a in all_tg if a["active"]}
    assert any(a["fullName"] for a in boot["agents"])
    agent = await headers("agent")  # un agent ne voit que son agence
    assert len((await client.get(f"{API}/agencies", headers=agent)).json()) == 1


async def test_refresh_rotation_and_reuse_detection(client):
    tokens = await login(client, "comptable")
    first = tokens["refreshToken"]
    r = await client.post(f"{API}/auth/refresh", json={"refreshToken": first})
    assert r.status_code == 200
    second = r.json()["refreshToken"]
    assert second != first
    # Rejouer l'ancien jeton = vol probable : toute la famille est révoquée, y compris le nouveau.
    assert (await client.post(f"{API}/auth/refresh", json={"refreshToken": first})).status_code == 401
    assert (await client.post(f"{API}/auth/refresh", json={"refreshToken": second})).status_code == 401


async def test_two_factor_flow(client, headers):
    await _create_user(client, await headers("admin"), "deuxfa.tg", ["comptable"], phone="+22891000002",
                       twoFactorEnabled=True)
    r = await client.post(f"{API}/auth/login", json={"phone": "+22891000002", "password": "Motdepasse-1234"})
    body = r.json()
    assert r.status_code == 200 and body["twoFactorRequired"] is True and "accessToken" not in body
    bad = await client.post(f"{API}/auth/2fa/verify", json={"challengeId": body["challengeId"], "country": "TG",
                                                            "code": "000000" if body["devCode"] != "000000" else "111111"})
    assert bad.status_code == 401
    ok = await client.post(f"{API}/auth/2fa/verify", json={"challengeId": body["challengeId"], "country": "TG",
                                                           "code": body["devCode"]})
    assert ok.status_code == 200 and ok.json()["user"]["role"] == "comptable"


async def test_login_with_phone_without_country_finds_the_right_database(client):
    tokens = await login(client, PHONES["agent_ml"])
    assert tokens["user"]["country"] == "ML"


# ── Appareils ──────────────────────────────────────────────────────────────────────────

async def test_wiped_device_is_refused_at_next_sync(client, headers):
    agent = await headers("agent")
    fingerprint = "tablette-test-0001"
    r = await client.post(f"{API}/devices/register", headers=agent, json={"fingerprint": fingerprint, "label": "Tablette"})
    assert r.status_code == 201
    device_id = r.json()["id"]
    admin = await headers("admin")
    assert (await client.post(f"{API}/devices/{device_id}/wipe", headers=admin, json={"reason": ""})).status_code == 422
    r = await client.post(f"{API}/devices/{device_id}/wipe", headers=admin, json={"reason": "Tablette volée"})
    assert r.status_code == 200 and r.json()["status"] == "wiped"
    r = await client.get(f"{API}/bootstrap", headers={**agent, "X-Device-Id": fingerprint})
    assert r.status_code == 423 and r.json()["code"] == "appareil_bloque"
    # Sans cet appareil, le compte reste utilisable (autre appareil)
    assert (await client.get(f"{API}/bootstrap", headers=agent)).status_code == 200


# ── Audit infalsifiable ────────────────────────────────────────────────────────────────

async def test_audit_rows_cannot_be_updated(client, headers):
    await login(client, "admin_ne")  # crée au moins une ligne d'audit au Niger
    async with databases.session("NE") as s:
        with pytest.raises(Exception, match="ajout seul"):
            await s.execute(text("UPDATE audit_log SET reason = 'falsifié' WHERE seq = (SELECT min(seq) FROM audit_log)"))
        await s.rollback()


async def test_tampering_with_audit_is_detected(client):
    await login(client, "admin_ne")
    async with databases.session("NE") as s:
        assert (await verify_chain(s)).ok
        await s.commit()
        seq = (await s.execute(text("SELECT min(seq) FROM audit_log"))).scalar_one()
        original = (await s.execute(text("SELECT reason FROM audit_log WHERE seq = :s"), {"s": seq})).scalar_one()
        # Falsification par un administrateur de base qui contourne le déclencheur…
        await s.execute(text("ALTER TABLE audit_log DISABLE TRIGGER audit_log_no_change"))
        await s.execute(text("UPDATE audit_log SET reason = 'falsifié' WHERE seq = :s"), {"s": seq})
        await s.commit()
        report = await verify_chain(s)
        assert not report.ok and report.broken_at == seq
        await s.commit()
        # …remise en état pour les autres tests
        await s.execute(text("UPDATE audit_log SET reason = :r WHERE seq = :s"), {"r": original, "s": seq})
        await s.execute(text("ALTER TABLE audit_log ENABLE TRIGGER audit_log_no_change"))
        await s.commit()
        assert (await verify_chain(s)).ok


async def test_sensitive_changes_require_a_reason(client, headers):
    admin = await headers("admin")
    user = await _create_user(client, admin, "motif.tg", ["agent"])
    r = await client.patch(f"{API}/users/{user['id']}", headers=admin, json={"roles": ["magasinier"]})
    assert r.status_code == 422 and r.json()["code"] == "motif_obligatoire"
    r = await client.patch(f"{API}/users/{user['id']}", headers=admin,
                           json={"roles": ["magasinier"], "reason": "Changement de poste"})
    assert r.status_code == 200 and r.json()["roles"] == ["magasinier"]
    audit = (await client.get(f"{API}/audit", headers=admin, params={"objectId": user["id"]})).json()["items"]
    assert audit[0]["action"] == "user.update" and audit[0]["reason"] == "Changement de poste"


async def test_recycle_bin_restores_a_deleted_user(client, headers):
    admin = await headers("admin")
    user = await _create_user(client, admin, "corbeille.tg", ["agent"])
    r = await client.request("DELETE", f"{API}/users/{user['id']}", headers=admin, json={"reason": "Départ"})
    assert r.status_code == 204
    assert (await client.get(f"{API}/users/{user['id']}", headers=admin)).status_code == 404
    item = next(i for i in (await client.get(f"{API}/recycle-bin", headers=admin)).json()["items"]
                if i["objectId"] == user["id"])
    assert (await client.post(f"{API}/recycle-bin/{item['id']}/restore", headers=admin)).status_code == 200
    assert (await client.get(f"{API}/users/{user['id']}", headers=admin)).status_code == 200


# ── Paramètres d'apparence ─────────────────────────────────────────────────────────────

async def test_appearance_is_public_per_country_and_admin_only(client, headers):
    colors = {"brand": "#0B5D3B", "action": "#0B6B43", "accent": "#F2C200", "signal": "#C8102E"}
    r = await client.put(f"{API}/settings/appearance", headers=await headers("comptable"), json=colors)
    assert r.status_code == 403
    r = await client.put(f"{API}/settings/appearance", headers=await headers("admin"), json={**colors, "brand": "rouge"})
    assert r.status_code == 422
    r = await client.put(f"{API}/settings/appearance", headers=await headers("admin"), json=colors)
    assert r.status_code == 200 and r.json()["colors"] == colors
    # Lecture sans jeton (écran de connexion), isolée par pays.
    assert (await client.get(f"{API}/settings/appearance", params={"country": "TG"})).json()["colors"] == colors
    assert (await client.get(f"{API}/settings/appearance", params={"country": "NE"})).json()["colors"] is None
    assert (await client.get(f"{API}/settings/appearance", params={"country": "ZZ"})).status_code == 404


# ── Rôles : pas d'élévation de privilèges ──────────────────────────────────────────────

async def test_country_admin_cannot_grant_central_rights_to_own_role(client, headers):
    admin = await headers("admin")
    roles = (await client.get(f"{API}/roles", headers=admin)).json()
    own = next(r for r in roles if r["code"] == "admin")
    r = await client.put(f"{API}/roles/{own['id']}/permissions", headers=admin,
                         json={"permissions": [*own["permissions"], "central.payment_plans:update"], "reason": "Essai"})
    assert r.status_code == 403 and r.json()["code"] == "escalade"
    r = await client.put(f"{API}/roles/{own['id']}/permissions", headers=admin, json={
        "permissions": [p for p in own["permissions"] if p != "security.roles:update"], "reason": "Essai"})
    assert r.status_code == 403 and r.json()["code"] == "auto_blocage"
    r = await client.post(f"{API}/roles", headers=admin, json={
        "code": "pirate", "label": "Pirate", "permissions": ["central.config:update"]})
    assert r.status_code == 403
    # Un rôle avec des droits détenus par l'administrateur est accepté, motif obligatoire pour le modifier.
    r = await client.post(f"{API}/roles", headers=admin, json={
        "code": "lecteur_audit", "label": "Lecteur d'audit", "permissions": ["security.audit:view"]})
    assert r.status_code == 201, r.text
    role_id = r.json()["id"]
    r = await client.put(f"{API}/roles/{role_id}/permissions", headers=admin, json={"permissions": [], "reason": ""})
    assert r.status_code == 422


async def test_device_list_shows_owner_name(client, headers):
    agent = await headers("agent")
    r = await client.post(f"{API}/devices/register", headers=agent,
                          json={"fingerprint": "tel-liste-001", "label": "Tecno Spark", "platform": "android"})
    assert r.status_code == 201, r.text
    items = (await client.get(f"{API}/devices", headers=await headers("admin"), params={"size": 500})).json()["items"]
    mine = next(d for d in items if d["fingerprint"] == "tel-liste-001")
    assert mine["userLabel"]


# ── Connexion par e-mail ───────────────────────────────────────────────────────────────

async def test_login_with_email_any_case(client, headers):
    r = await client.post(f"{API}/auth/login", json={"identifier": "Admin.TG@gid.demo", "password": "password"})
    assert r.status_code == 200, r.text
    assert r.json()["user"]["email"] == "admin.tg@gid.demo" and r.json()["user"]["country"] == "TG"
    # Compte du Niger trouvé sans préciser le pays.
    r = await client.post(f"{API}/auth/login", json={"identifier": "admin.ne@gid.demo", "password": "password"})
    assert r.status_code == 200 and r.json()["user"]["country"] == "NE"
    r = await client.post(f"{API}/auth/login", json={"identifier": "admin.tg@gid.demo", "password": "faux"})
    assert r.status_code == 401 and "identifier" in r.json()["fields"]


async def test_admin_sets_email_and_duplicates_are_refused(client, headers):
    admin = await headers("admin")
    user = await _create_user(client, admin, "courriel.tg", ["agent"], email="Agent.Courriel@exemple.tg")
    assert user["email"] == "agent.courriel@exemple.tg"
    r = await client.post(f"{API}/auth/login", json={"identifier": "agent.courriel@exemple.tg", "password": "Motdepasse-1234"})
    assert r.status_code == 200
    r = await client.post(f"{API}/users", headers=admin, json={"identifier": "doublon.tg", "fullName": "Doublon",
                                                               "roles": ["agent"], "email": "agent.courriel@exemple.tg"})
    assert r.status_code == 409
    r = await client.post(f"{API}/users", headers=admin, json={"identifier": "mauvais.tg", "fullName": "Mauvais",
                                                               "roles": ["agent"], "email": "pas-un-email"})
    assert r.status_code == 422


async def test_dev_admin_logs_in_by_email(client):
    r = await client.post(f"{API}/auth/login", json={"identifier": "admin@gmail.com", "password": "password123"})
    assert r.status_code == 200, r.text
    assert r.json()["user"]["roles"] == ["admin_central"]


# ── Changement de pays (en-tête X-Country) ─────────────────────────────────────────────

async def test_group_admin_switches_country_and_data_follow(client, headers):
    central = await headers("admin_central")
    ne = {**central, "X-Country": "NE"}
    boot = (await client.get(f"{API}/bootstrap", headers=ne)).json()
    assert boot["country"] == "NE"
    ne_agencies = (await client.get(f"{API}/agencies", headers=ne)).json()
    assert ne_agencies and all(a["country"] == "NE" for a in ne_agencies)
    tg_agencies = (await client.get(f"{API}/agencies", headers=central)).json()
    assert {a["id"] for a in ne_agencies}.isdisjoint({a["id"] for a in tg_agencies})
    users = (await client.get(f"{API}/users", headers=ne, params={"size": 500})).json()["items"]
    assert users and all(u["country"] == "NE" for u in users)
    # Le compte reste celui du Togo pour /auth (il n'existe que dans sa base).
    me = await client.get(f"{API}/auth/me", headers=ne)
    assert me.status_code == 200 and me.json()["user"]["country"] == "TG"
    assert (await client.get(f"{API}/agencies", headers={**central, "X-Country": "ZZ"})).status_code == 404


async def test_country_admin_cannot_switch_country(client, headers):
    r = await client.get(f"{API}/bootstrap", headers={**await headers("admin"), "X-Country": "NE"})
    assert r.status_code == 403 and r.json()["code"] == "pays_interdit"
    # Même pays que le sien : accepté.
    assert (await client.get(f"{API}/bootstrap", headers={**await headers("admin"), "X-Country": "TG"})).status_code == 200
