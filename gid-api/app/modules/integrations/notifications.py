"""Notifications centralisées (API-03).

Les modules n'envoient jamais directement : ils déposent dans la file, dans leur propre transaction.

    await enqueue(session, channel="whatsapp", recipient="+22890123456", template="payment.validated",
                  variables={"montant": "15 000 FCFA"}, idempotency_key=f"pay-{payment.id}")

Le worker Celery envoie, avec repli WhatsApp → SMS → e-mail selon les coordonnées disponibles.
Les textes viennent des modèles du centre de configuration (CFG-05) ; aucune donnée sensible dans le texte.
"""
import logging
import re
from datetime import UTC, datetime
from typing import Any, Protocol

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.modules.integrations.models import NotificationOutbox

log = logging.getLogger("gid.notifications")

FALLBACK_ORDER = ["whatsapp", "sms", "email"]
MAX_ATTEMPTS = 5

# Textes par défaut si le centre n'a pas (encore) de modèle pour ce code.
BUILTIN = {
    "auth.otp": "GID : votre code de connexion est {{ code }}. Il expire dans {{ minutes }} minutes. Ne le communiquez à personne.",
    "ops.webhook_failed": "GID : un webhook n'a pas pu être livré après plusieurs tentatives ({{ event }}).",
}
_VAR = re.compile(r"\{\{\s*([a-z0-9_]+)\s*\}\}")


def render(body: str, variables: dict[str, Any]) -> str:
    return _VAR.sub(lambda m: str(variables.get(m.group(1), "")), body)


class Driver(Protocol):
    async def send(self, channel: str, recipient: str, text: str) -> None: ...


class LogDriver:
    """Développement : écrit le message dans les journaux (aucun envoi réel)."""
    sent: list[tuple[str, str, str]] = []

    async def send(self, channel: str, recipient: str, text: str) -> None:
        LogDriver.sent.append((channel, recipient, text))
        log.info("[%s → %s] %s", channel, recipient, text)


def get_driver() -> Driver:
    driver = get_settings().notify_driver
    if driver == "log":
        return LogDriver()
    # Les pilotes réels (SMS, WhatsApp Business, e-mail) sont à brancher ici (voir README, reste à faire).
    raise NotImplementedError(f"Pilote de notification non disponible : {driver}")


def _channels_for(recipient: str, preferred: str) -> list[str]:
    usable = {"email"} if "@" in recipient else {"whatsapp", "sms", "app"}
    order = [preferred] + [c for c in FALLBACK_ORDER if c != preferred]
    return [c for c in order if c in usable]


async def enqueue(session: AsyncSession, *, channel: str, recipient: str, template: str,
                  variables: dict[str, Any] | None = None, idempotency_key: str | None = None) -> None:
    channels = _channels_for(recipient, channel)
    stmt = insert(NotificationOutbox).values(
        channel=channels[0] if channels else channel, fallbacks=channels[1:], recipient=recipient, template=template,
        variables=variables or {}, idempotency_key=idempotency_key)
    if idempotency_key:
        stmt = stmt.on_conflict_do_nothing(index_elements=["idempotency_key"])
    await session.execute(stmt)


async def _template_text(country: str, code: str, channel: str) -> str:
    try:
        from app.modules.central.service import country_config
        templates = (await country_config(country))["data"]["document_templates"]
    except Exception:  # noqa: BLE001 — sans centre ni cache, on garde le texte intégré
        templates = []
    exact = [t for t in templates if t["code"] == code and t["channel"] == channel]
    if exact:
        return exact[0]["body"]
    return BUILTIN.get(code, code)


async def dispatch_pending(session: AsyncSession, country: str, *, limit: int = 100) -> int:
    """Envoie les notifications en attente. Appelé par le worker ; sûr en concurrence (SKIP LOCKED)."""
    driver = get_driver()
    rows = list((await session.execute(
        select(NotificationOutbox).where(NotificationOutbox.status == "pending").order_by(NotificationOutbox.created_at)
        .limit(limit).with_for_update(skip_locked=True))).scalars())
    for n in rows:
        n.attempts += 1
        for channel in [n.channel, *n.fallbacks]:
            try:
                text = render(await _template_text(country, n.template, channel), n.variables)
                await driver.send(channel, n.recipient, text)
                n.status, n.sent_channel, n.sent_at, n.last_error = "sent", channel, datetime.now(UTC), None
                if n.template.startswith("auth."):
                    n.variables = {}  # un code de connexion ne reste pas en base après l'envoi
                break
            except Exception as exc:  # noqa: BLE001 — on tente le canal suivant
                n.last_error = f"{channel}: {exc}"[:500]
        else:
            if n.attempts >= MAX_ATTEMPTS:
                n.status = "failed"
    await session.commit()
    return len(rows)
