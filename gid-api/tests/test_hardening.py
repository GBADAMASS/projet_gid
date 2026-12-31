"""Durcissement du socle : secrets chiffrés, appareils autorisés, pilotes d'envoi, garde-fous de production."""
import pytest
from sqlalchemy import select

from app.core.config import Settings, get_settings
from app.core.security import ENC_PREFIX, decrypt_secret, encrypt_secret
from app.db.session import databases
from app.modules.integrations.models import WebhookSubscription
from app.modules.integrations.notifications import ChannelNotConfigured, ProvidersDriver

from .test_integrations import _subscription

API = "/api/v1"


async def test_webhook_secret_is_encrypted_at_rest(client, headers):
    sub_id, secret = await _subscription(client, headers, "client.created", "https://chiffre.test/hook")
    async with databases.session("NE") as s:
        stored = (await s.execute(select(WebhookSubscription.secret).where(WebhookSubscription.id == sub_id))).scalar_one()
    assert stored.startswith(ENC_PREFIX) and secret not in stored
    assert decrypt_secret(stored) == secret
    assert decrypt_secret("valeur-en-clair") == "valeur-en-clair"  # rangée avant le chiffrement
    assert encrypt_secret("x") != encrypt_secret("x")  # vecteur d'initialisation aléatoire


@pytest.fixture
def devices_enforced():
    settings = get_settings()
    settings.enforce_devices = True
    yield settings
    settings.enforce_devices = False


async def _new_field_agent(client, headers, identifier: str, phone: str) -> None:
    r = await client.post(f"{API}/users", headers=await headers("admin"), json={
        "identifier": identifier, "fullName": identifier.title(), "roles": ["agent"], "phone": phone,
        "password": "Motdepasse-1234"})
    assert r.status_code == 201, r.text


async def test_field_agent_is_bound_to_registered_device(client, headers, devices_enforced):
    await _new_field_agent(client, headers, "terrain.tg", "+22891000020")
    creds = {"phone": "+22891000020", "password": "Motdepasse-1234"}

    r = await client.post(f"{API}/auth/login", json=creds)
    assert r.status_code == 403 and r.json()["code"] == "appareil_requis"

    r = await client.post(f"{API}/auth/login", json={**creds, "deviceId": "tel-terrain-1"})
    assert r.status_code == 200, r.text  # premier téléphone : enregistré automatiquement
    token = r.json()["accessToken"]
    assert (await client.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {token}"})).status_code == 200

    r = await client.post(f"{API}/auth/login", json={**creds, "deviceId": "tel-terrain-2"})
    assert r.status_code == 403 and r.json()["code"] == "appareil_non_autorise"

    # Un autre utilisateur ne peut pas reprendre ce téléphone.
    await _new_field_agent(client, headers, "terrain2.tg", "+22891000021")
    r = await client.post(f"{API}/auth/login", json={"phone": "+22891000021", "password": "Motdepasse-1234",
                                                     "deviceId": "tel-terrain-1"})
    assert r.status_code == 403 and r.json()["code"] == "appareil_autre_compte"

    # Le superviseur verrouille l'ancien téléphone : le nouveau est alors accepté.
    sup = await headers("admin")
    devices = (await client.get(f"{API}/devices", headers=sup, params={"size": 500})).json()["items"]
    old = next(d for d in devices if d["fingerprint"] == "tel-terrain-1")
    r = await client.post(f"{API}/devices/{old['id']}/lock", headers=sup, json={"reason": "Téléphone perdu"})
    assert r.status_code == 200, r.text
    r = await client.post(f"{API}/auth/login", json={**creds, "deviceId": "tel-terrain-2"})
    assert r.status_code == 200, r.text
    # L'ancien jeton, lié au téléphone verrouillé, ne passe plus.
    assert (await client.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {token}"})).status_code == 423


async def test_office_roles_are_not_device_bound(client, devices_enforced):
    r = await client.post(f"{API}/auth/login", json={"phone": "+22890001122", "password": "password"})
    assert r.status_code == 200


async def test_providers_driver_skips_unconfigured_channels():
    settings = get_settings()
    assert not settings.sms_http_url and not settings.whatsapp_token and not settings.smtp_host
    for channel in ("sms", "whatsapp", "email", "pigeon"):
        with pytest.raises(ChannelNotConfigured):
            await ProvidersDriver().send(channel, "+22890000000", "test")


def test_production_refuses_development_settings():
    dev = Settings(APP_ENV="production")
    assert {"jwt_secret", "config_signing_key", "secrets_key", "enforce_2fa", "notify_driver"} <= set(
        dev.production_problems())
    ok = Settings(APP_ENV="production", JWT_SECRET="j" * 40, CONFIG_SIGNING_KEY="c" * 40, SECRETS_KEY="s" * 40, WEBHOOK_MM_SECRET="w" * 40,
                  ENFORCE_2FA=True, NOTIFY_DRIVER="providers")
    assert ok.production_problems() == []
