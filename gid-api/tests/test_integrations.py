"""Module 3 · Intégrations, notifications et exploitation : critères d'acceptation."""
from datetime import UTC, datetime, timedelta

import httpx
from sqlalchemy import select

from app.core.idempotency import run_idempotent
from app.core.security import verify_hmac_signature
from app.db.session import databases
from app.modules.integrations.models import NotificationOutbox, WebhookDelivery
from app.modules.integrations.notifications import LogDriver, dispatch_pending
from app.modules.integrations.service import MAX_ATTEMPTS, deliver_pending, emit

API = "/api/v1"


async def _api_client(client, h, modules=("integrations",), actions=("view",)) -> dict:
    r = await client.post(f"{API}/integrations/clients", headers=h,
                          json={"name": "Appli greffée", "modules": list(modules), "actions": list(actions)})
    assert r.status_code == 201, r.text
    return r.json()


async def test_api_token_is_limited_to_its_country(client, headers):
    created = await _api_client(client, await headers("admin"))
    token = created["token"]
    assert created["client"]["tokenPrefix"].startswith("gid_tg_")
    r = await client.get(f"{API}/integrations/ping", headers={"X-Api-Key": token})
    assert r.status_code == 200 and r.json()["country"] == "TG"
    # Le même secret présenté comme une clé d'un autre pays : refusé (la clé désigne sa seule base)
    forged = token.replace("gid_tg_", "gid_ne_", 1)
    assert (await client.get(f"{API}/integrations/ping", headers={"X-Api-Key": forged})).status_code == 401
    # Hors de sa portée (module non accordé)
    other = await _api_client(client, await headers("admin"), modules=("stock",))
    assert (await client.get(f"{API}/integrations/ping", headers={"X-Api-Key": other["token"]})).status_code == 403
    # Révoquée : refusée
    await client.request("DELETE", f"{API}/integrations/clients/{created['client']['id']}",
                         headers=await headers("admin"), json={"reason": "Fin du partenariat"})
    assert (await client.get(f"{API}/integrations/ping", headers={"X-Api-Key": token})).status_code == 401


async def _subscription(client, headers, event: str, url: str) -> tuple[str, str]:
    h = await headers("admin_ne")
    api = await _api_client(client, h)
    r = await client.post(f"{API}/integrations/webhooks", headers=h,
                          json={"apiClientId": api["client"]["id"], "event": event, "url": url})
    assert r.status_code == 201, r.text
    return r.json()["subscription"]["id"], r.json()["secret"]


async def test_webhook_subscription_lifecycle(client, headers):
    """Gestion des abonnements : désactivation, suppression douce, événement de test."""
    h = await headers("admin_ne")
    sub_id, _ = await _subscription(client, headers, "client.created", "https://recepteur.test/hook2")

    # Désactivation : plus aucune livraison pour cet abonnement
    r = await client.patch(f"{API}/integrations/webhooks/{sub_id}", headers=h, json={"active": False})
    assert r.status_code == 200 and r.json()["active"] is False, r.text

    # Événement de test : accepté même désactivé (l'abonnement existe)
    r = await client.post(f"{API}/integrations/webhooks/{sub_id}/test", headers=h)
    assert r.status_code == 202 and r.json()["event"] == "test.ping", r.text

    # Suppression : désactivation douce motivée, l'historique est conservé
    r = await client.request("DELETE", f"{API}/integrations/webhooks/{sub_id}", headers=h,
                             json={"reason": "Abonnement inutilisé"})
    assert r.status_code == 204, r.text
    r = await client.get(f"{API}/integrations/webhooks", headers=h)
    sub = next(s for s in r.json() if s["id"] == sub_id)
    assert sub["active"] is False

    # Droits : un rôle sans droit webhooks est refusé
    r = await client.patch(f"{API}/integrations/webhooks/{sub_id}", headers=await headers("client"),
                           json={"active": True})
    assert r.status_code == 403


async def test_webhook_signature_is_verifiable_by_receiver(client, headers):
    _, secret = await _subscription(client, headers, "client.created", "https://recepteur.test/hook")
    received: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        received.append(request)
        return httpx.Response(200)

    async with databases.session("NE") as s:
        await emit(s, "client.created", {"clientId": "démo"}, country="NE")
        await s.commit()
        now = datetime.now(UTC)
        stats = await deliver_pending(s, transport=httpx.MockTransport(handler), now=now)
    assert stats["succeeded"] >= 1
    req = received[-1]
    header = req.headers["X-GID-Signature"]
    assert verify_hmac_signature(secret, req.content, header, now=int(now.timestamp()))
    assert not verify_hmac_signature(secret, req.content + b" ", header, now=int(now.timestamp()))
    assert not verify_hmac_signature("autre-secret", req.content, header, now=int(now.timestamp()))


async def test_failing_webhook_is_retried_then_failed_with_alert(client, headers):
    sub_id, _ = await _subscription(client, headers, "sale.created", "https://en-panne.test/hook")
    transport = httpx.MockTransport(lambda request: httpx.Response(503, text="indisponible"))
    async with databases.session("NE") as s:
        await emit(s, "sale.created", {"saleId": "démo"}, country="NE")
        await s.commit()
        now = datetime.now(UTC)
        for _ in range(MAX_ATTEMPTS):
            await deliver_pending(s, transport=transport, now=now)
            now += timedelta(days=1)  # au-delà de toute attente de réessai
        d = (await s.execute(select(WebhookDelivery).where(WebhookDelivery.subscription_id == sub_id))).scalar_one()
        assert d.status == "failed" and d.attempts == MAX_ATTEMPTS and d.last_status_code == 503
        alerts = (await s.execute(select(NotificationOutbox).where(
            NotificationOutbox.idempotency_key.like(f"webhook-failed-{d.id}-%")))).scalars().all()
        assert alerts, "les administrateurs du pays doivent être alertés"


async def test_retry_waits_longer_each_time(client, headers):
    sub_id, _ = await _subscription(client, headers, "stock.moved", "https://lent.test/hook")
    transport = httpx.MockTransport(lambda request: httpx.Response(500))
    async with databases.session("NE") as s:
        await emit(s, "stock.moved", {"moveId": "démo"}, country="NE")
        await s.commit()
        now = datetime.now(UTC)
        await deliver_pending(s, transport=transport, now=now)
        d = (await s.execute(select(WebhookDelivery).where(WebhookDelivery.subscription_id == sub_id))).scalar_one()
        first_wait = d.next_attempt_at - now
        later = d.next_attempt_at
        await deliver_pending(s, transport=transport, now=later)
        await s.refresh(d)
        assert d.next_attempt_at - later > first_wait


async def test_notifications_are_sent_once_with_fallback(client, headers):
    async with databases.session("TG") as s:
        from app.modules.integrations.notifications import enqueue
        for _ in range(2):  # même clé d'idempotence : une seule notification
            await enqueue(s, channel="whatsapp", recipient="+22890123456", template="payment.validated",
                          variables={"montant": "15 000 FCFA", "date": "13/12/2026", "solde": "45 000 FCFA"},
                          idempotency_key="test-notif-1")
        await s.commit()
        LogDriver.sent.clear()
        await dispatch_pending(s, "TG")
        rows = (await s.execute(select(NotificationOutbox).where(NotificationOutbox.idempotency_key == "test-notif-1"))).scalars().all()
    assert len(rows) == 1 and rows[0].status == "sent" and rows[0].sent_channel == "whatsapp"
    assert any("15 000 FCFA" in text for _, _, text in LogDriver.sent)


async def test_idempotent_writes_replay_the_same_answer():
    calls = []

    async def handler() -> dict:
        calls.append(1)
        return {"id": len(calls)}

    async with databases.session("ML") as s:
        first = await run_idempotent(s, "test.op", "cle-1", {"a": 1}, handler)
        again = await run_idempotent(s, "test.op", "cle-1", {"a": 1}, handler)
        await s.commit()
        assert first == again == {"id": 1} and len(calls) == 1
        try:
            await run_idempotent(s, "test.op", "cle-1", {"a": 2}, handler)
            raise AssertionError("une clé réutilisée avec un autre contenu doit être refusée")
        except Exception as exc:  # noqa: BLE001
            assert getattr(exc, "status_code", None) == 409


async def test_health_reports_every_database(client):
    r = await client.get(f"{API}/ops/health")
    assert r.status_code == 200
    assert {"db_central", "db_tg", "db_ne", "db_ml", "redis"} <= set(r.json()["services"])
