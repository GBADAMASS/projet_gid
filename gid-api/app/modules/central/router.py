"""Routes du module 1 : /central/* (configuration) et /consolidated/kpis (direction)."""
from datetime import UTC, date, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import Ctx, CurrentCtx, require
from app.core.errors import BusinessRule, Forbidden
from app.core.ids import uuid7
from app.core.money import apply_rate, split_evenly
from app.core.pagination import Page, PageParams, page_of, page_params, paginate
from app.core.schemas import Reason
from app.db.session import central_session
from app.modules.central import service as svc
from app.modules.central.models import (MODULES, ArticleField, ArticleType, Company, ConfigVersion, Country,
                                        CountryKpi, Currency, DocumentTemplate, IntegrationSecret, ModuleActivation,
                                        PaymentPlan, Threshold, ValidationCircuit)
from app.modules.central.schemas import (ArticleTypeIn, ArticleTypeOut, ArticleTypePatch, CircuitIn, CircuitOut,
                                         CompanyIn, CompanyOut, ConfigVersionOut, CountryIn, CountryOut, CountryPatch,
                                         Coverage, CurrencyIO, DocumentTemplateIn, DocumentTemplateOut,
                                         DocumentTemplatePatch, IntegrationSecretIn, IntegrationSecretOut, KpiIn, KpiRow,
                                         ModuleOut, ModuleToggle, PaymentPlanIn, PaymentPlanOut, PaymentPlanPatch, PlanSaved,
                                         PreviewIn, SimulationIn, SnapshotOut, ThresholdIn, ThresholdOut, ThresholdPatch)

router = APIRouter(prefix="/central", tags=["Centre de configuration"])
consolidated_router = APIRouter(tags=["Vue consolidée"])

Central = Annotated[AsyncSession, Depends(central_session)]


def can(screen: str, action: str):  # raccourci lisible
    return Depends(require(screen, action))


# ── Pays, sociétés, devises ────────────────────────────────────────────────────────────

@router.get("/currencies", response_model=list[CurrencyIO])
async def list_currencies(db: Central, _: Ctx = can("central.countries", "view")) -> list:
    return list((await db.execute(select(Currency).order_by(Currency.code))).scalars())


@router.post("/currencies", response_model=CurrencyIO, status_code=201)
async def create_currency(body: CurrencyIO, db: Central, ctx: Ctx = can("central.countries", "create")) -> Currency:
    obj = Currency(**body.model_dump())
    await svc.save(db, obj, "Cette devise existe déjà.")
    await svc.history(db, ctx.principal.actor, "currency", obj.code, country=None, before=None, after=svc.to_dict(obj),
                      reason=None)
    await db.commit()
    return obj


@router.get("/countries", response_model=list[CountryOut])
async def list_countries(db: Central, _: Ctx = can("central.countries", "view")) -> list:
    return list((await db.execute(select(Country).order_by(Country.code))).scalars())


@router.post("/countries", response_model=CountryOut, status_code=201)
async def create_country(body: CountryIn, db: Central, ctx: Ctx = can("central.countries", "create")) -> Country:
    obj = Country(**body.model_dump(exclude={"reason"}))
    await svc.save(db, obj, "Ce pays existe déjà.")
    await svc.history(db, ctx.principal.actor, "country", obj.code, country=obj.code, before=None,
                      after=svc.to_dict(obj), reason=body.reason)
    await db.commit()
    return obj


@router.patch("/countries/{code}", response_model=CountryOut)
async def update_country(code: str, body: CountryPatch, db: Central,
                         ctx: Ctx = can("central.countries", "update")) -> Country:
    obj = await svc.get_or_404(db, Country, code, "Pays")
    before = svc.to_dict(obj)
    for k, v in body.model_dump(exclude={"reason"}, exclude_none=True).items():
        setattr(obj, k, v)
    await svc.history(db, ctx.principal.actor, "country", code, country=code, before=before, after=svc.to_dict(obj),
                      reason=body.reason)
    await db.commit()
    return obj


@router.get("/companies", response_model=list[CompanyOut])
async def list_companies(db: Central, country: str | None = None, _: Ctx = can("central.countries", "view")) -> list:
    stmt = select(Company).order_by(Company.name)
    if country:
        stmt = stmt.where(Company.country_code == country)
    return list((await db.execute(stmt)).scalars())


@router.post("/companies", response_model=CompanyOut, status_code=201)
async def create_company(body: CompanyIn, db: Central, ctx: Ctx = can("central.countries", "create")) -> Company:
    await svc.get_or_404(db, Country, body.country_code, "Pays")
    obj = Company(**body.model_dump(exclude={"reason"}))
    await svc.save(db, obj, "Société en double.")
    await svc.history(db, ctx.principal.actor, "company", obj.id, country=obj.country_code, before=None,
                      after=svc.to_dict(obj), reason=body.reason)
    await db.commit()
    return obj


# ── Modules par pays ───────────────────────────────────────────────────────────────────

@router.get("/modules", response_model=list[ModuleOut], summary="Modules activés (tous pays ou un pays)")
async def list_modules(db: Central, country: str | None = None, _: Ctx = can("central.modules", "view")) -> list:
    stmt = select(ModuleActivation).order_by(ModuleActivation.country_code, ModuleActivation.module)
    if country:
        stmt = stmt.where(ModuleActivation.country_code == country)
    return list((await db.execute(stmt)).scalars())


@router.put("/modules/{country}/{module}", response_model=ModuleOut,
            summary="Activer ou désactiver un module (ses écrans sont masqués, ses routes refusées, rien n'est perdu)")
async def toggle_module(country: str, module: str, body: ModuleToggle, db: Central,
                        ctx: Ctx = can("central.modules", "update")) -> ModuleActivation:
    if module not in MODULES:
        raise BusinessRule(f"Module inconnu : {module}.")
    if module in ("central", "security") and not body.active:
        raise BusinessRule("Le socle (configuration et sécurité) ne peut pas être désactivé.")
    await svc.get_or_404(db, Country, country, "Pays")
    row = (await db.execute(select(ModuleActivation).where(ModuleActivation.country_code == country,
                                                           ModuleActivation.module == module))).scalar_one_or_none()
    before = None if row is None else {"active": row.active}
    if row is None:
        row = ModuleActivation(country_code=country, module=module, active=body.active)
        db.add(row)
    elif row.active != body.active:
        row.active, row.since = body.active, datetime.now(UTC)
    await db.flush()
    await svc.history(db, ctx.principal.actor, "module_activation", f"{country}:{module}", country=country,
                      before=before, after={"active": body.active}, reason=body.reason)
    await db.commit()
    return row


# ── Types d'article et champs ──────────────────────────────────────────────────────────

@router.get("/article-types", response_model=list[ArticleTypeOut])
async def list_article_types(db: Central, include_inactive: Annotated[bool, Query(alias="includeInactive")] = False,
                             _: Ctx = can("central.article_types", "view")) -> list:
    stmt = select(ArticleType).order_by(ArticleType.label)
    if not include_inactive:
        stmt = stmt.where(ArticleType.active.is_(True))
    return list((await db.execute(stmt)).scalars())


def _snapshot_type(t: ArticleType) -> dict:
    return {**svc.to_dict(t), "fields": [svc.to_dict(f) for f in t.fields]}


@router.post("/article-types", response_model=ArticleTypeOut, status_code=201)
async def create_article_type(body: ArticleTypeIn, db: Central,
                              ctx: Ctx = can("central.article_types", "create")) -> ArticleType:
    obj = ArticleType(**body.model_dump(exclude={"reason", "fields"}),
                      fields=[ArticleField(**f.model_dump()) for f in body.fields])
    await svc.save(db, obj, "Ce code de type d'article existe déjà.")
    await svc.history(db, ctx.principal.actor, "article_type", obj.id, country=None, before=None,
                      after=_snapshot_type(obj), reason=body.reason)
    await db.commit()
    return obj


@router.patch("/article-types/{type_id}", response_model=ArticleTypeOut)
async def update_article_type(type_id: UUID, body: ArticleTypePatch, db: Central,
                              ctx: Ctx = can("central.article_types", "update")) -> ArticleType:
    obj = await svc.get_or_404(db, ArticleType, type_id, "Type d'article")
    before = _snapshot_type(obj)
    if body.label is not None:
        obj.label = body.label
    if body.active is not None:
        obj.active = body.active
    if body.fields is not None:
        keys = [f.key for f in body.fields]
        if len(keys) != len(set(keys)):
            raise BusinessRule("Deux champs ont la même clé.")
        obj.fields.clear()
        await db.flush()
        obj.fields.extend(ArticleField(**f.model_dump(), ) for f in body.fields)
    await db.flush()
    await svc.history(db, ctx.principal.actor, "article_type", obj.id, country=None, before=before,
                      after=_snapshot_type(obj), reason=body.reason)
    await db.commit()
    await db.refresh(obj)
    return obj


# ── Plans d'échelonnement ──────────────────────────────────────────────────────────────

@router.get("/payment-plans", response_model=list[PaymentPlanOut])
async def list_plans(db: Central, country: str | None = None,
                     article_type_id: Annotated[UUID | None, Query(alias="articleTypeId")] = None,
                     history: bool = False, _: Ctx = can("central.payment_plans", "view")) -> list:
    stmt = select(PaymentPlan).order_by(PaymentPlan.country_code, PaymentPlan.price_min, PaymentPlan.version)
    if not history:
        stmt = stmt.where(PaymentPlan.valid_to.is_(None))
    if country:
        stmt = stmt.where(PaymentPlan.country_code == country)
    if article_type_id:
        stmt = stmt.where(PaymentPlan.article_type_id == article_type_id)
    return list((await db.execute(stmt)).scalars())


@router.post("/payment-plans", response_model=PlanSaved, status_code=201,
             summary="Créer une tranche (refusée si elle chevauche une tranche en vigueur)")
async def create_plan(body: PaymentPlanIn, db: Central, ctx: Ctx = can("central.payment_plans", "create")) -> dict:
    plan, gaps = await svc.create_plan(db, ctx.principal.actor, body.model_dump(exclude={"reason"}), body.reason)
    await db.commit()
    return {"plan": plan, "gaps": gaps}


@router.patch("/payment-plans/{plan_id}", response_model=PlanSaved, summary="Nouvelle version du plan")
async def revise_plan(plan_id: UUID, body: PaymentPlanPatch, db: Central,
                      ctx: Ctx = can("central.payment_plans", "update")) -> dict:
    changes = body.model_dump(exclude={"reason"}, exclude_none=True)
    if "durations" in changes:
        changes["durations"] = sorted(set(changes["durations"]))
    plan, gaps = await svc.revise_plan(db, ctx.principal.actor, plan_id, changes, body.reason)
    await db.commit()
    return {"plan": plan, "gaps": gaps}


@router.delete("/payment-plans/{plan_id}", status_code=204, summary="Clore un plan (les contrats signés le gardent)")
async def close_plan(plan_id: UUID, body: Reason, db: Central, ctx: Ctx = can("central.payment_plans", "update")) -> None:
    await svc.close_plan(db, ctx.principal.actor, plan_id, body.reason)
    await db.commit()


@router.get("/payment-plans/coverage", response_model=Coverage, summary="Tranches couvertes et trous de la grille")
async def coverage(db: Central, country: str, article_type_id: Annotated[UUID, Query(alias="articleTypeId")],
                   _: Ctx = can("central.payment_plans", "view")) -> dict:
    plans = await svc.current_plans(db, article_type_id, country)
    segments = [(p.price_min, p.price_max) for p in plans]
    return {"segments": segments, "gaps": svc.gaps_of(segments)}


@router.post("/payment-plans/simulate", summary="Plans applicables à un prix, avec échéanciers indicatifs")
async def simulate(body: SimulationIn, db: Central, _: Ctx = can("central.payment_plans", "view")) -> list[dict]:
    """Simulation de contrôle pour l'administrateur. Le calculateur officiel des ventes est dans le module 7."""
    out = []
    for p in await svc.plans_for_price(db, body.article_type_id, body.country_code, body.price):
        down = apply_rate(body.price, p.min_down_payment_bp, "up")
        financed = body.price - down + apply_rate(body.price - down, p.fees_bp, "up")
        out.append({"planId": p.id, "label": p.label, "frequency": p.frequency, "downPayment": down,
                    "options": [{"terms": d, "installment": split_evenly(financed, d)[0],
                                 "lastInstallment": split_evenly(financed, d)[-1], "total": down + financed}
                                for d in p.durations]})
    return out


# ── Seuils ─────────────────────────────────────────────────────────────────────────────

@router.get("/thresholds", response_model=list[ThresholdOut])
async def list_thresholds(db: Central, country: str | None = None, _: Ctx = can("central.thresholds", "view")) -> list:
    stmt = select(Threshold).order_by(Threshold.country_code, Threshold.key)
    if country:
        stmt = stmt.where(Threshold.country_code == country)
    return list((await db.execute(stmt)).scalars())


@router.post("/thresholds", response_model=ThresholdOut, status_code=201)
async def create_threshold(body: ThresholdIn, db: Central, ctx: Ctx = can("central.thresholds", "create")) -> Threshold:
    obj = Threshold(**body.model_dump(exclude={"reason"}))
    await svc.save(db, obj, "Ce seuil existe déjà pour ce pays et ce type.")
    await svc.history(db, ctx.principal.actor, "threshold", obj.id, country=obj.country_code, before=None,
                      after=svc.to_dict(obj), reason=body.reason)
    await db.commit()
    return obj


@router.patch("/thresholds/{threshold_id}", response_model=ThresholdOut)
async def update_threshold(threshold_id: UUID, body: ThresholdPatch, db: Central,
                           ctx: Ctx = can("central.thresholds", "update")) -> Threshold:
    obj = await svc.get_or_404(db, Threshold, threshold_id, "Seuil")
    before = svc.to_dict(obj)
    for k, v in body.model_dump(exclude={"reason"}, exclude_none=True).items():
        setattr(obj, k, v)
    await svc.history(db, ctx.principal.actor, "threshold", obj.id, country=obj.country_code, before=before,
                      after=svc.to_dict(obj), reason=body.reason)
    await db.commit()
    return obj


# ── Modèles de documents ───────────────────────────────────────────────────────────────

@router.get("/document-templates", response_model=list[DocumentTemplateOut])
async def list_templates(db: Central, country: str | None = None, _: Ctx = can("central.documents", "view")) -> list:
    stmt = select(DocumentTemplate).order_by(DocumentTemplate.code, DocumentTemplate.channel)
    if country:
        stmt = stmt.where((DocumentTemplate.country_code == country) | DocumentTemplate.country_code.is_(None))
    return list((await db.execute(stmt)).scalars())


@router.post("/document-templates", response_model=DocumentTemplateOut, status_code=201)
async def create_template(body: DocumentTemplateIn, db: Central,
                          ctx: Ctx = can("central.documents", "create")) -> DocumentTemplate:
    obj = DocumentTemplate(**body.model_dump(exclude={"reason"}))
    await svc.save(db, obj, "Ce modèle existe déjà pour ce pays et ce canal.")
    await svc.history(db, ctx.principal.actor, "document_template", obj.id, country=obj.country_code, before=None,
                      after=svc.to_dict(obj), reason=body.reason)
    await db.commit()
    return obj


@router.patch("/document-templates/{template_id}", response_model=DocumentTemplateOut)
async def update_template(template_id: UUID, body: DocumentTemplatePatch, db: Central,
                          ctx: Ctx = can("central.documents", "update")) -> DocumentTemplate:
    obj = await svc.get_or_404(db, DocumentTemplate, template_id, "Modèle")
    before = svc.to_dict(obj)
    for k, v in body.model_dump(exclude={"reason"}, exclude_none=True).items():
        setattr(obj, k, v)
    obj.version += 1
    await svc.history(db, ctx.principal.actor, "document_template", obj.id, country=obj.country_code, before=before,
                      after=svc.to_dict(obj), reason=body.reason)
    await db.commit()
    return obj


@router.post("/document-templates/{template_id}/preview", summary="Aperçu avec des variables d'exemple")
async def preview_template(template_id: UUID, body: PreviewIn, db: Central,
                           _: Ctx = can("central.documents", "view")) -> dict:
    obj = await svc.get_or_404(db, DocumentTemplate, template_id, "Modèle")
    return {"subject": svc.render(obj.subject or "", body.variables), "body": svc.render(obj.body, body.variables)}


# ── Circuits de validation ─────────────────────────────────────────────────────────────

@router.get("/validation-circuits", response_model=list[CircuitOut])
async def list_circuits(db: Central, country: str | None = None, _: Ctx = can("central.circuits", "view")) -> list:
    stmt = select(ValidationCircuit).order_by(ValidationCircuit.country_code, ValidationCircuit.object_type)
    if country:
        stmt = stmt.where(ValidationCircuit.country_code == country)
    return list((await db.execute(stmt)).scalars())


@router.put("/validation-circuits/{country}/{object_type}", response_model=CircuitOut)
async def upsert_circuit(country: str, object_type: str, body: CircuitIn, db: Central,
                         ctx: Ctx = can("central.circuits", "update")) -> ValidationCircuit:
    await svc.get_or_404(db, Country, country, "Pays")
    roles = [s.role for s in body.steps]
    if body.distinct_actors and len(roles) != len(set(roles)):
        raise BusinessRule("Chaque étape doit être tenue par un rôle différent (séparation des tâches).")
    obj = (await db.execute(select(ValidationCircuit).where(ValidationCircuit.country_code == country,
                                                            ValidationCircuit.object_type == object_type))).scalar_one_or_none()
    before = None if obj is None else svc.to_dict(obj)
    steps = [s.model_dump() for s in body.steps]
    if obj is None:
        obj = ValidationCircuit(country_code=country, object_type=object_type, steps=steps,
                                distinct_actors=body.distinct_actors)
        db.add(obj)
    else:
        obj.steps, obj.distinct_actors = steps, body.distinct_actors
    await db.flush()
    await svc.history(db, ctx.principal.actor, "validation_circuit", f"{country}:{object_type}", country=country,
                      before=before, after=svc.to_dict(obj), reason=body.reason)
    await db.commit()
    return obj


# ── Secrets d'intégration ─────────────────────────────────────────────────────────────

@router.get("/integration-secrets", response_model=list[IntegrationSecretOut])
async def list_integration_secrets(db: Central, country: str | None = None,
                                  _: Ctx = can("central.secrets", "view")) -> list:
    stmt = select(IntegrationSecret).order_by(IntegrationSecret.country_code, IntegrationSecret.provider)
    if country:
        stmt = stmt.where(IntegrationSecret.country_code == country)
    return list((await db.execute(stmt)).scalars())


@router.post("/integration-secrets", response_model=IntegrationSecretOut, status_code=201)
async def create_integration_secret(body: IntegrationSecretIn, db: Central,
                                   ctx: Ctx = can("central.secrets", "create")) -> IntegrationSecret:
    await svc.get_or_404(db, Country, body.country_code, "Pays")
    existing = await db.execute(
        select(IntegrationSecret).where(
            IntegrationSecret.country_code == body.country_code,
            IntegrationSecret.provider == body.provider,
            IntegrationSecret.secret_key == body.secret_key
        )
    )
    existing = existing.scalar_one_or_none()
    if existing:
        raise BusinessRule("Ce secret existe déjà. Utilisez PATCH pour le mettre à jour.")
    secret = IntegrationSecret(
        id=uuid7(),
        country_code=body.country_code,
        provider=body.provider,
        secret_key=body.secret_key,
        secret_value=body.secret_value,
        active=body.active,
        notes=body.notes
    )
    await svc.save(db, secret, "Secret déjà existant.")
    await svc.history(db, ctx.principal.actor, "integration_secret", secret.id, country=body.country_code,
                      before=None, after=svc.to_dict(secret), reason=body.reason)
    await db.commit()
    await db.refresh(secret)
    return secret


@router.patch("/integration-secrets/{secret_id}", response_model=IntegrationSecretOut)
async def update_integration_secret(secret_id: UUID, body: IntegrationSecretIn, db: Central,
                                   ctx: Ctx = can("central.secrets", "update")) -> IntegrationSecret:
    obj = await svc.get_or_404(db, IntegrationSecret, secret_id, "Secret d'intégration")
    before = svc.to_dict(obj)
    obj.secret_value = body.secret_value
    obj.active = body.active
    obj.notes = body.notes
    await svc.history(db, ctx.principal.actor, "integration_secret", obj.id, country=obj.country_code,
                      before=before, after=svc.to_dict(obj), reason=body.reason)
    await db.commit()
    await db.refresh(obj)
    return obj


# ── Historique, instantané signé ───────────────────────────────────────────────────────

@router.get("/history", response_model=Page[ConfigVersionOut], summary="Historique daté des paramètres")
async def config_history(db: Central, params: Annotated[PageParams, Depends(page_params)],
                         entity: str | None = None, country: str | None = None,
                         _: Ctx = can("central.countries", "view")) -> dict:
    stmt = select(ConfigVersion).order_by(ConfigVersion.id.desc())
    if entity:
        stmt = stmt.where(ConfigVersion.entity == entity)
    if country:
        stmt = stmt.where(ConfigVersion.country_code == country)
    rows, total = await paginate(db, stmt, params)
    return page_of([ConfigVersionOut.model_validate(r) for r in rows], total, params)


@router.get("/config/{country}", response_model=SnapshotOut,
            summary="Instantané signé de la configuration d'un pays (mis en cache dans la base du pays)")
async def config_snapshot(country: str, ctx: CurrentCtx) -> dict:
    if country != ctx.principal.country and "admin_central" not in ctx.principal.roles:
        raise Forbidden("Vous ne pouvez lire que la configuration de votre pays.")
    return await svc.country_config(country)


@router.get("/config", response_model=SnapshotOut, summary="Configuration de mon pays (modules actifs, plans, seuils…)")
async def my_config(ctx: CurrentCtx) -> dict:
    return await svc.country_config(ctx.principal.country)


# ── Vue consolidée (agrégats seulement) ────────────────────────────────────────────────

@router.post("/kpis", status_code=204, summary="Pousser un indicateur agrégé d'un pays (tâche système ou intégration)")
async def push_kpi(body: KpiIn, db: Central, ctx: Ctx = can("central.consolidated", "create")) -> None:
    if body.country_code != ctx.principal.country and "admin_central" not in ctx.principal.roles:
        raise Forbidden("Un pays ne pousse que ses propres indicateurs.")
    stmt = insert(CountryKpi).values(**body.model_dump(), pushed_at=datetime.now(UTC))
    await db.execute(stmt.on_conflict_do_update(index_elements=["country_code", "kpi", "period"],
                                                set_={"value": stmt.excluded.value, "pushed_at": stmt.excluded.pushed_at}))
    await db.commit()


@consolidated_router.get("/consolidated/kpis", response_model=list[KpiRow],
                         summary="Tableau de bord consolidé des trois pays (direction, administrateur central)")
async def consolidated_kpis(db: Central, kpi: str | None = None, since: date | None = None, until: date | None = None,
                            _: Ctx = can("central.consolidated", "view")) -> list:
    return await svc.consolidated(db, kpi, since, until)
