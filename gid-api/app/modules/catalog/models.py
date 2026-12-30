"""Module CAT · Catalogue multi-types — tables de la base PAYS."""
from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import (BigInteger, Boolean, CheckConstraint, Date, DateTime, ForeignKey, Index, Integer, Numeric,
                        String, Text, UniqueConstraint, text)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import CountryBase, Timestamps, UUIDPk

VALUATION_METHODS = ("cmp", "fifo", "standard")
EXIT_STRATEGIES = ("fifo", "fefo", "libre")
ARTICLE_STATUSES = ("disponible", "reserve", "en_cours_paiement", "solde", "remis", "retire")
TRACKING_MODES = ("aucun", "lot", "serie")
SITE_KINDS = ("lotissement", "zone")


class ArticleFamily(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "article_family"
    __table_args__ = (
        CheckConstraint(f"valuation_method IN {VALUATION_METHODS}", name="valuation_method"),
        CheckConstraint(f"exit_strategy IN {EXIT_STRATEGIES}", name="exit_strategy"),
    )

    code: Mapped[str] = mapped_column(String(40), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    article_type_code: Mapped[str] = mapped_column(String(40), index=True)
    valuation_method: Mapped[str] = mapped_column(String(16), default="cmp")
    exit_strategy: Mapped[str] = mapped_column(String(16), default="libre")
    parent_id: Mapped[UUID | None] = mapped_column(ForeignKey("article_family.id", ondelete="SET NULL"), index=True)
    stock_account_id: Mapped[UUID | None] = mapped_column(doc="Référence au compte de stock (module CPT)")


class Uom(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "uom"

    code: Mapped[str] = mapped_column(String(20), unique=True)
    name: Mapped[str] = mapped_column(String(80))
    category: Mapped[str | None] = mapped_column(String(40))


class Site(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "site"
    __table_args__ = (CheckConstraint(f"kind IN {SITE_KINDS}", name="kind"),)

    code: Mapped[str] = mapped_column(String(40), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    kind: Mapped[str] = mapped_column(String(20), default="lotissement")
    city: Mapped[str | None] = mapped_column(String(80))
    polygon: Mapped[dict[str, Any] | None] = mapped_column(JSONB, doc="GeoJSON Polygon du lotissement ou de la zone")
    manager_id: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"), index=True)
    agency_id: Mapped[UUID | None] = mapped_column(ForeignKey("agency.id", ondelete="SET NULL"), index=True)


class Parcel(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "parcel"
    __table_args__ = (UniqueConstraint("site_id", "number", name="uq_parcel_site_number"),)

    site_id: Mapped[UUID] = mapped_column(ForeignKey("site.id", ondelete="CASCADE"), index=True)
    number: Mapped[str] = mapped_column(String(40))
    area_m2: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    polygon: Mapped[dict[str, Any] | None] = mapped_column(JSONB, doc="GeoJSON Polygon de la parcelle")


class Parc(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "parc"

    code: Mapped[str] = mapped_column(String(40), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    agency_id: Mapped[UUID] = mapped_column(ForeignKey("agency.id", ondelete="RESTRICT"), index=True)
    manager_id: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"), index=True)
    gps: Mapped[dict[str, Any] | None] = mapped_column(JSONB, doc="Coordonnées {lat, lng}")


class Article(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "article"
    __table_args__ = (
        CheckConstraint(f"status IN {ARTICLE_STATUSES}", name="status"),
        CheckConstraint(f"tracking IN {TRACKING_MODES}", name="tracking"),
        CheckConstraint("sale_price >= 0", name="sale_price"),
    )

    code: Mapped[str] = mapped_column(String(60), unique=True)
    name: Mapped[str] = mapped_column(String(160))
    description: Mapped[str | None] = mapped_column(Text)
    article_type_code: Mapped[str] = mapped_column(String(40), index=True)
    family_id: Mapped[UUID | None] = mapped_column(ForeignKey("article_family.id", ondelete="SET NULL"), index=True)
    status: Mapped[str] = mapped_column(String(24), default="disponible", index=True)
    sale_price: Mapped[int] = mapped_column(BigInteger, doc="Prix de vente en entiers FCFA")
    currency: Mapped[str] = mapped_column(String(3), default="XOF")
    uom_stock_id: Mapped[UUID | None] = mapped_column(ForeignKey("uom.id", ondelete="SET NULL"))
    uom_purchase_id: Mapped[UUID | None] = mapped_column(ForeignKey("uom.id", ondelete="SET NULL"))
    uom_sale_id: Mapped[UUID | None] = mapped_column(ForeignKey("uom.id", ondelete="SET NULL"))
    tracking: Mapped[str] = mapped_column(String(10), default="aucun")
    unique_item: Mapped[bool] = mapped_column(Boolean, default=False)
    fields: Mapped[dict[str, Any] | None] = mapped_column(JSONB, doc="Champs dynamiques du type d'article")
    site_id: Mapped[UUID | None] = mapped_column(ForeignKey("site.id", ondelete="SET NULL"), index=True)
    parcel_id: Mapped[UUID | None] = mapped_column(ForeignKey("parcel.id", ondelete="SET NULL"), unique=True)
    parc_id: Mapped[UUID | None] = mapped_column(ForeignKey("parc.id", ondelete="SET NULL"), index=True)
    min_threshold: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    max_threshold: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)

    variants: Mapped[list["ArticleVariant"]] = relationship(lazy="selectin", cascade="all, delete-orphan")
    documents: Mapped[list["ArticleDocument"]] = relationship(lazy="selectin", cascade="all, delete-orphan")


class UomConversion(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "uom_conversion"
    __table_args__ = (
        UniqueConstraint("from_uom_id", "to_uom_id", "article_id", name="uq_uom_conversion_article"),
        Index("ux_uom_conversion_global", "from_uom_id", "to_uom_id", unique=True,
              postgresql_where=text("article_id IS NULL")),
        CheckConstraint("factor > 0", name="factor"),
    )

    from_uom_id: Mapped[UUID] = mapped_column(ForeignKey("uom.id", ondelete="CASCADE"), index=True)
    to_uom_id: Mapped[UUID] = mapped_column(ForeignKey("uom.id", ondelete="CASCADE"), index=True)
    factor: Mapped[Decimal] = mapped_column(Numeric(18, 4))
    article_id: Mapped[UUID | None] = mapped_column(ForeignKey("article.id", ondelete="CASCADE"), index=True)


class ArticleVariant(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "article_variant"

    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="CASCADE"), index=True)
    code: Mapped[str] = mapped_column(String(60), unique=True)
    attributes: Mapped[dict[str, Any]] = mapped_column(JSONB)
    price_delta: Mapped[int] = mapped_column(BigInteger, default=0)


class Bom(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "bom"

    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="CASCADE"), index=True)
    version: Mapped[int] = mapped_column(Integer, default=1)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    lines: Mapped[list["BomLine"]] = relationship(lazy="selectin", cascade="all, delete-orphan")


class BomLine(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "bom_line"
    __table_args__ = (CheckConstraint("quantity > 0", name="quantity"),)

    bom_id: Mapped[UUID] = mapped_column(ForeignKey("bom.id", ondelete="CASCADE"), index=True)
    component_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="RESTRICT"), index=True)
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 4))


class ArticleDocument(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "article_document"

    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="CASCADE"), index=True)
    doc_type: Mapped[str] = mapped_column(String(60))
    file_path: Mapped[str] = mapped_column(String(300))
    retained_until_settled: Mapped[bool] = mapped_column(Boolean, default=False)
    file_hash: Mapped[str | None] = mapped_column(String(64))
    released_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class PriceList(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "price_list"

    name: Mapped[str] = mapped_column(String(120))
    currency: Mapped[str] = mapped_column(String(3), default="XOF")
    valid_from: Mapped[date] = mapped_column(Date)
    valid_to: Mapped[date | None] = mapped_column(Date)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    items: Mapped[list["PriceListItem"]] = relationship(lazy="selectin", cascade="all, delete-orphan")


class PriceListItem(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "price_list_item"
    __table_args__ = (
        UniqueConstraint("price_list_id", "article_id", name="uq_price_list_item_article"),
        CheckConstraint("price >= 0", name="price"),
    )

    price_list_id: Mapped[UUID] = mapped_column(ForeignKey("price_list.id", ondelete="CASCADE"), index=True)
    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="CASCADE"), index=True)
    price: Mapped[int] = mapped_column(BigInteger)
