"""Routes du module 3 : /integrations/*, /notifications, /ops/*."""
from datetime import UTC, datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from pydantic import Field, HttpUrl
from sqlalchemy import select

from app.core import audit
from app.core.deps import Ctx, require
from app.core.errors import BusinessRule, NotFound
from app.core.pagination import Page, PageParams, page_of, page_params, paginate
from app.core.schemas import Reason, Schema
from app.core.security import encrypt_secret, random_token
from app.db.session import CENTRAL, databases
from app.db.shared_models import ErrorEvent
from app.modules.integrations import service
from app.modules.integrations.models import EVENTS, ApiClient, WebhookDelivery, WebhookSubscription
from app.modules.integrations.notifications import enqueue
from app.modules.integrations.service import ApiPrincipal, api_client

router = APIRouter(tags=["Intégrations et exploitation"])


class ApiClientIn(Schema):
    name: str = Field(min_length=2, max_length=120)
    modules: list[str] = Field(min_length=1)
    actions: list[Literal["view", "create", "update", "validate", "export"]] = Field(min_length=1)
    rate_limit_per_minute: int = Field(120, ge=1, le=10_000)
    expires_at: datetime | None = None


class ApiClientOut(Schema):
    id: UUID
    name: str
    token_prefix: str
    modules: list[str]
    actions: list[str]
    rate_limit_per_minute: int
    expires_at: datetime | None
    revoked_at: datetime | None
    last_used_at: datetime | None
    created_at: datetime


class ApiClientCreated(Schema):
    client: ApiClientOut
    token: str = Field(description="Affiché UNE SEULE FOIS : à copier dans l'application greffée")


class WebhookIn(Schema):
    api_client_id: UUID
    event: str
    url: HttpUrl


class WebhookPatch(Schema):
    active: bool


class WebhookOut(Schema):
    id: UUID
    api_client_id: UUID
    event: str
    url: str
    active: bool


class WebhookCreated(Schema):
    subscription: WebhookOut
    secret: str = Field(description="Secret HMAC affiché une seule fois")


class TestDeliveryOut(Schema):
    delivery_id: UUID
    event: str
    detail: str


class DeliveryOut(Schema):
    id: UUID
    subscription_id: UUID
    event: str
    event_id: UUID
    status: str
    attempts: int
    next_attempt_at: datetime
    last_status_code: int | None
    last_error: str | None
    created_at: datetime
    delivered_at: datetime | None


class NotificationIn(Schema):
    channel: Literal["app", "whatsapp", "sms", "email"]
    recipient: str = Field(min_length=3, max_length=160)
    template: str = Field(min_length=2, max_length=60)
    variables: dict[str, Any] = {}
    idempotency_key: str | None = Field(None, max_length=120)


# ── Clients d'API ──────────────────────────────────────────────────────────────────────

@router.get("/integrations/clients", response_model=list[ApiClientOut])
async def list_clients(ctx: Annotated[Ctx, Depends(require("integrations.clients", "view"))]) -> list:
    return list((await ctx.session.execute(select(ApiClient).order_by(ApiClient.created_at.desc()))).scalars())


@router.post("/integrations/clients", response_model=ApiClientCreated, status_code=201,
             summary="Créer un client d'API limité à ce pays (jeton affiché une seule fois)")
async def create_client(body: ApiClientIn,
                        ctx: Annotated[Ctx, Depends(require("integrations.clients", "create"))]) -> dict:
    token, prefix, token_hash = service.make_token(ctx.principal.country)
    client = ApiClient(name=body.name, token_prefix=prefix, token_hash=token_hash, modules=body.modules,
                       actions=list(body.actions), rate_limit_per_minute=body.rate_limit_per_minute,
                       expires_at=body.expires_at, created_by=ctx.principal.user_id)
    ctx.session.add(client)
    await ctx.session.flush()
    await audit.record(ctx.session, ctx.principal.actor, "api_client.create", "api_client", client.id,
                       after={"name": client.name, "modules": client.modules, "actions": client.actions})
    await ctx.session.commit()
    return {"client": client, "token": token}


@router.delete("/integrations/clients/{client_id}", status_code=204, summary="Révoquer un client d'API")
async def revoke_client(client_id: UUID, body: Reason,
                        ctx: Annotated[Ctx, Depends(require("integrations.clients", "update"))]) -> None:
    client = await ctx.session.get(ApiClient, client_id)
    if client is None:
        raise NotFound("Client d'API introuvable.")
    client.revoked_at = datetime.now(UTC)
    await audit.record(ctx.session, ctx.principal.actor, "api_client.revoke", "api_client", client.id,
                       reason=body.reason, require_reason=True)
    await ctx.session.commit()


# ── Webhooks ───────────────────────────────────────────────────────────────────────────

@router.get("/integrations/events", summary="Événements publiés")
async def list_events() -> list[str]:
    return list(EVENTS)


@router.get("/integrations/webhooks", response_model=list[WebhookOut])
async def list_webhooks(ctx: Annotated[Ctx, Depends(require("integrations.webhooks", "view"))]) -> list:
    return list((await ctx.session.execute(select(WebhookSubscription).order_by(WebhookSubscription.created_at))).scalars())


@router.post("/integrations/webhooks", response_model=WebhookCreated, status_code=201)
async def create_webhook(body: WebhookIn,
                         ctx: Annotated[Ctx, Depends(require("integrations.webhooks", "create"))]) -> dict:
    if body.event not in EVENTS:
        raise BusinessRule(f"Événement inconnu. Valeurs possibles : {', '.join(EVENTS)}.")
    if await ctx.session.get(ApiClient, body.api_client_id) is None:
        raise NotFound("Client d'API introuvable.")
    secret = random_token(32)
    sub = WebhookSubscription(api_client_id=body.api_client_id, event=body.event, url=str(body.url), secret=encrypt_secret(secret))
    ctx.session.add(sub)
    await ctx.session.flush()
    await audit.record(ctx.session, ctx.principal.actor, "webhook.create", "webhook_subscription", sub.id,
                       after={"event": sub.event, "url": sub.url})
    await ctx.session.commit()
    return {"subscription": sub, "secret": secret}


@router.patch("/integrations/webhooks/{subscription_id}", response_model=WebhookOut,
              summary="Activer ou désactiver un abonnement webhook")
async def patch_webhook(subscription_id: UUID, body: WebhookPatch,
                        ctx: Annotated[Ctx, Depends(require("integrations.webhooks", "update"))]) -> WebhookSubscription:
    sub = await ctx.session.get(WebhookSubscription, subscription_id)
    if sub is None:
        raise NotFound("Abonnement introuvable.")
    sub.active = body.active
    await audit.record(ctx.session, ctx.principal.actor, "webhook.toggle", "webhook_subscription", sub.id,
                       after={"active": sub.active})
    await ctx.session.commit()
    return sub


@router.delete("/integrations/webhooks/{subscription_id}", status_code=204,
               summary="Supprimer un abonnement (désactivation douce : l'historique des livraisons est conservé)")
async def delete_webhook(subscription_id: UUID, body: Reason,
                         ctx: Annotated[Ctx, Depends(require("integrations.webhooks", "update"))]) -> None:
    sub = await ctx.session.get(WebhookSubscription, subscription_id)
    if sub is None:
        raise NotFound("Abonnement introuvable.")
    sub.active = False
    await audit.record(ctx.session, ctx.principal.actor, "webhook.delete", "webhook_subscription", sub.id,
                       reason=body.reason, require_reason=True)
    await ctx.session.commit()


@router.post("/integrations/webhooks/{subscription_id}/test", response_model=TestDeliveryOut, status_code=202,
             summary="Envoyer un événement de test à l'abonnement")
async def test_webhook(subscription_id: UUID,
                       ctx: Annotated[Ctx, Depends(require("integrations.webhooks", "update"))]) -> dict:
    from app.core.ids import uuid7

    sub = await ctx.session.get(WebhookSubscription, subscription_id)
    if sub is None:
        raise NotFound("Abonnement introuvable.")
    event_id = uuid7()
    delivery = WebhookDelivery(
        subscription_id=sub.id, event="test.ping", event_id=event_id,
        payload={"id": str(event_id), "event": "test.ping", "country": ctx.principal.country,
                 "occurredAt": datetime.now(UTC).isoformat(),
                 "data": {"message": "Événement de test GID", "subscription": str(sub.id)}})
    ctx.session.add(delivery)
    await ctx.session.flush()
    await audit.record(ctx.session, ctx.principal.actor, "webhook.test", "webhook_delivery", delivery.id)
    await ctx.session.commit()
    return {"delivery_id": delivery.id, "event": "test.ping",
            "detail": "Événement de test mis en file : livré par le worker sous ~30 s."}


@router.get("/integrations/deliveries", response_model=Page[DeliveryOut], summary="Journal de livraison")
async def list_deliveries(ctx: Annotated[Ctx, Depends(require("integrations.webhooks", "view"))],
                          params: Annotated[PageParams, Depends(page_params)], status: str | None = None) -> dict:
    stmt = select(WebhookDelivery).order_by(WebhookDelivery.created_at.desc())
    if status:
        stmt = stmt.where(WebhookDelivery.status == status)
    rows, total = await paginate(ctx.session, stmt, params)
    return page_of([DeliveryOut.model_validate(r) for r in rows], total, params)


@router.post("/integrations/deliveries/{delivery_id}/replay", response_model=DeliveryOut, summary="Rejouer")
async def replay_delivery(delivery_id: UUID,
                          ctx: Annotated[Ctx, Depends(require("integrations.webhooks", "update"))]) -> WebhookDelivery:
    d = await ctx.session.get(WebhookDelivery, delivery_id)
    if d is None:
        raise NotFound("Livraison introuvable.")
    d.status, d.attempts, d.next_attempt_at = "pending", 0, datetime.now(UTC)
    await audit.record(ctx.session, ctx.principal.actor, "webhook.replay", "webhook_delivery", d.id)
    await ctx.session.commit()
    return d


# ── Notifications ──────────────────────────────────────────────────────────────────────

@router.post("/notifications", status_code=202, summary="Déposer une notification (usage interne)")
async def post_notification(body: NotificationIn,
                            ctx: Annotated[Ctx, Depends(require("integrations.notifications", "create"))]) -> dict:
    await enqueue(ctx.session, channel=body.channel, recipient=body.recipient, template=body.template,
                  variables=body.variables, idempotency_key=body.idempotency_key)
    await ctx.session.commit()
    return {"detail": "Notification mise en file."}


# ── Exploitation ───────────────────────────────────────────────────────────────────────

@router.get("/ops/health", summary="Santé des services (public : sans détail métier)")
async def ops_health() -> dict:
    return await service.health()


@router.get("/ops/errors", summary="Dernières erreurs techniques")
async def ops_errors(_: Annotated[Ctx, Depends(require("integrations.ops", "view"))],
                     limit: Annotated[int, Query(ge=1, le=500)] = 100) -> list[dict]:
    async with databases.session(CENTRAL) as s:
        rows = (await s.execute(select(ErrorEvent).order_by(ErrorEvent.id.desc()).limit(limit))).scalars()
        return [{"id": r.id, "occurredAt": r.occurred_at, "method": r.method, "path": r.path,
                 "errorType": r.error_type, "message": r.message} for r in rows]


# ── Accès des applications greffées (clé d'API) ────────────────────────────────────────

@router.get("/integrations/ping", summary="Test d'une clé d'API (X-Api-Key) : renvoie sa portée")
async def ping(client: Annotated[ApiPrincipal, Depends(api_client("integrations", "view"))]) -> dict:
    return {"client": client.name, "country": client.country, "modules": client.modules, "actions": client.actions}
