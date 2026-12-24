"""Module ESP · Espace client : critères d'acceptation."""
from datetime import date

API = "/api/v1"


async def test_portal_otp_registration_preferences_simulation_and_interest(client, headers):
    # 1. Inscription client par OTP
    otp_req = await client.post(f"{API}/auth/register/otp", json={
        "phone": "+22890998877", "country": "TG", "channel": "sms",
    })
    assert otp_req.status_code == 200, otp_req.text
    code = otp_req.json()["devCode"]

    # Mauvais code refusé
    bad_ver = await client.post(f"{API}/auth/register/verify", json={"phone": "+22890998877", "code": "000000"})
    assert bad_ver.status_code == 401

    # Bon code -> jeton de vérification
    ver = await client.post(f"{API}/auth/register/verify", json={"phone": "+22890998877", "code": code})
    assert ver.status_code == 200
    v_token = ver.json()["verificationToken"]

    # Finalisation du compte client
    comp = await client.post(f"{API}/auth/register/complete", json={
        "verificationToken": v_token, "password": "Password123", "fullName": "Kodjo Client Test",
    })
    assert comp.status_code == 201, comp.text
    c_headers = {"Authorization": f"Bearer {comp.json()['token']}"}

    # 2. Préférences de notification
    pref = await client.put(f"{API}/portal/preferences", headers=c_headers,
                            json={"preferredChannel": "whatsapp", "sms": True, "whatsapp": True, "email": False})
    assert pref.status_code == 200 and pref.json()["preferredChannel"] == "whatsapp"

    # 3. Simulation d'échelonnement & manifestation d'intérêt sur un article du catalogue
    h_admin = await headers("admin")
    art = (await client.get(f"{API}/catalog/articles", headers=h_admin)).json()["items"][0]
    sim = await client.post(f"{API}/portal/simulate", headers=c_headers, json={"articleId": art["id"]})
    assert sim.status_code == 200, sim.text
    assert sim.json()["salePrice"] == art["salePrice"]

    intr = await client.post(f"{API}/portal/interests", headers=c_headers, json={
        "articleId": art["id"], "message": "Intéressé pour achat ce mois",
    })
    assert intr.status_code == 201 and intr.json()["status"] == "nouveau"

    # 4. Récapitulatif mensuel
    stmt = await client.post(f"{API}/portal/statements/generate", headers=c_headers,
                             params={"month": date.today().replace(day=1).isoformat()})
    assert stmt.status_code == 201 and stmt.json()["filePath"].endswith(".pdf")


async def test_portal_cannot_link_foreign_or_unknown_dossier(client, headers):
    """IDOR : un compte portail ne peut pas se lier au dossier d'un autre client.

    Le lien n'est autorisé que si le téléphone prouvé par OTP correspond au
    téléphone du dossier (module CLI). Sans dossier vérifiable → refus.
    """
    import uuid

    otp_req = await client.post(f"{API}/auth/register/otp", json={
        "phone": "+22890997766", "country": "TG", "channel": "sms",
    })
    code = otp_req.json()["devCode"]
    ver = await client.post(f"{API}/auth/register/verify", json={"phone": "+22890997766", "code": code})
    v_token = ver.json()["verificationToken"]

    # Inscription avec un client_id arbitraire → refus (dossier non vérifiable ici)
    comp = await client.post(f"{API}/auth/register/complete", json={
        "verificationToken": v_token, "password": "Password123", "fullName": "Client Test",
        "clientId": str(uuid.uuid4()),
    })
    assert comp.status_code in (403, 404), comp.text

    # Compte sans dossier, puis tentative de liaison vers un UUID inconnu → refus
    comp2 = await client.post(f"{API}/auth/register/complete", json={
        "verificationToken": v_token, "password": "Password123", "fullName": "Client Test",
    })
    # Le jeton est à usage unique côté compte : si le premier a échoué, réutiliser un nouveau flux
    if comp2.status_code != 201:
        otp_req = await client.post(f"{API}/auth/register/otp", json={
            "phone": "+22890997766", "country": "TG", "channel": "sms",
        })
        ver = await client.post(f"{API}/auth/register/verify",
                                json={"phone": "+22890997766", "code": otp_req.json()["devCode"]})
        comp2 = await client.post(f"{API}/auth/register/complete", json={
            "verificationToken": ver.json()["verificationToken"],
            "password": "Password123", "fullName": "Client Test",
        })
    assert comp2.status_code == 201, comp2.text
    c_headers = {"Authorization": f"Bearer {comp2.json()['token']}"}

    r = await client.post(f"{API}/portal/link-dossier", headers=c_headers,
                          json={"clientId": str(uuid.uuid4())})
    assert r.status_code in (403, 404), r.text
