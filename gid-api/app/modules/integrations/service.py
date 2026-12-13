"""Intégrations (module 3) : clients d'API, événements, webhooks signés, supervision.

Publier un événement depuis un module (dans SA transaction, livraison asynchrone par le worker) :

    from app.modules.integrations.service import emit
    await emit(session, "payment.validated", {"paymentId": str(p.id), "amount": p.amount, "currency": "XOF"})
"""
import json
import logging
import secrets
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any
from uuid import UUID

import httpx
from fastapi import Header, Request
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import AppError, Forbidden, Unauthorized
from app.core.ids import uuid7
from app.core.security import decrypt_secret, hmac_signature, random_token, sha256
from app.db.session import CENTRAL, databases
from app.modules.integrations.models import ApiClient, WebhookDelivery, WebhookSubscription

log = logging.getLogger("gid.integrations")

MAX_ATTEMPTS = 8           # 1, 2, 4, 8… minutes entre deux essais, puis échec et alerte
TIMEOUT_S = 10.0


# ── Jetons d'API ───────────────────────────────────────────────────────────────────────

def make_token(country: str) -> tuple[str, str, str]:
    """→ (jeton complet affiché une fois, préfixe public, hash stocké)."""
    prefix = f"gid_{country.lower()}_{secrets.token_hex(4)}"  # hexadécimal : jamais de « _ » parasite
    secret = random_token(32)
    token = f"{prefix}.{secret}"
    return token, prefix, sha256(token)


@dataclass
class ApiPrincipal:
    client_id: UUID
    name: str
    country: str
    modules: list[str]
    actions: list[str]
    session: AsyncSession

    def allows(self, module: str, action: str) -> bool:
        return module in self.modules and action in self.actions


async def _rate_limit(prefix: str, limit: int) -> None:
    """Limitation du débit par client (Redis). Sans Redis, on laisse passer en le signalant dans les journaux."""
    try:
        import redis.asyncio as redis
        r = redis.from_url(get_settings().redis_url)
        key = f"ratelimit:{prefix}:{int(datetime.now(UTC).timestamp() // 60)}"
        count = await r.incr(key)
        if count == 1:
            await r.expire(key, 70)
        await r.aclose()
    except Exception as exc:  # noqa: BLE001
        log.warning("Limitation de débit indisponible : %s", exc)
        return
    if count > limit:
        raise AppError("Limite de requêtes atteinte pour ce client d'API.", code="debit", status_code=429)


def api_client(module: str, action: str = "view") -> Callable[..., Any]:
    """Dépendance des routes ouvertes aux applications greffées : en-tête X-Api-Key."""

    async def dependency(x_api_key: Annotated[str | None, Header(alias="X-Api-Key")] = None):
        if not x_api_key or "." not in x_api_key:
            raise Unauthorized("Clé d'API manquante ou invalide.", code="cle_api")
        prefix = x_api_key.split(".", 1)[0]
        parts = prefix.split("_")
        country = parts[1].upper() if len(parts) == 3 else ""
        if country not in get_settings().countries:
            raise Unauthorized("Clé d'API invalide.", code="cle_api")
        async with databases.session(country) as session:
            client = (await session.execute(select(ApiClient).where(ApiClient.token_prefix == prefix))).scalar_one_or_none()
            now = datetime.now(UTC)
            if client is None or client.token_hash != sha256(x_api_key) or client.revoked_at or \
                    (client.expires_at and client.expires_at < now):
                raise Unauthorized("Clé d'API invalide, expirée ou révoquée.", code="cle_api")
            if not (module in client.modules and action in client.actions):
                raise Forbidden("Cette clé d'API n'a pas accès à cette ressource.", code="portee_api")
            await _rate_limit(prefix, client.rate_limit_per_minute)
            client.last_used_at = now
            await session.commit()
            yield ApiPrincipal(client.id, client.name, country, client.modules, client.actions, session)

    return dependency


# ── Événements et webhooks ─────────────────────────────────────────────────────────────

async def emit(session: AsyncSession, event: str, data: dict[str, Any], *, country: str | None = None) -> UUID:
    """Crée une livraison par abonnement actif (même transaction que l'action métier : rien n'est perdu)."""
    event_id = uuid7()
    subs = (await session.execute(select(WebhookSubscription.id).where(
        WebhookSubscription.event == event, WebhookSubscription.active.is_(True)))).scalars().all()
    payload = {"id": str(event_id), "event": event, "country": country, "occurredAt": datetime.now(UTC).isoformat(),
               "data": json.loads(json.dumps(data, default=str))}
    for sub_id in subs:
        await session.execute(insert(WebhookDelivery).values(subscription_id=sub_id, event=event, event_id=event_id,
                                                             payload=payload).on_conflict_do_nothing())
    return event_id


def backoff(attempts: int) -> timedelta:
    return timedelta(minutes=2 ** max(0, attempts - 1))


async def deliver_pending(session: AsyncSession, *, transport: httpx.AsyncBaseTransport | None = None,
                          limit: int = 50, now: datetime | None = None) -> dict[str, int]:
    """Livre les webhooks dus. Signature HMAC (en-tête X-GID-Signature), réessais à attente croissante."""
    now = now or datetime.now(UTC)
    rows = list((await session.execute(
        select(WebhookDelivery, WebhookSubscription).join(WebhookSubscription)
        .where(WebhookDelivery.status == "pending", WebhookDelivery.next_attempt_at <= now)
        .order_by(WebhookDelivery.next_attempt_at).limit(limit)
        .with_for_update(of=WebhookDelivery, skip_locked=True))).all())
    stats = {"succeeded": 0, "retry": 0, "failed": 0}
    async with httpx.AsyncClient(transport=transport, timeout=TIMEOUT_S) as client:
        for delivery, sub in rows:
            body = json.dumps(delivery.payload, separators=(",", ":"), ensure_ascii=False).encode()
            headers = {"Content-Type": "application/json", "X-GID-Event": delivery.event,
                       "X-GID-Delivery": str(delivery.id), "Idempotency-Key": str(delivery.event_id),
                       "X-GID-Signature": hmac_signature(decrypt_secret(sub.secret), body, int(now.timestamp()))}
            delivery.attempts += 1
            try:
                resp = await client.post(sub.url, content=body, headers=headers)
                delivery.last_status_code = resp.status_code
                ok = 200 <= resp.status_code < 300
                delivery.last_error = None if ok else resp.text[:500]
            except httpx.HTTPError as exc:
                ok, delivery.last_error = False, f"{type(exc).__name__}: {exc}"[:500]
            if ok:
                delivery.status, delivery.delivered_at = "succeeded", now
                stats["succeeded"] += 1
            elif delivery.attempts >= MAX_ATTEMPTS:
                delivery.status = "failed"
                stats["failed"] += 1
                await _alert_failure(session, delivery)
            else:
                delivery.next_attempt_at = now + backoff(delivery.attempts)
                stats["retry"] += 1
    await session.commit()
    return stats


async def _alert_failure(session: AsyncSession, delivery: WebhookDelivery) -> None:
    """Alerte des administrateurs du pays (notification interne)."""
    from app.modules.integrations.notifications import enqueue
    from app.modules.security.models import Role, User
    admins = (await session.execute(select(User).where(User.roles.any(Role.code == "admin"),
                                                       User.status == "active"))).scalars()
    for admin in admins:
        await enqueue(session, channel="email" if "@" in admin.identifier else "sms",
                      recipient=admin.identifier if "@" in admin.identifier else (admin.phone or admin.identifier),
                      template="ops.webhook_failed", variables={"event": delivery.event},
                      idempotency_key=f"webhook-failed-{delivery.id}-{admin.id}")
    log.error("Webhook %s en échec définitif après %s essais.", delivery.id, delivery.attempts)


# ── Supervision technique ──────────────────────────────────────────────────────────────

async def health() -> dict[str, Any]:
    import time

    from sqlalchemy import text
    out: dict[str, Any] = {"status": "ok", "services": {}}
    for key in [CENTRAL, *databases.countries()]:
        started = time.perf_counter()
        try:
            async with databases.session(key) as s:
                await s.execute(text("SELECT 1"))
            out["services"][f"db_{key.lower()}"] = {"status": "ok", "latencyMs": round((time.perf_counter() - started) * 1000, 1)}
        except Exception as exc:  # noqa: BLE001
            out["status"] = "degraded"
            out["services"][f"db_{key.lower()}"] = {"status": "down", "error": str(exc)[:200]}
    try:
        import redis.asyncio as redis
        started = time.perf_counter()
        r = redis.from_url(get_settings().redis_url)
        await r.ping()
        await r.aclose()
        out["services"]["redis"] = {"status": "ok", "latencyMs": round((time.perf_counter() - started) * 1000, 1)}
    except Exception as exc:  # noqa: BLE001
        out["status"] = "degraded"
        out["services"]["redis"] = {"status": "down", "error": str(exc)[:200]}
    return out


async def record_error(request: Request, exc: Exception) -> None:
    """Trace une erreur 500 dans la base centrale (sans données métier). Ne lève jamais."""
    try:
        from app.db.shared_models import ErrorEvent
        async with databases.session(CENTRAL) as s:
            s.add(ErrorEvent(method=request.method, path=request.url.path[:300], error_type=type(exc).__name__,
                             message=str(exc)[:2000]))
            await s.commit()
    except Exception:  # noqa: BLE001
        log.exception("Impossible d'enregistrer l'erreur")
