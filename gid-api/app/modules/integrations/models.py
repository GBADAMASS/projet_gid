"""Module 3 · Intégrations, notifications et exploitation — tables de la base PAYS."""
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import CountryBase, Timestamps, UUIDPk

EVENTS = ("client.created", "sale.created", "payment.validated", "stock.moved", "accounting.entry")


class ApiClient(UUIDPk, Timestamps, CountryBase):
    """Application greffée (API-01). Le jeton n'est affiché qu'une fois ; seul son hash est gardé."""
    __tablename__ = "api_client"

    name: Mapped[str] = mapped_column(String(120))
    token_prefix: Mapped[str] = mapped_column(String(24), unique=True, doc="Partie publique : gid_tg_xxxxxxxx")
    token_hash: Mapped[str] = mapped_column(String(64))
    modules: Mapped[list[str]] = mapped_column(JSONB, doc="Modules accessibles")
    actions: Mapped[list[str]] = mapped_column(JSONB, doc="view, create, update, validate, export")
    rate_limit_per_minute: Mapped[int] = mapped_column(Integer, default=120)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_by: Mapped[UUID | None]


class WebhookSubscription(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "webhook_subscription"
    __table_args__ = (UniqueConstraint("api_client_id", "event", "url"),)

    api_client_id: Mapped[UUID] = mapped_column(ForeignKey("api_client.id", ondelete="CASCADE"), index=True)
    event: Mapped[str] = mapped_column(String(60), index=True)
    url: Mapped[str] = mapped_column(String(500))
    secret: Mapped[str] = mapped_column(Text, doc="Secret de signature HMAC, chiffré (security.encrypt_secret)")
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class WebhookDelivery(UUIDPk, CountryBase):
    """Une livraison par abonnement et par événement ; l'identifiant d'événement rend l'envoi idempotent."""
    __tablename__ = "webhook_delivery"
    __table_args__ = (UniqueConstraint("subscription_id", "event_id"),)

    subscription_id: Mapped[UUID] = mapped_column(ForeignKey("webhook_subscription.id", ondelete="CASCADE"), index=True)
    event: Mapped[str] = mapped_column(String(60))
    event_id: Mapped[UUID]
    payload: Mapped[dict[str, Any]] = mapped_column(JSONB)
    status: Mapped[str] = mapped_column(String(12), default="pending", index=True, doc="pending, succeeded, failed")
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    next_attempt_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)
    last_status_code: Mapped[int | None] = mapped_column(Integer)
    last_error: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class NotificationOutbox(UUIDPk, CountryBase):
    """File d'envoi des notifications (API-03). Canal préféré puis repli : WhatsApp, SMS, e-mail."""
    __tablename__ = "notification_outbox"

    channel: Mapped[str] = mapped_column(String(12), doc="app, whatsapp, sms, email")
    fallbacks: Mapped[list[str]] = mapped_column(JSONB, default=list)
    recipient: Mapped[str] = mapped_column(String(160))
    template: Mapped[str] = mapped_column(String(60))
    variables: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    status: Mapped[str] = mapped_column(String(12), default="pending", index=True, doc="pending, sent, failed")
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    sent_channel: Mapped[str | None] = mapped_column(String(12))
    last_error: Mapped[str | None] = mapped_column(Text)
    idempotency_key: Mapped[str | None] = mapped_column(String(120), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
