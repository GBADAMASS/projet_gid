"""Schémas Pydantic (JSON camelCase) du module Catalogue (CAT)."""
from datetime import date, datetime
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

from pydantic import Field

from app.core.money import Amount, CurrencyCode, SignedAmount
from app.core.schemas import Schema

ValuationMethod = Literal["cmp", "fifo", "standard"]
ExitStrategy = Literal["fifo", "fefo", "libre"]
ArticleStatus = Literal["disponible", "reserve", "en_cours_paiement", "solde", "remis", "retire"]
TrackingMode = Literal["aucun", "lot", "serie"]
SiteKind = Literal["lotissement", "zone"]


# ── Familles & Unités de mesure ────────────────────────────────────────────────────────

class FamilyIn(Schema):
    code: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=120)
    article_type_code: str = Field(min_length=1, max_length=40)
    valuation_method: ValuationMethod = "cmp"
    exit_strategy: ExitStrategy = "libre"
    parent_id: UUID | None = None
    stock_account_id: UUID | None = None


class FamilyPatch(Schema):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    valuation_method: ValuationMethod | None = None
    exit_strategy: ExitStrategy | None = None
    parent_id: UUID | None = None
    stock_account_id: UUID | None = None
    reason: str | None = None


class FamilyOut(Schema):
    id: UUID
    code: str
    name: str
    article_type_code: str
    valuation_method: str
    exit_strategy: str
    parent_id: UUID | None
    stock_account_id: UUID | None
    created_at: datetime
    updated_at: datetime


class UomIn(Schema):
    code: str = Field(min_length=1, max_length=20)
    name: str = Field(min_length=1, max_length=80)
    category: str | None = Field(default=None, max_length=40)


class UomOut(Schema):
    id: UUID
    code: str
    name: str
    category: str | None


class UomConversionIn(Schema):
    from_uom_id: UUID
    to_uom_id: UUID
    factor: Decimal = Field(gt=0)
    article_id: UUID | None = None


class UomConversionOut(Schema):
    id: UUID
    from_uom_id: UUID
    to_uom_id: UUID
    factor: Decimal
    article_id: UUID | None


# ── Sites, Parcelles & Parcs ───────────────────────────────────────────────────────────

class SiteIn(Schema):
    code: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=120)
    kind: SiteKind = "lotissement"
    city: str | None = Field(default=None, max_length=80)
    polygon: dict[str, Any] | None = None
    manager_id: UUID | None = None
    agency_id: UUID | None = None


class SitePatch(Schema):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    city: str | None = Field(default=None, max_length=80)
    polygon: dict[str, Any] | None = None
    manager_id: UUID | None = None
    agency_id: UUID | None = None


class SiteOut(Schema):
    id: UUID
    code: str
    name: str
    kind: str
    city: str | None
    polygon: dict[str, Any] | None
    manager_id: UUID | None
    agency_id: UUID | None
    created_at: datetime


class ParcelIn(Schema):
    number: str = Field(min_length=1, max_length=40)
    area_m2: Decimal | None = Field(default=None, gt=0)
    polygon: dict[str, Any] | None = None


class ParcelOut(Schema):
    id: UUID
    site_id: UUID
    number: str
    area_m2: Decimal | None
    polygon: dict[str, Any] | None


class ParcIn(Schema):
    code: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=120)
    agency_id: UUID
    manager_id: UUID | None = None
    gps: dict[str, Any] | None = None


class ParcPatch(Schema):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    manager_id: UUID | None = None
    gps: dict[str, Any] | None = None


class ParcOut(Schema):
    id: UUID
    code: str
    name: str
    agency_id: UUID
    manager_id: UUID | None
    gps: dict[str, Any] | None


# ── Articles, Variantes, BOM, Pièces jointes ───────────────────────────────────────────

class VariantIn(Schema):
    code: str = Field(min_length=1, max_length=60)
    attributes: dict[str, Any]
    price_delta: SignedAmount = 0


class VariantOut(Schema):
    id: UUID
    article_id: UUID
    code: str
    attributes: dict[str, Any]
    price_delta: int


class DocumentIn(Schema):
    doc_type: str = Field(min_length=1, max_length=60)
    file_path: str = Field(min_length=1, max_length=300)
    retained_until_settled: bool = False
    file_hash: str | None = Field(default=None, max_length=64)


class DocumentOut(Schema):
    id: UUID
    article_id: UUID
    doc_type: str
    file_path: str
    retained_until_settled: bool
    file_hash: str | None
    released_at: datetime | None


class BomLineIn(Schema):
    component_id: UUID
    quantity: Decimal = Field(gt=0)


class BomIn(Schema):
    lines: list[BomLineIn] = Field(min_length=1)


class BomLineOut(Schema):
    id: UUID
    component_id: UUID
    quantity: Decimal


class BomOut(Schema):
    id: UUID
    article_id: UUID
    version: int
    active: bool
    lines: list[BomLineOut]


class ArticleIn(Schema):
    code: str = Field(min_length=1, max_length=60)
    name: str = Field(min_length=1, max_length=160)
    description: str | None = None
    article_type_code: str = Field(min_length=1, max_length=40)
    family_id: UUID | None = None
    sale_price: Amount
    currency: CurrencyCode = "XOF"
    uom_stock_id: UUID | None = None
    uom_purchase_id: UUID | None = None
    uom_sale_id: UUID | None = None
    tracking: TrackingMode = "aucun"
    unique_item: bool | None = None
    fields: dict[str, Any] | None = None
    site_id: UUID | None = None
    parcel_id: UUID | None = None
    parc_id: UUID | None = None
    min_threshold: Decimal | None = Field(default=None, ge=0)
    max_threshold: Decimal | None = Field(default=None, ge=0)
    active: bool = True


class ArticlePatch(Schema):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = None
    family_id: UUID | None = None
    sale_price: Amount | None = None
    uom_stock_id: UUID | None = None
    uom_purchase_id: UUID | None = None
    uom_sale_id: UUID | None = None
    tracking: TrackingMode | None = None
    fields: dict[str, Any] | None = None
    site_id: UUID | None = None
    parcel_id: UUID | None = None
    parc_id: UUID | None = None
    min_threshold: Decimal | None = Field(default=None, ge=0)
    max_threshold: Decimal | None = Field(default=None, ge=0)
    active: bool | None = None
    reason: str | None = None


class ArticleStatusPatch(Schema):
    status: ArticleStatus
    reason: str | None = None


class ArticleOut(Schema):
    id: UUID
    code: str
    name: str
    description: str | None
    article_type_code: str
    family_id: UUID | None
    status: str
    sale_price: int
    currency: str
    uom_stock_id: UUID | None
    uom_purchase_id: UUID | None
    uom_sale_id: UUID | None
    tracking: str
    unique_item: bool
    fields: dict[str, Any] | None
    site_id: UUID | None
    parcel_id: UUID | None
    parc_id: UUID | None
    min_threshold: Decimal | None
    max_threshold: Decimal | None
    active: bool
    variants: list[VariantOut] = []
    documents: list[DocumentOut] = []
    created_at: datetime
    updated_at: datetime


class ArticleImportRow(Schema):
    code: str = Field(min_length=1, max_length=60)
    name: str = Field(min_length=1, max_length=160)
    article_type_code: str = Field(min_length=1, max_length=40)
    family_code: str | None = None
    sale_price: Amount
    description: str | None = None
    tracking: TrackingMode = "aucun"
    fields: dict[str, Any] | None = None


class ArticleImportIn(Schema):
    rows: list[ArticleImportRow] = Field(min_length=1, max_length=500)


class ArticleImportResult(Schema):
    created: int
    updated: int
    errors: list[dict[str, Any]]


# ── Grilles tarifaires ─────────────────────────────────────────────────────────────────

class PriceListItemIn(Schema):
    article_id: UUID
    price: Amount


class PriceListIn(Schema):
    name: str = Field(min_length=1, max_length=120)
    currency: CurrencyCode = "XOF"
    valid_from: date
    valid_to: date | None = None
    active: bool = True
    items: list[PriceListItemIn] = []


class PriceListItemsPut(Schema):
    items: list[PriceListItemIn]
    reason: str | None = None


class PriceListItemOut(Schema):
    id: UUID
    article_id: UUID
    price: int


class PriceListOut(Schema):
    id: UUID
    name: str
    currency: str
    valid_from: date
    valid_to: date | None
    active: bool
    items: list[PriceListItemOut] = []
    created_at: datetime
