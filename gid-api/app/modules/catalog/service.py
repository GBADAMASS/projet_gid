"""Logique métier du module Catalogue (CAT)."""
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import audit
from app.core.audit import Actor
from app.core.errors import BusinessRule, Conflict, NotFound
from app.modules.catalog.models import (Article, ArticleDocument, ArticleFamily, ArticleVariant, Bom, BomLine, Parc,
                                        Parcel, PriceList, PriceListItem, Site, Uom, UomConversion)
from app.modules.central.service import country_config

ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "disponible": {"disponible", "reserve", "en_cours_paiement", "retire"},
    "reserve": {"reserve", "disponible", "en_cours_paiement", "retire"},
    "en_cours_paiement": {"en_cours_paiement", "solde", "disponible"},
    "solde": {"solde", "remis"},
    "remis": {"remis"},
    "retire": {"retire", "disponible"},
}


async def save(session: AsyncSession, obj: Any, conflict_msg: str) -> None:
    session.add(obj)
    try:
        await session.flush()
    except IntegrityError as exc:
        await session.rollback()
        raise Conflict(conflict_msg) from exc


async def get_or_404(session: AsyncSession, model: Any, obj_id: UUID, label: str) -> Any:
    obj = await session.get(model, obj_id)
    if obj is None:
        raise NotFound(f"{label} introuvable.")
    return obj


async def _article_type_def(country: str, type_code: str) -> dict[str, Any]:
    cfg = await country_config(country)
    types = cfg["data"].get("article_types", [])
    match = next((t for t in types if t["code"] == type_code), None)
    if match is None:
        raise BusinessRule(f"Type d'article inconnu ou inactif : {type_code}.", code="type_article_inconnu",
                           fields={"articleTypeCode": "Type d'article inconnu."})
    return match


def _validate_dynamic_fields(type_def: dict[str, Any], fields: dict[str, Any] | None) -> dict[str, Any] | None:
    values = dict(fields or {})
    errors: dict[str, str] = {}
    for f in type_def.get("fields", []):
        key = f["key"]
        val = values.get(key)
        if f.get("required") and (val is None or val == ""):
            errors[f"fields.{key}"] = f"Champ obligatoire : {f['label']}."
            continue
        if val is not None and f.get("field_type") == "select" and f.get("options"):
            if str(val) not in [str(o) for o in f["options"]]:
                errors[f"fields.{key}"] = f"Valeur non autorisée pour {f['label']}."
    if errors:
        raise BusinessRule("Champs spécifiques au type d'article invalides.", code="champs_article_invalides",
                           fields=errors)
    return values or None


async def create_family(session: AsyncSession, actor: Actor, country: str, data: dict[str, Any]) -> ArticleFamily:
    await _article_type_def(country, data["article_type_code"])
    if data.get("parent_id"):
        await get_or_404(session, ArticleFamily, data["parent_id"], "Famille parente")
    obj = ArticleFamily(**data)
    await save(session, obj, "Une famille avec ce code existe déjà.")
    await audit.record(session, actor, "catalog.family.create", "article_family", obj.id,
                       after={"code": obj.code, "name": obj.name, "articleTypeCode": obj.article_type_code})
    return obj


async def update_family(session: AsyncSession, actor: Actor, family_id: UUID, changes: dict[str, Any],
                        reason: str | None) -> ArticleFamily:
    obj = await get_or_404(session, ArticleFamily, family_id, "Famille")
    if changes.get("parent_id") == obj.id:
        raise BusinessRule("Une famille ne peut pas être son propre parent.")
    before = audit.snapshot(obj, ["name", "valuation_method", "exit_strategy", "parent_id", "stock_account_id"])
    for k, v in changes.items():
        setattr(obj, k, v)
    await session.flush()
    after = audit.snapshot(obj, ["name", "valuation_method", "exit_strategy", "parent_id", "stock_account_id"])
    await audit.record(session, actor, "catalog.family.update", "article_family", obj.id,
                       before=before, after=after, reason=reason)
    return obj


async def create_article(session: AsyncSession, actor: Actor, country: str, data: dict[str, Any]) -> Article:
    type_def = await _article_type_def(country, data["article_type_code"])
    if data.get("family_id"):
        fam = await get_or_404(session, ArticleFamily, data["family_id"], "Famille")
        if fam.article_type_code != data["article_type_code"]:
            raise BusinessRule("La famille ne correspond pas au type d'article choisi.",
                               fields={"familyId": "Type d'article incompatible."})
    if data.get("parcel_id"):
        parcel = await get_or_404(session, Parcel, data["parcel_id"], "Parcelle")
        if data.get("site_id") and data["site_id"] != parcel.site_id:
            raise BusinessRule("La parcelle n'appartient pas au site indiqué.", fields={"parcelId": "Site incompatible."})
        data["site_id"] = parcel.site_id
    elif data.get("site_id"):
        await get_or_404(session, Site, data["site_id"], "Site")
    if data.get("parc_id"):
        await get_or_404(session, Parc, data["parc_id"], "Parc")
    for k, label in (("uom_stock_id", "Unité stock"), ("uom_purchase_id", "Unité achat"), ("uom_sale_id", "Unité vente")):
        if data.get(k):
            await get_or_404(session, Uom, data[k], label)
    data["fields"] = _validate_dynamic_fields(type_def, data.get("fields"))
    if data.get("unique_item") is None:
        data["unique_item"] = bool(type_def.get("unique_item", False))
    obj = Article(**data)
    await save(session, obj, "Un article avec ce code (ou cette parcelle) existe déjà.")
    await audit.record(session, actor, "catalog.article.create", "article", obj.id,
                       after={"code": obj.code, "name": obj.name, "salePrice": obj.sale_price,
                              "articleTypeCode": obj.article_type_code})
    return obj


async def update_article(session: AsyncSession, actor: Actor, country: str, article_id: UUID,
                         changes: dict[str, Any], reason: str | None) -> Article:
    obj = await get_or_404(session, Article, article_id, "Article")
    before = audit.snapshot(obj, ["name", "sale_price", "active", "family_id", "tracking", "min_threshold", "max_threshold"])
    if "fields" in changes:
        type_def = await _article_type_def(country, obj.article_type_code)
        merged = {**(obj.fields or {}), **(changes["fields"] or {})}
        changes["fields"] = _validate_dynamic_fields(type_def, merged)
    require_reason = (changes.get("active") is False and obj.active) or (
        "sale_price" in changes and changes["sale_price"] != obj.sale_price
    )
    for k, v in changes.items():
        setattr(obj, k, v)
    await session.flush()
    after = audit.snapshot(obj, ["name", "sale_price", "active", "family_id", "tracking", "min_threshold", "max_threshold"])
    await audit.record(session, actor, "catalog.article.update", "article", obj.id,
                       before=before, after=after, reason=reason, require_reason=require_reason)
    return obj


async def transition_article_status(session: AsyncSession, article_id: UUID, new_status: str, *,
                                    actor: Actor, reason: str | None = None) -> Article:
    """Fait évoluer le statut d'un article en respectant le cycle strict (CAT-03 / UC-12)."""
    obj = await get_or_404(session, Article, article_id, "Article")
    if obj.status == "remis" and new_status != "remis":
        raise BusinessRule("Un article remis ne change plus de statut.", code="statut_article_fige")
    if new_status not in ALLOWED_TRANSITIONS.get(obj.status, set()):
        raise BusinessRule(f"Transition de statut interdite : {obj.status} → {new_status}.",
                           code="transition_statut_interdite")
    before_status = obj.status
    obj.status = new_status
    if new_status == "retire":
        obj.active = False
    elif before_status == "retire" and new_status == "disponible":
        obj.active = True
    await session.flush()
    if before_status != new_status:
        await audit.record(session, actor, "catalog.article.status", "article", obj.id,
                           before={"status": before_status}, after={"status": new_status},
                           reason=reason, require_reason=(new_status == "retire"))
    return obj


async def release_retained_documents(session: AsyncSession, article_id: UUID, *, actor: Actor) -> list[ArticleDocument]:
    """Libère les pièces retenues jusqu'au solde (P16 / UC-12) lorsque l'article est soldé ou remis."""
    article = await get_or_404(session, Article, article_id, "Article")
    if article.status not in ("solde", "remis"):
        raise BusinessRule("Les pièces ne peuvent être remises qu'une fois l'article soldé.", code="article_non_solde")
    now = datetime.now(UTC)
    docs = list((await session.execute(
        select(ArticleDocument).where(ArticleDocument.article_id == article_id,
                                      ArticleDocument.retained_until_settled.is_(True),
                                      ArticleDocument.released_at.is_(None)))).scalars())
    for d in docs:
        d.released_at = now
    await session.flush()
    if docs:
        await audit.record(session, actor, "catalog.documents.release", "article", article_id,
                           after={"releasedCount": len(docs), "documentIds": [str(d.id) for d in docs]})
    return docs


async def create_bom(session: AsyncSession, actor: Actor, article_id: UUID, lines: list[dict[str, Any]]) -> Bom:
    await get_or_404(session, Article, article_id, "Article")
    for line in lines:
        if line["component_id"] == article_id:
            raise BusinessRule("Un kit ne peut pas contenir l'article lui-même.")
        await get_or_404(session, Article, line["component_id"], "Composant")
    existing = list((await session.execute(select(Bom).where(Bom.article_id == article_id).order_by(Bom.version.desc()))).scalars())
    next_version = (existing[0].version + 1) if existing else 1
    for b in existing:
        b.active = False
    bom = Bom(article_id=article_id, version=next_version, active=True,
              lines=[BomLine(component_id=l["component_id"], quantity=Decimal(l["quantity"])) for l in lines])
    session.add(bom)
    await session.flush()
    await audit.record(session, actor, "catalog.bom.create", "bom", bom.id,
                       after={"articleId": str(article_id), "version": next_version, "linesCount": len(lines)})
    return bom


async def import_articles(session: AsyncSession, actor: Actor, country: str, rows: list[dict[str, Any]]) -> dict[str, Any]:
    created, updated = 0, 0
    errors: list[dict[str, Any]] = []
    families = {f.code: f for f in (await session.execute(select(ArticleFamily))).scalars()}
    for idx, row in enumerate(rows, start=1):
        try:
            async with session.begin_nested():
                fam_code = row.pop("family_code", None)
                family_id = None
                if fam_code:
                    if fam_code not in families:
                        raise BusinessRule(f"Famille inconnue : {fam_code}.")
                    family_id = families[fam_code].id
                existing = (await session.execute(select(Article).where(Article.code == row["code"]))).scalar_one_or_none()
                if existing is None:
                    await create_article(session, actor, country, {**row, "family_id": family_id})
                    created += 1
                else:
                    await update_article(session, actor, country, existing.id,
                                         {"name": row["name"], "sale_price": row["sale_price"],
                                          "description": row.get("description"), "family_id": family_id,
                                          **({"fields": row["fields"]} if row.get("fields") is not None else {})},
                                         reason="Import catalogue (CAT-06)")
                    updated += 1
        except Exception as exc:  # noqa: BLE001
            errors.append({"row": idx, "code": row.get("code"), "detail": str(exc)})
    return {"created": created, "updated": updated, "errors": errors}


async def upsert_price_list_items(session: AsyncSession, actor: Actor, price_list_id: UUID,
                                  items: list[dict[str, Any]], reason: str | None) -> PriceList:
    pl = await get_or_404(session, PriceList, price_list_id, "Grille tarifaire")
    for item in items:
        await get_or_404(session, Article, item["article_id"], "Article")
    pl.items.clear()
    await session.flush()
    pl.items.extend(PriceListItem(article_id=i["article_id"], price=i["price"]) for i in items)
    await session.flush()
    await audit.record(session, actor, "catalog.price_list.items", "price_list", pl.id,
                       after={"count": len(items)}, reason=reason)
    return pl
