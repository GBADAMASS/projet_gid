"""Centre de configuration : règles métier (module 1)."""
import json
import logging
import re
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import and_, or_, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import audit
from app.core.audit import Actor
from app.core.errors import AppError, BusinessRule, Conflict, NotFound
from app.core.ids import uuid7
from app.core.security import sha256, sign_payload
from app.db.session import CENTRAL, databases
from app.db.shared_models import ConfigSnapshot
from app.modules.central.models import (ArticleType, Country, DocumentTemplate, ModuleActivation, PaymentPlan,
                                        Threshold, ValidationCircuit, ConfigVersion, IntegrationSecret)

log = logging.getLogger("gid.central")


def to_dict(obj: Any, exclude: tuple[str, ...] = ("created_at", "updated_at")) -> dict[str, Any]:
    return {c.key: getattr(obj, c.key) for c in obj.__table__.columns if c.key not in exclude}


async def history(session: AsyncSession, actor: Actor, entity: str, entity_id: Any, *, country: str | None,
                  before: dict | None, after: dict | None, reason: str | None) -> None:
    """Historique daté (config_version) + journal d'audit infalsifiable de la base centrale."""
    clean = lambda d: None if d is None else json.loads(json.dumps(d, default=str))  # noqa: E731
    session.add(ConfigVersion(entity=entity, entity_id=str(entity_id), country_code=country, before=clean(before),
                              after=clean(after), changed_by=actor.user_id, changed_by_label=actor.label,
                              reason=reason))
    await audit.record(session, actor, f"central.{entity}", entity, entity_id, before=before, after=after,
                       reason=reason, central=True)


async def save(session: AsyncSession, obj: Any, conflict_message: str) -> None:
    session.add(obj)
    try:
        await session.flush()
    except IntegrityError as exc:
        await session.rollback()
        raise Conflict(conflict_message) from exc


async def get_or_404(session: AsyncSession, model: Any, key: Any, label: str) -> Any:
    obj = await session.get(model, key)
    if obj is None:
        raise NotFound(f"{label} introuvable.")
    return obj


# ── Plans d'échelonnement ──────────────────────────────────────────────────────────────

def _current(stmt: Any) -> Any:
    return stmt.where(PaymentPlan.valid_to.is_(None))


async def current_plans(session: AsyncSession, article_type_id: UUID, country: str,
                        exclude_key: UUID | None = None) -> list[PaymentPlan]:
    stmt = _current(select(PaymentPlan).where(PaymentPlan.article_type_id == article_type_id,
                                              PaymentPlan.country_code == country))
    if exclude_key:
        stmt = stmt.where(PaymentPlan.plan_key != exclude_key)
    return list((await session.execute(stmt.order_by(PaymentPlan.price_min))).scalars())


def find_overlap(plans: list[PaymentPlan], price_min: int, price_max: int) -> PaymentPlan | None:
    """Tranches demi-ouvertes [min, max[ : [0, 100[ et [100, 200[ se touchent sans se chevaucher."""
    return next((p for p in plans if price_min < p.price_max and p.price_min < price_max), None)


def gaps_of(segments: list[tuple[int, int]]) -> list[tuple[int, int]]:
    """Trous entre la première et la dernière tranche (le début à 0 n'est pas imposé)."""
    gaps, ordered = [], sorted(segments)
    for (_, end), (start, _) in zip(ordered, ordered[1:]):
        if start > end:
            gaps.append((end, start))
    return gaps


async def check_plan(session: AsyncSession, article_type_id: UUID, country: str, price_min: int, price_max: int,
                     exclude_key: UUID | None = None) -> list[tuple[int, int]]:
    """Refuse un chevauchement ; renvoie les trous restants (avertissement, la grille se construit par étapes)."""
    plans = await current_plans(session, article_type_id, country, exclude_key)
    clash = find_overlap(plans, price_min, price_max)
    if clash:
        raise BusinessRule(
            f"Cette tranche chevauche le plan « {clash.label} » ({clash.price_min:,} – {clash.price_max:,} FCFA)."
            .replace(",", " "), code="plan_chevauchement", fields={"priceMin": "Chevauchement", "priceMax": "Chevauchement"})
    return gaps_of([(p.price_min, p.price_max) for p in plans] + [(price_min, price_max)])


async def create_plan(session: AsyncSession, actor: Actor, data: dict[str, Any], reason: str | None) -> tuple[PaymentPlan, list]:
    await get_or_404(session, ArticleType, data["article_type_id"], "Type d'article")
    await get_or_404(session, Country, data["country_code"], "Pays")
    gaps = await check_plan(session, data["article_type_id"], data["country_code"], data["price_min"], data["price_max"])
    plan = PaymentPlan(plan_key=uuid7(), version=1, created_by=actor.user_id, **data)
    await save(session, plan, "Plan déjà existant.")
    await history(session, actor, "payment_plan", plan.plan_key, country=plan.country_code, before=None,
                  after=to_dict(plan), reason=reason)
    return plan, gaps


async def revise_plan(session: AsyncSession, actor: Actor, plan_id: UUID, changes: dict[str, Any],
                      reason: str | None) -> tuple[PaymentPlan, list]:
    """Nouvelle version : l'ancienne est close, les contrats déjà signés gardent leur copie."""
    old = await get_or_404(session, PaymentPlan, plan_id, "Plan")
    if old.valid_to is not None:
        raise BusinessRule("Seule la version en vigueur d'un plan peut être modifiée.")
    data = {k: getattr(old, k) for k in ("article_type_id", "country_code", "label", "currency", "price_min",
                                          "price_max", "min_down_payment_bp", "durations", "frequency", "fees_bp",
                                          "late_penalty_bp")}
    data.update({k: v for k, v in changes.items() if v is not None})
    if data["price_max"] <= data["price_min"]:
        raise BusinessRule("Le prix maximum doit dépasser le prix minimum.")
    gaps = await check_plan(session, data["article_type_id"], data["country_code"], data["price_min"],
                            data["price_max"], exclude_key=old.plan_key)
    now = datetime.now(UTC)
    old.valid_to = now
    new = PaymentPlan(plan_key=old.plan_key, version=old.version + 1, valid_from=now, created_by=actor.user_id, **data)
    await save(session, new, "Version de plan en conflit.")
    await history(session, actor, "payment_plan", old.plan_key, country=new.country_code, before=to_dict(old),
                  after=to_dict(new), reason=reason)
    return new, gaps


async def close_plan(session: AsyncSession, actor: Actor, plan_id: UUID, reason: str) -> None:
    plan = await get_or_404(session, PaymentPlan, plan_id, "Plan")
    if plan.valid_to is None:
        plan.valid_to = datetime.now(UTC)
        await history(session, actor, "payment_plan", plan.plan_key, country=plan.country_code, before=to_dict(plan),
                      after=None, reason=reason)


async def plans_for_price(session: AsyncSession, article_type_id: UUID, country: str, price: int) -> list[PaymentPlan]:
    stmt = _current(select(PaymentPlan).where(PaymentPlan.article_type_id == article_type_id,
                                              PaymentPlan.country_code == country,
                                              PaymentPlan.price_min <= price, PaymentPlan.price_max > price))
    return list((await session.execute(stmt)).scalars())


# ── Modèles de documents ───────────────────────────────────────────────────────────────

_VAR = re.compile(r"\{\{\s*([a-z0-9_]+)\s*\}\}")


def render(body: str, variables: dict[str, Any]) -> str:
    """Remplace {{ variable }} ; une variable absente reste visible entre crochets pour l'aperçu."""
    return _VAR.sub(lambda m: str(variables.get(m.group(1), f"[{m.group(1)}]")), body)


# ── Instantané signé de configuration (consommé par les bases pays) ────────────────────

async def build_snapshot(session: AsyncSession, country: str) -> dict[str, Any]:
    c = await get_or_404(session, Country, country, "Pays")
    modules = (await session.execute(select(ModuleActivation).where(ModuleActivation.country_code == country))).scalars()
    types = (await session.execute(select(ArticleType).where(ArticleType.active.is_(True)).order_by(ArticleType.code))).scalars()
    plans = (await session.execute(_current(select(PaymentPlan).where(PaymentPlan.country_code == country))
                                   .order_by(PaymentPlan.article_type_id, PaymentPlan.price_min))).scalars()
    thresholds = (await session.execute(select(Threshold).where(Threshold.country_code == country)
                                        .order_by(Threshold.key))).scalars()
    templates = (await session.execute(select(DocumentTemplate).where(
        or_(DocumentTemplate.country_code == country, DocumentTemplate.country_code.is_(None)))
        .order_by(DocumentTemplate.code))).scalars()
    circuits = (await session.execute(select(ValidationCircuit).where(ValidationCircuit.country_code == country)
                                      .order_by(ValidationCircuit.object_type))).scalars()
    secrets = (await session.execute(select(IntegrationSecret).where(
        IntegrationSecret.country_code == country,
        IntegrationSecret.active.is_(True)
    ).order_by(IntegrationSecret.provider, IntegrationSecret.secret_key))).scalars()
    data = {
        "country": to_dict(c),
        "modules": {m.module: m.active for m in modules},
        "article_types": [{**to_dict(t), "fields": [to_dict(f) for f in t.fields]} for t in types],
        "payment_plans": [to_dict(p) for p in plans],
        "thresholds": [to_dict(t) for t in thresholds],
        "document_templates": [to_dict(t) for t in templates],
        "validation_circuits": [to_dict(v) for v in circuits],
        "integration_secrets": {f"{s.provider}.{s.secret_key}": s.secret_value for s in secrets},
    }
    return json.loads(json.dumps(data, default=str, sort_keys=True))


def sign_snapshot(country: str, data: dict[str, Any]) -> dict[str, Any]:
    raw = json.dumps(data, sort_keys=True, separators=(",", ":")).encode()
    version = sha256(raw)
    return {"country": country, "version": version, "signature": sign_payload(raw),
            "generated_at": datetime.now(UTC), "data": data, "from_cache": False}


def verify_snapshot(snapshot: dict[str, Any]) -> bool:
    raw = json.dumps(snapshot["data"], sort_keys=True, separators=(",", ":")).encode()
    return sign_payload(raw) == snapshot["signature"]


async def country_config(country: str, *, central_factory: Any = None) -> dict[str, Any]:
    """Configuration d'un pays : fraîche depuis le centre, sinon le dernier instantané gardé dans la base pays.

    `central_factory` permet aux tests de simuler une panne du centre.
    """
    factory = central_factory or (lambda: databases.session(CENTRAL))
    try:
        async with factory() as central:
            snap = sign_snapshot(country, await build_snapshot(central, country))
    except (SQLAlchemyError, OSError, ConnectionError, TimeoutError) as exc:
        log.warning("Centre de configuration indisponible pour %s : %s — instantané local utilisé.", country, exc)
        async with databases.session(country) as local:
            row = (await local.execute(select(ConfigSnapshot).order_by(ConfigSnapshot.id.desc()).limit(1))).scalar_one_or_none()
        if row is None:
            raise AppError("Configuration indisponible : centre injoignable et aucun instantané local.",
                           code="configuration_indisponible", status_code=503) from exc
        cached = {"country": country, "version": row.version, "signature": row.signature,
                  "generated_at": row.fetched_at, "data": row.data, "from_cache": True}
        if not verify_snapshot(cached):
            raise AppError("Instantané local altéré : signature invalide.", code="instantane_altere", status_code=503)
        return cached
    async with databases.session(country) as local:
        last = (await local.execute(select(ConfigSnapshot.version).order_by(ConfigSnapshot.id.desc()).limit(1))).scalar_one_or_none()
        if last != snap["version"]:
            local.add(ConfigSnapshot(version=snap["version"], signature=snap["signature"], data=snap["data"]))
            await local.commit()
    return snap


# ── Vue consolidée : agrégats seulement ────────────────────────────────────────────────

async def consolidated(session: AsyncSession, kpi: str | None, since: Any, until: Any) -> list[dict[str, Any]]:
    from app.modules.central.models import CountryKpi
    stmt = select(CountryKpi).order_by(CountryKpi.period, CountryKpi.kpi)
    conds = []
    if kpi:
        conds.append(CountryKpi.kpi == kpi)
    if since:
        conds.append(CountryKpi.period >= since)
    if until:
        conds.append(CountryKpi.period <= until)
    if conds:
        stmt = stmt.where(and_(*conds))
    rows: dict[tuple, dict[str, Any]] = {}
    for r in (await session.execute(stmt)).scalars():
        row = rows.setdefault((r.kpi, r.period), {"kpi": r.kpi, "period": r.period, "unit": r.unit,
                                                  "by_country": {}, "total": 0})
        row["by_country"][r.country_code] = r.value
        row["total"] += r.value
    return list(rows.values())


# ── Secrets d'intégration ────────────────────────────────────────────────────────────────

async def get_integration_secret(session: AsyncSession, country: str, provider: str, secret_key: str) -> str | None:
    """Récupérer un secret d'intégration (webhook, SMS, WhatsApp, etc.)."""
    secret = await session.execute(
        select(IntegrationSecret).where(
            IntegrationSecret.country_code == country,
            IntegrationSecret.provider == provider,
            IntegrationSecret.secret_key == secret_key,
            IntegrationSecret.active.is_(True)
        )
    )
    secret = secret.scalar_one_or_none()
    return secret.secret_value if secret else None


async def set_integration_secret(session: AsyncSession, actor: Actor, country: str, provider: str,
                                 secret_key: str, secret_value: str, reason: str | None) -> IntegrationSecret:
    """Créer ou mettre à jour un secret d'intégration."""
    existing = await session.execute(
        select(IntegrationSecret).where(
            IntegrationSecret.country_code == country,
            IntegrationSecret.provider == provider,
            IntegrationSecret.secret_key == secret_key
        )
    )
    existing = existing.scalar_one_or_none()

    if existing:
        before = to_dict(existing)
        existing.secret_value = secret_value
        existing.active = True
        existing.updated_at = datetime.now(UTC)
        after = to_dict(existing)
        await history(session, actor, "integration_secret", existing.id, country=country,
                      before=before, after=after, reason=reason)
        await session.commit()
        await session.refresh(existing)
        return existing
    else:
        secret = IntegrationSecret(
            id=uuid7(),
            country_code=country,
            provider=provider,
            secret_key=secret_key,
            secret_value=secret_value,
            active=True
        )
        await save(session, secret, "Secret déjà existant.")
        await history(session, actor, "integration_secret", secret.id, country=country,
                      before=None, after=to_dict(secret), reason=reason)
        await session.commit()
        await session.refresh(secret)
        return secret
