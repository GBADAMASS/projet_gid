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
