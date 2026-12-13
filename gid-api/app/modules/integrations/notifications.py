"""Notifications centralisées (API-03).

Les modules n'envoient jamais directement : ils déposent dans la file, dans leur propre transaction.

    await enqueue(session, channel="whatsapp", recipient="+22890123456", template="payment.validated",
                  variables={"montant": "15 000 FCFA"}, idempotency_key=f"pay-{payment.id}")

Le worker Celery envoie, avec repli WhatsApp → SMS → e-mail selon les coordonnées disponibles.
Les textes viennent des modèles du centre de configuration (CFG-05) ; aucune donnée sensible dans le texte.
"""
import asyncio
import logging
import re
import smtplib
from datetime import UTC, datetime
from email.message import EmailMessage
from typing import Any, Protocol

import httpx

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


class ChannelNotConfigured(Exception):
    """Canal sans fournisseur configuré : le canal suivant de la chaîne de repli est tenté."""


class ProvidersDriver:
    """Envoi réel : passerelle SMS HTTP, WhatsApp Business Cloud API (Meta) et SMTP, selon la configuration."""

    async def send(self, channel: str, recipient: str, text: str) -> None:
        s = get_settings()
        if channel == "sms":
            if not s.sms_http_url:
                raise ChannelNotConfigured("SMS non configuré (SMS_HTTP_URL)")
            async with httpx.AsyncClient(timeout=15) as http:
                r = await http.post(s.sms_http_url, json={"to": recipient, "from": s.sms_from, "text": text},
                                    headers={"Authorization": f"Bearer {s.sms_http_token}"})
            r.raise_for_status()
        elif channel == "whatsapp":
            if not (s.whatsapp_phone_number_id and s.whatsapp_token):
                raise ChannelNotConfigured("WhatsApp non configuré (WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_TOKEN)")
            # Hors fenêtre de 24 h, Meta exige un modèle de message approuvé : l'erreur renvoyée déclenche le repli SMS.
            async with httpx.AsyncClient(timeout=15) as http:
                r = await http.post(f"{s.whatsapp_api_url}/{s.whatsapp_phone_number_id}/messages",
                                    headers={"Authorization": f"Bearer {s.whatsapp_token}"},
                                    json={"messaging_product": "whatsapp", "to": recipient.lstrip("+"),
                                          "type": "text", "text": {"body": text}})
            r.raise_for_status()
        elif channel == "email":
            if not s.smtp_host:
                raise ChannelNotConfigured("E-mail non configuré (SMTP_HOST)")
            await asyncio.to_thread(_send_mail, recipient, text)
        else:
            raise ChannelNotConfigured(f"Canal non pris en charge : {channel}")


def _send_mail(recipient: str, text: str) -> None:
    s = get_settings()
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = s.smtp_from, recipient, "GID"
    msg.set_content(text)
    with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=20) as smtp:
        if s.smtp_starttls:
            smtp.starttls()
        if s.smtp_user:
            smtp.login(s.smtp_user, s.smtp_password)
        smtp.send_message(msg)


def get_driver() -> Driver:
    driver = get_settings().notify_driver
    if driver == "log":
        return LogDriver()
    if driver == "providers":
        return ProvidersDriver()
    raise ValueError(f"NOTIFY_DRIVER inconnu : {driver} (valeurs : log, providers)")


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
