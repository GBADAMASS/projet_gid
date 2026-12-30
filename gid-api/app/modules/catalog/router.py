"""Routes du module Catalogue (CAT) : /api/v1/catalog/*."""
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import or_, select

from app.core import audit
from app.core.deps import Ctx, require
from app.core.modules import module_enabled
from app.core.pagination import Page, PageParams, page_of, page_params, paginate
from app.modules.catalog import service as svc
from app.modules.catalog.models import (Article, ArticleDocument, ArticleFamily, ArticleVariant, Bom, Parc, Parcel,
                                        PriceList, PriceListItem, Site, Uom, UomConversion)
from app.modules.catalog.schemas import (ArticleImportIn, ArticleImportResult, ArticleIn, ArticleOut, ArticlePatch,
                                         ArticleStatusPatch, BomIn, BomOut, DocumentIn, DocumentOut, FamilyIn,
                                         FamilyOut, FamilyPatch, ParcIn, ParcOut, ParcPatch, ParcelIn, ParcelOut,
                                         PriceListIn, PriceListItemsPut, PriceListOut, SiteIn, SiteOut, SitePatch,
                                         UomConversionIn, UomConversionOut, UomIn, UomOut, VariantIn, VariantOut)

router = APIRouter(prefix="/catalog", tags=["Catalogue (CAT)"], dependencies=[Depends(module_enabled("catalog"))])


def can(screen: str, action: str):
    return Depends(require(screen, action))


# ── Familles & Unités ──────────────────────────────────────────────────────────────────

@router.get("/families", response_model=list[FamilyOut])
async def list_families(ctx: Ctx = can("catalog.families", "view")) -> list:
    return list((await ctx.session.execute(select(ArticleFamily).order_by(ArticleFamily.name))).scalars())


@router.post("/families", response_model=FamilyOut, status_code=201)
async def create_family(body: FamilyIn, ctx: Ctx = can("catalog.families", "create")) -> ArticleFamily:
    obj = await svc.create_family(ctx.session, ctx.principal.actor, ctx.principal.country, body.model_dump())
    await ctx.session.commit()
    return obj


@router.patch("/families/{family_id}", response_model=FamilyOut)
async def update_family(family_id: UUID, body: FamilyPatch, ctx: Ctx = can("catalog.families", "update")) -> ArticleFamily:
    obj = await svc.update_family(ctx.session, ctx.principal.actor, family_id,
                                  body.model_dump(exclude={"reason"}, exclude_none=True), body.reason)
    await ctx.session.commit()
    return obj


@router.get("/uoms", response_model=list[UomOut])
async def list_uoms(ctx: Ctx = can("catalog.families", "view")) -> list:
    return list((await ctx.session.execute(select(Uom).order_by(Uom.code))).scalars())


@router.post("/uoms", response_model=UomOut, status_code=201)
async def create_uom(body: UomIn, ctx: Ctx = can("catalog.families", "create")) -> Uom:
    obj = Uom(**body.model_dump())
    await svc.save(ctx.session, obj, "Cette unité de mesure existe déjà.")
    await audit.record(ctx.session, ctx.principal.actor, "catalog.uom.create", "uom", obj.id, after={"code": obj.code})
    await ctx.session.commit()
    return obj


@router.get("/uom-conversions", response_model=list[UomConversionOut])
async def list_uom_conversions(ctx: Ctx = can("catalog.families", "view")) -> list:
    return list((await ctx.session.execute(select(UomConversion))).scalars())


@router.post("/uom-conversions", response_model=UomConversionOut, status_code=201)
async def create_uom_conversion(body: UomConversionIn, ctx: Ctx = can("catalog.families", "create")) -> UomConversion:
    await svc.get_or_404(ctx.session, Uom, body.from_uom_id, "Unité source")
    await svc.get_or_404(ctx.session, Uom, body.to_uom_id, "Unité cible")
    if body.article_id:
        await svc.get_or_404(ctx.session, Article, body.article_id, "Article")
    obj = UomConversion(**body.model_dump())
    await svc.save(ctx.session, obj, "Cette conversion d'unité existe déjà.")
    await ctx.session.commit()
    return obj


# ── Sites, Parcelles & Parcs ───────────────────────────────────────────────────────────

@router.get("/sites", response_model=list[SiteOut])
async def list_sites(ctx: Ctx = can("catalog.sites", "view")) -> list:
    stmt = select(Site).where(ctx.principal.agency_filter(Site.agency_id) | Site.agency_id.is_(None)).order_by(Site.name)
    return list((await ctx.session.execute(stmt)).scalars())


@router.post("/sites", response_model=SiteOut, status_code=201)
async def create_site(body: SiteIn, ctx: Ctx = can("catalog.sites", "create")) -> Site:
    obj = Site(**body.model_dump())
    await svc.save(ctx.session, obj, "Un site avec ce code existe déjà.")
    await audit.record(ctx.session, ctx.principal.actor, "catalog.site.create", "site", obj.id, after={"code": obj.code})
    await ctx.session.commit()
    return obj


@router.patch("/sites/{site_id}", response_model=SiteOut)
async def update_site(site_id: UUID, body: SitePatch, ctx: Ctx = can("catalog.sites", "update")) -> Site:
    obj = await svc.get_or_404(ctx.session, Site, site_id, "Site")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(obj, k, v)
    await ctx.session.commit()
    return obj


@router.get("/sites/{site_id}/parcels", response_model=list[ParcelOut])
async def list_parcels(site_id: UUID, ctx: Ctx = can("catalog.sites", "view")) -> list:
    await svc.get_or_404(ctx.session, Site, site_id, "Site")
    return list((await ctx.session.execute(select(Parcel).where(Parcel.site_id == site_id).order_by(Parcel.number))).scalars())


@router.post("/sites/{site_id}/parcels", response_model=ParcelOut, status_code=201)
async def create_parcel(site_id: UUID, body: ParcelIn, ctx: Ctx = can("catalog.sites", "create")) -> Parcel:
    await svc.get_or_404(ctx.session, Site, site_id, "Site")
    obj = Parcel(site_id=site_id, **body.model_dump())
    await svc.save(ctx.session, obj, "Ce numéro de parcelle existe déjà sur ce site.")
    await audit.record(ctx.session, ctx.principal.actor, "catalog.parcel.create", "parcel", obj.id,
                       after={"siteId": str(site_id), "number": obj.number})
    await ctx.session.commit()
    return obj


@router.get("/parcs", response_model=list[ParcOut])
async def list_parcs(ctx: Ctx = can("catalog.sites", "view")) -> list:
    stmt = select(Parc).where(ctx.principal.agency_filter(Parc.agency_id)).order_by(Parc.name)
    return list((await ctx.session.execute(stmt)).scalars())


@router.post("/parcs", response_model=ParcOut, status_code=201)
async def create_parc(body: ParcIn, ctx: Ctx = can("catalog.sites", "create")) -> Parc:
    obj = Parc(**body.model_dump())
    await svc.save(ctx.session, obj, "Un parc avec ce code existe déjà.")
    await audit.record(ctx.session, ctx.principal.actor, "catalog.parc.create", "parc", obj.id, after={"code": obj.code})
    await ctx.session.commit()
    return obj


@router.patch("/parcs/{parc_id}", response_model=ParcOut)
async def update_parc(parc_id: UUID, body: ParcPatch, ctx: Ctx = can("catalog.sites", "update")) -> Parc:
    obj = await svc.get_or_404(ctx.session, Parc, parc_id, "Parc")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(obj, k, v)
    await ctx.session.commit()
    return obj


# ── Articles, Variantes, BOM, Pièces jointes & Import ──────────────────────────────────

@router.get("/articles", response_model=Page[ArticleOut])
async def list_articles(params: Annotated[PageParams, Depends(page_params)],
                        q: str | None = None, family_id: UUID | None = None, article_type_code: str | None = None,
                        status: str | None = None, active: bool | None = None,
                        ctx: Ctx = can("catalog.articles", "view")) -> dict:
    stmt = select(Article).order_by(Article.name)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(Article.name.ilike(like), Article.code.ilike(like)))
    if family_id:
        stmt = stmt.where(Article.family_id == family_id)
    if article_type_code:
        stmt = stmt.where(Article.article_type_code == article_type_code)
    if status:
        stmt = stmt.where(Article.status == status)
    if active is not None:
        stmt = stmt.where(Article.active.is_(active))
    rows, total = await paginate(ctx.session, stmt, params)
    return page_of([ArticleOut.model_validate(a) for a in rows], total, params)


@router.post("/articles", response_model=ArticleOut, status_code=201)
async def create_article(body: ArticleIn, ctx: Ctx = can("catalog.articles", "create")) -> Article:
    obj = await svc.create_article(ctx.session, ctx.principal.actor, ctx.principal.country, body.model_dump())
    await ctx.session.commit()
    return (await ctx.session.execute(select(Article).where(Article.id == obj.id))).scalar_one()


@router.post("/articles/import", response_model=ArticleImportResult)
async def import_articles(body: ArticleImportIn, ctx: Ctx = can("catalog.import", "create")) -> dict:
    res = await svc.import_articles(ctx.session, ctx.principal.actor, ctx.principal.country,
                                    [r.model_dump() for r in body.rows])
    await ctx.session.commit()
    return res


@router.get("/articles/{article_id}", response_model=ArticleOut)
async def get_article(article_id: UUID, ctx: Ctx = can("catalog.articles", "view")) -> Article:
    return await svc.get_or_404(ctx.session, Article, article_id, "Article")


@router.patch("/articles/{article_id}", response_model=ArticleOut)
async def update_article(article_id: UUID, body: ArticlePatch, ctx: Ctx = can("catalog.articles", "update")) -> Article:
    obj = await svc.update_article(ctx.session, ctx.principal.actor, ctx.principal.country, article_id,
                                   body.model_dump(exclude={"reason"}, exclude_unset=True), body.reason)
    await ctx.session.commit()
    return (await ctx.session.execute(select(Article).where(Article.id == obj.id))).scalar_one()


@router.patch("/articles/{article_id}/status", response_model=ArticleOut)
async def change_article_status(article_id: UUID, body: ArticleStatusPatch,
                                ctx: Ctx = can("catalog.articles", "validate")) -> Article:
    obj = await svc.transition_article_status(ctx.session, article_id, body.status,
                                              actor=ctx.principal.actor, reason=body.reason)
    await ctx.session.commit()
    return (await ctx.session.execute(select(Article).where(Article.id == obj.id))).scalar_one()


@router.post("/articles/{article_id}/variants", response_model=VariantOut, status_code=201)
async def add_variant(article_id: UUID, body: VariantIn, ctx: Ctx = can("catalog.articles", "update")) -> ArticleVariant:
    await svc.get_or_404(ctx.session, Article, article_id, "Article")
    obj = ArticleVariant(article_id=article_id, **body.model_dump())
    await svc.save(ctx.session, obj, "Une variante avec ce code existe déjà.")
    await ctx.session.commit()
    return obj


@router.get("/articles/{article_id}/bom", response_model=list[BomOut])
async def list_boms(article_id: UUID, ctx: Ctx = can("catalog.families", "view")) -> list:
    await svc.get_or_404(ctx.session, Article, article_id, "Article")
    return list((await ctx.session.execute(select(Bom).where(Bom.article_id == article_id).order_by(Bom.version.desc()))).scalars())


@router.post("/articles/{article_id}/bom", response_model=BomOut, status_code=201)
async def create_bom(article_id: UUID, body: BomIn, ctx: Ctx = can("catalog.families", "create")) -> Bom:
    obj = await svc.create_bom(ctx.session, ctx.principal.actor, article_id, [l.model_dump() for l in body.lines])
    await ctx.session.commit()
    return (await ctx.session.execute(select(Bom).where(Bom.id == obj.id))).scalar_one()


@router.get("/articles/{article_id}/documents", response_model=list[DocumentOut])
async def list_documents(article_id: UUID, ctx: Ctx = can("catalog.articles", "view")) -> list:
    await svc.get_or_404(ctx.session, Article, article_id, "Article")
    return list((await ctx.session.execute(select(ArticleDocument).where(ArticleDocument.article_id == article_id))).scalars())


@router.post("/articles/{article_id}/documents", response_model=DocumentOut, status_code=201)
async def add_document(article_id: UUID, body: DocumentIn, ctx: Ctx = can("catalog.articles", "update")) -> ArticleDocument:
    await svc.get_or_404(ctx.session, Article, article_id, "Article")
    obj = ArticleDocument(article_id=article_id, **body.model_dump())
    ctx.session.add(obj)
    await ctx.session.flush()
    await audit.record(ctx.session, ctx.principal.actor, "catalog.document.add", "article_document", obj.id,
                       after={"articleId": str(article_id), "docType": obj.doc_type,
                              "retained": obj.retained_until_settled})
    await ctx.session.commit()
    return obj


@router.post("/articles/{article_id}/documents/release", response_model=list[DocumentOut])
async def release_documents(article_id: UUID, ctx: Ctx = can("catalog.articles", "validate")) -> list:
    docs = await svc.release_retained_documents(ctx.session, article_id, actor=ctx.principal.actor)
    await ctx.session.commit()
    return docs


# ── Grilles tarifaires ─────────────────────────────────────────────────────────────────

@router.get("/price-lists", response_model=list[PriceListOut])
async def list_price_lists(ctx: Ctx = can("catalog.prices", "view")) -> list:
    return list((await ctx.session.execute(select(PriceList).order_by(PriceList.valid_from.desc()))).scalars())


@router.post("/price-lists", response_model=PriceListOut, status_code=201)
async def create_price_list(body: PriceListIn, ctx: Ctx = can("catalog.prices", "create")) -> PriceList:
    for item in body.items:
        await svc.get_or_404(ctx.session, Article, item.article_id, "Article")
    pl = PriceList(name=body.name, currency=body.currency, valid_from=body.valid_from, valid_to=body.valid_to,
                   active=body.active, items=[PriceListItem(**i.model_dump()) for i in body.items])
    ctx.session.add(pl)
    await ctx.session.flush()
    await audit.record(ctx.session, ctx.principal.actor, "catalog.price_list.create", "price_list", pl.id,
                       after={"name": pl.name, "itemsCount": len(pl.items)})
    await ctx.session.commit()
    return (await ctx.session.execute(select(PriceList).where(PriceList.id == pl.id))).scalar_one()


@router.put("/price-lists/{price_list_id}/items", response_model=PriceListOut)
async def replace_price_list_items(price_list_id: UUID, body: PriceListItemsPut,
                                   ctx: Ctx = can("catalog.prices", "update")) -> PriceList:
    pl = await svc.upsert_price_list_items(ctx.session, ctx.principal.actor, price_list_id,
                                           [i.model_dump() for i in body.items], body.reason)
    await ctx.session.commit()
    return (await ctx.session.execute(select(PriceList).where(PriceList.id == pl.id))).scalar_one()
