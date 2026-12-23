"""Module STK · Stock, magasins et stock avancé — 32 tables de la base PAYS."""
from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import (BigInteger, Boolean, CheckConstraint, Date, DateTime, ForeignKey, Index, Integer, Numeric,
                        String, Text, UniqueConstraint, func, text)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import CountryBase, Timestamps, UUIDPk

WAREHOUSE_KINDS = ("magasin", "site", "parc", "vehicule_commercial")
LOCATION_KINDS = ("entrepot", "zone", "allee", "rack", "niveau", "case", "reception", "quarantaine", "expedition",
                  "rebut", "perte")
LOT_STATUSES = ("libre", "quarantaine", "bloque")
SERIAL_STATUSES = ("en_stock", "reserve", "vendu", "en_main", "rendu", "perdu")
MOVE_KINDS = ("reception", "sortie", "remise_commercial", "retour_commercial", "transfert_sortie", "transfert_entree",
              "ajustement", "rebut", "perte", "retour_fournisseur", "retour_client", "inventaire", "consignation")
LABEL_KINDS = ("emplacement", "lot", "article")
HANDOVER_STATUSES = ("demandee", "validee", "confirmee", "annulee")
RETURN_KINDS = ("commercial", "client", "fournisseur")
RETURN_CONDITIONS = ("bon", "endommage", "perdu")
RETURN_STATUSES = ("brouillon", "valide", "clos")
TRANSFER_KINDS = ("inter_agence", "inter_pays")
TRANSFER_STATUSES = ("demande", "valide", "en_transit", "recu", "ecart", "annule")
INVENTORY_KINDS = ("tournant", "complet")
INVENTORY_STATUSES = ("ouvert", "comptage", "ecarts", "valide", "clos")
ADJUSTMENT_KINDS = ("casse", "perte", "vol", "rebut", "ecart", "autre")
ADJUSTMENT_STATUSES = ("propose", "valide", "refuse")
CONSIGNMENT_KINDS = ("chez_tiers", "depot_recu")
CONSIGNMENT_STATUSES = ("ouvert", "rapproche", "clos")
PR_STATUSES = ("brouillon", "soumise", "approuvee", "rejetee", "commandee")
PO_STATUSES = ("brouillon", "envoye", "partiel", "recu", "clos", "annule")
RECEIPT_STATUSES = ("brouillon", "controle", "rangee", "refusee")
QC_DECISIONS = ("accepte", "refuse", "a_controler")
VALUATION_METHODS = ("cmp", "fifo", "standard")
LANDED_COST_KINDS = ("transport", "douane", "assurance", "autre")
LANDED_ALLOCATIONS = ("valeur", "quantite", "poids")


class Warehouse(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "warehouse"
    __table_args__ = (CheckConstraint(f"kind IN {WAREHOUSE_KINDS}", name="kind"),)

    agency_id: Mapped[UUID] = mapped_column(ForeignKey("agency.id", ondelete="RESTRICT"), index=True)
    code: Mapped[str] = mapped_column(String(40), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    kind: Mapped[str] = mapped_column(String(24), default="magasin")
    manager_id: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"), index=True)
    capacity: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    address: Mapped[str | None] = mapped_column(String(200))


class Location(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "location"
    __table_args__ = (
        UniqueConstraint("warehouse_id", "code", name="uq_location_warehouse_code"),
        CheckConstraint(f"kind IN {LOCATION_KINDS}", name="kind"),
    )

    warehouse_id: Mapped[UUID] = mapped_column(ForeignKey("warehouse.id", ondelete="CASCADE"), index=True)
    parent_id: Mapped[UUID | None] = mapped_column(ForeignKey("location.id", ondelete="SET NULL"), index=True)
    code: Mapped[str] = mapped_column(String(60))
    kind: Mapped[str] = mapped_column(String(20))
    capacity: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    qr_code: Mapped[str | None] = mapped_column(String(120), unique=True)


class Supplier(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "supplier"

    code: Mapped[str] = mapped_column(String(40), unique=True)
    name: Mapped[str] = mapped_column(String(160))
    phone: Mapped[str | None] = mapped_column(String(30))
    email: Mapped[str | None] = mapped_column(String(160))
    address: Mapped[str | None] = mapped_column(Text)
    avg_lead_days: Mapped[int | None] = mapped_column(Integer)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    partner_id: Mapped[UUID | None] = mapped_column(index=True, doc="Référence partenaire (module CPT)")


class SupplierScore(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "supplier_score"
    __table_args__ = (UniqueConstraint("supplier_id", "period", name="uq_supplier_score_period"),)

    supplier_id: Mapped[UUID] = mapped_column(ForeignKey("supplier.id", ondelete="CASCADE"), index=True)
    period: Mapped[date] = mapped_column(Date)
    on_time_pct: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    conformity_pct: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    price_variance_pct: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    score: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))


class StockLot(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "stock_lot"
    __table_args__ = (
        UniqueConstraint("article_id", "number", name="uq_stock_lot_article_number"),
        CheckConstraint(f"status IN {LOT_STATUSES}", name="status"),
    )

    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="CASCADE"), index=True)
    number: Mapped[str] = mapped_column(String(80))
    expiry_date: Mapped[date | None] = mapped_column(Date, index=True)
    supplier_id: Mapped[UUID | None] = mapped_column(ForeignKey("supplier.id", ondelete="SET NULL"), index=True)
    received_on: Mapped[date | None] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(16), default="libre", index=True)


class StockSerial(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "stock_serial"
    __table_args__ = (
        UniqueConstraint("article_id", "number", name="uq_stock_serial_article_number"),
        CheckConstraint(f"status IN {SERIAL_STATUSES}", name="status"),
    )

    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="CASCADE"), index=True)
    lot_id: Mapped[UUID | None] = mapped_column(ForeignKey("stock_lot.id", ondelete="SET NULL"), index=True)
    number: Mapped[str] = mapped_column(String(80))
    imei: Mapped[str | None] = mapped_column(String(60))
    chassis: Mapped[str | None] = mapped_column(String(60))
    status: Mapped[str] = mapped_column(String(16), default="en_stock", index=True)
    location_id: Mapped[UUID | None] = mapped_column(ForeignKey("location.id", ondelete="SET NULL"), index=True)


class StockQuant(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "stock_quant"
    __table_args__ = (
        CheckConstraint("qty_physical >= 0", name="qty_physical"),
        CheckConstraint("qty_reserved >= 0", name="qty_reserved"),
        CheckConstraint("qty_reserved <= qty_physical", name="reserved_le_physical"),
        Index(
            "ux_stock_quant",
            "article_id",
            text("coalesce(lot_id, '00000000-0000-0000-0000-000000000000'::uuid)"),
            "location_id",
            unique=True,
        ),
    )

    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="RESTRICT"), index=True)
    lot_id: Mapped[UUID | None] = mapped_column(ForeignKey("stock_lot.id", ondelete="RESTRICT"), index=True)
    location_id: Mapped[UUID] = mapped_column(ForeignKey("location.id", ondelete="RESTRICT"), index=True)
    qty_physical: Mapped[Decimal] = mapped_column(Numeric(18, 4), default=Decimal("0"))
    qty_reserved: Mapped[Decimal] = mapped_column(Numeric(18, 4), default=Decimal("0"))


class StockMove(UUIDPk, CountryBase):
    """Journal des mouvements (ajout seul — UPDATE/DELETE interdits par trigger PostgreSQL)."""
    __tablename__ = "stock_move"
    __table_args__ = (
        CheckConstraint(f"kind IN {MOVE_KINDS}", name="kind"),
        CheckConstraint("quantity <> 0", name="nonzero_qty"),
    )

    kind: Mapped[str] = mapped_column(String(24), index=True)
    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="RESTRICT"), index=True)
    lot_id: Mapped[UUID | None] = mapped_column(ForeignKey("stock_lot.id", ondelete="RESTRICT"), index=True)
    serial_id: Mapped[UUID | None] = mapped_column(ForeignKey("stock_serial.id", ondelete="RESTRICT"), index=True)
    from_location_id: Mapped[UUID | None] = mapped_column(ForeignKey("location.id", ondelete="RESTRICT"), index=True)
    to_location_id: Mapped[UUID | None] = mapped_column(ForeignKey("location.id", ondelete="RESTRICT"), index=True)
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 4))
    unit_cost: Mapped[int | None] = mapped_column(BigInteger)
    reason: Mapped[str | None] = mapped_column(Text)
    piece_type: Mapped[str | None] = mapped_column(String(40))
    piece_id: Mapped[UUID | None] = mapped_column(index=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="RESTRICT"), index=True)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    commercial_id: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"), index=True)
    client_op_id: Mapped[UUID | None] = mapped_column(unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class StockInHand(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "stock_in_hand"
    __table_args__ = (CheckConstraint("quantity >= 0", name="quantity"),)

    commercial_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="RESTRICT"), index=True)
    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="RESTRICT"), index=True)
    lot_id: Mapped[UUID | None] = mapped_column(ForeignKey("stock_lot.id", ondelete="SET NULL"), index=True)
    serial_id: Mapped[UUID | None] = mapped_column(ForeignKey("stock_serial.id", ondelete="SET NULL"), index=True)
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 4), default=Decimal("0"))


class LabelPrint(UUIDPk, CountryBase):
    __tablename__ = "label_print"
    __table_args__ = (CheckConstraint(f"kind IN {LABEL_KINDS}", name="kind"),)

    kind: Mapped[str] = mapped_column(String(20))
    target_id: Mapped[UUID]
    code: Mapped[str] = mapped_column(String(120))
    printed_by: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"), index=True)
    printed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class HandOver(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "hand_over"
    __table_args__ = (CheckConstraint(f"status IN {HANDOVER_STATUSES}", name="status"),)

    commercial_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="RESTRICT"), index=True)
    storekeeper_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="RESTRICT"), index=True)
    warehouse_id: Mapped[UUID] = mapped_column(ForeignKey("warehouse.id", ondelete="RESTRICT"), index=True)
    status: Mapped[str] = mapped_column(String(16), default="demandee")
    signature: Mapped[str | None] = mapped_column(Text)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    lines: Mapped[list["HandOverLine"]] = relationship(lazy="selectin", cascade="all, delete-orphan")


class HandOverLine(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "hand_over_line"
    __table_args__ = (CheckConstraint("quantity > 0", name="quantity"),)

    hand_over_id: Mapped[UUID] = mapped_column(ForeignKey("hand_over.id", ondelete="CASCADE"), index=True)
    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="RESTRICT"), index=True)
    lot_id: Mapped[UUID | None] = mapped_column(ForeignKey("stock_lot.id", ondelete="SET NULL"))
    serial_id: Mapped[UUID | None] = mapped_column(ForeignKey("stock_serial.id", ondelete="SET NULL"))
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 4))


class StockReturn(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "stock_return"
    __table_args__ = (
        CheckConstraint(f"kind IN {RETURN_KINDS}", name="kind"),
        CheckConstraint(f"condition IS NULL OR condition IN {RETURN_CONDITIONS}", name="condition"),
        CheckConstraint(f"status IN {RETURN_STATUSES}", name="status"),
    )

    kind: Mapped[str] = mapped_column(String(20))
    sale_id: Mapped[UUID | None] = mapped_column(index=True, doc="Référence vente (module VTE)")
    supplier_id: Mapped[UUID | None] = mapped_column(ForeignKey("supplier.id", ondelete="SET NULL"), index=True)
    reason: Mapped[str] = mapped_column(Text)
    condition: Mapped[str | None] = mapped_column(String(16))
    status: Mapped[str] = mapped_column(String(16), default="brouillon")
    lines: Mapped[list["StockReturnLine"]] = relationship(lazy="selectin", cascade="all, delete-orphan")


class StockReturnLine(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "stock_return_line"

    return_id: Mapped[UUID] = mapped_column(ForeignKey("stock_return.id", ondelete="CASCADE"), index=True)
    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="RESTRICT"), index=True)
    lot_id: Mapped[UUID | None] = mapped_column(ForeignKey("stock_lot.id", ondelete="SET NULL"))
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 4))
    destination_location_id: Mapped[UUID | None] = mapped_column(ForeignKey("location.id", ondelete="SET NULL"))


class Transfer(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "transfer"
    __table_args__ = (
        CheckConstraint(f"kind IN {TRANSFER_KINDS}", name="kind"),
        CheckConstraint(f"status IN {TRANSFER_STATUSES}", name="status"),
    )

    number: Mapped[str] = mapped_column(String(60), unique=True)
    kind: Mapped[str] = mapped_column(String(20))
    from_warehouse_id: Mapped[UUID] = mapped_column(ForeignKey("warehouse.id", ondelete="RESTRICT"), index=True)
    to_warehouse_id: Mapped[UUID | None] = mapped_column(ForeignKey("warehouse.id", ondelete="RESTRICT"), index=True)
    to_country: Mapped[str | None] = mapped_column(String(2))
    to_agency_code: Mapped[str | None] = mapped_column(String(30))
    status: Mapped[str] = mapped_column(String(16), default="demande", index=True)
    validated_agency_by: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"))
    validated_direction_by: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"))
    shipped_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    received_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    value_fcfa: Mapped[int | None] = mapped_column(BigInteger)
    rate: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    lines: Mapped[list["TransferLine"]] = relationship(lazy="selectin", cascade="all, delete-orphan")


class TransferLine(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "transfer_line"

    transfer_id: Mapped[UUID] = mapped_column(ForeignKey("transfer.id", ondelete="CASCADE"), index=True)
    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="RESTRICT"), index=True)
    lot_id: Mapped[UUID | None] = mapped_column(ForeignKey("stock_lot.id", ondelete="SET NULL"))
    serial_id: Mapped[UUID | None] = mapped_column(ForeignKey("stock_serial.id", ondelete="SET NULL"))
    qty_sent: Mapped[Decimal] = mapped_column(Numeric(18, 4))
    qty_received: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    variance_reason: Mapped[str | None] = mapped_column(Text)


class Inventory(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "inventory"
    __table_args__ = (
        CheckConstraint(f"kind IN {INVENTORY_KINDS}", name="kind"),
        CheckConstraint(f"status IN {INVENTORY_STATUSES}", name="status"),
    )

    warehouse_id: Mapped[UUID] = mapped_column(ForeignKey("warehouse.id", ondelete="RESTRICT"), index=True)
    kind: Mapped[str] = mapped_column(String(16))
    status: Mapped[str] = mapped_column(String(16), default="ouvert")
    counter_id: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"))
    validator_id: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"))
    lines: Mapped[list["InventoryLine"]] = relationship(lazy="selectin", cascade="all, delete-orphan")


class InventoryLine(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "inventory_line"

    inventory_id: Mapped[UUID] = mapped_column(ForeignKey("inventory.id", ondelete="CASCADE"), index=True)
    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="RESTRICT"), index=True)
    lot_id: Mapped[UUID | None] = mapped_column(ForeignKey("stock_lot.id", ondelete="SET NULL"))
    location_id: Mapped[UUID | None] = mapped_column(ForeignKey("location.id", ondelete="SET NULL"))
    qty_theoretical: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    qty_counted: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    variance: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    reason: Mapped[str | None] = mapped_column(Text)


class StockAdjustment(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "stock_adjustment"
    __table_args__ = (
        CheckConstraint(f"kind IN {ADJUSTMENT_KINDS}", name="kind"),
        CheckConstraint(f"status IN {ADJUSTMENT_STATUSES}", name="status"),
    )

    number: Mapped[str] = mapped_column(String(60), unique=True)
    warehouse_id: Mapped[UUID] = mapped_column(ForeignKey("warehouse.id", ondelete="RESTRICT"), index=True)
    inventory_id: Mapped[UUID | None] = mapped_column(ForeignKey("inventory.id", ondelete="SET NULL"), index=True)
    kind: Mapped[str] = mapped_column(String(16))
    reason: Mapped[str] = mapped_column(Text)
    attachment: Mapped[str | None] = mapped_column(String(300))
    amount: Mapped[int | None] = mapped_column(BigInteger)
    threshold_exceeded: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(16), default="propose")
    proposed_by: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="RESTRICT"), index=True)
    validated_by: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"), index=True)
    lines: Mapped[list["StockAdjustmentLine"]] = relationship(lazy="selectin", cascade="all, delete-orphan")


class StockAdjustmentLine(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "stock_adjustment_line"

    adjustment_id: Mapped[UUID] = mapped_column(ForeignKey("stock_adjustment.id", ondelete="CASCADE"), index=True)
    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="RESTRICT"), index=True)
    lot_id: Mapped[UUID | None] = mapped_column(ForeignKey("stock_lot.id", ondelete="SET NULL"))
    location_id: Mapped[UUID | None] = mapped_column(ForeignKey("location.id", ondelete="SET NULL"))
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 4))


class Consignment(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "consignment"
    __table_args__ = (
        CheckConstraint(f"kind IN {CONSIGNMENT_KINDS}", name="kind"),
        CheckConstraint(f"status IN {CONSIGNMENT_STATUSES}", name="status"),
    )

    kind: Mapped[str] = mapped_column(String(16))
    partner_name: Mapped[str] = mapped_column(String(160))
    warehouse_id: Mapped[UUID | None] = mapped_column(ForeignKey("warehouse.id", ondelete="SET NULL"), index=True)
    status: Mapped[str] = mapped_column(String(16), default="ouvert")
    last_reconciled_on: Mapped[date | None] = mapped_column(Date)
    lines: Mapped[list["ConsignmentLine"]] = relationship(lazy="selectin", cascade="all, delete-orphan")


class ConsignmentLine(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "consignment_line"

    consignment_id: Mapped[UUID] = mapped_column(ForeignKey("consignment.id", ondelete="CASCADE"), index=True)
    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="RESTRICT"), index=True)
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 4))


class ReorderRule(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "reorder_rule"
    __table_args__ = (UniqueConstraint("article_id", "warehouse_id", name="uq_reorder_rule_article_wh"),)

    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="CASCADE"), index=True)
    warehouse_id: Mapped[UUID] = mapped_column(ForeignKey("warehouse.id", ondelete="CASCADE"), index=True)
    minimum: Mapped[Decimal] = mapped_column(Numeric(18, 4))
    maximum: Mapped[Decimal] = mapped_column(Numeric(18, 4))
    lead_days: Mapped[int | None] = mapped_column(Integer)
    supplier_id: Mapped[UUID | None] = mapped_column(ForeignKey("supplier.id", ondelete="SET NULL"), index=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class PurchaseRequest(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "purchase_request"
    __table_args__ = (CheckConstraint(f"status IN {PR_STATUSES}", name="status"),)

    number: Mapped[str] = mapped_column(String(60), unique=True)
    requester_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="RESTRICT"), index=True)
    warehouse_id: Mapped[UUID | None] = mapped_column(ForeignKey("warehouse.id", ondelete="SET NULL"), index=True)
    status: Mapped[str] = mapped_column(String(16), default="brouillon")
    approved_by: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"))
    reject_reason: Mapped[str | None] = mapped_column(Text)
    lines: Mapped[list["PurchaseRequestLine"]] = relationship(lazy="selectin", cascade="all, delete-orphan")


class PurchaseRequestLine(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "purchase_request_line"

    request_id: Mapped[UUID] = mapped_column(ForeignKey("purchase_request.id", ondelete="CASCADE"), index=True)
    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="RESTRICT"), index=True)
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 4))


class PurchaseOrder(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "purchase_order"
    __table_args__ = (CheckConstraint(f"status IN {PO_STATUSES}", name="status"),)

    number: Mapped[str] = mapped_column(String(60), unique=True)
    supplier_id: Mapped[UUID] = mapped_column(ForeignKey("supplier.id", ondelete="RESTRICT"), index=True)
    request_id: Mapped[UUID | None] = mapped_column(ForeignKey("purchase_request.id", ondelete="SET NULL"), index=True)
    warehouse_id: Mapped[UUID | None] = mapped_column(ForeignKey("warehouse.id", ondelete="SET NULL"), index=True)
    status: Mapped[str] = mapped_column(String(16), default="brouillon")
    currency: Mapped[str] = mapped_column(String(3), default="XOF")
    total_ht: Mapped[int | None] = mapped_column(BigInteger)
    expected_date: Mapped[date | None] = mapped_column(Date)
    lines: Mapped[list["PurchaseOrderLine"]] = relationship(lazy="selectin", cascade="all, delete-orphan")


class PurchaseOrderLine(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "purchase_order_line"

    order_id: Mapped[UUID] = mapped_column(ForeignKey("purchase_order.id", ondelete="CASCADE"), index=True)
    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="RESTRICT"), index=True)
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 4))
    unit_price: Mapped[int] = mapped_column(BigInteger)
    qty_received: Mapped[Decimal] = mapped_column(Numeric(18, 4), default=Decimal("0"))


class GoodsReceipt(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "goods_receipt"
    __table_args__ = (CheckConstraint(f"status IN {RECEIPT_STATUSES}", name="status"),)

    number: Mapped[str] = mapped_column(String(60), unique=True)
    order_id: Mapped[UUID | None] = mapped_column(ForeignKey("purchase_order.id", ondelete="SET NULL"), index=True)
    warehouse_id: Mapped[UUID] = mapped_column(ForeignKey("warehouse.id", ondelete="RESTRICT"), index=True)
    receiver_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="RESTRICT"), index=True)
    delivery_note: Mapped[str | None] = mapped_column(String(80))
    status: Mapped[str] = mapped_column(String(16), default="brouillon")
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    lines: Mapped[list["GoodsReceiptLine"]] = relationship(lazy="selectin", cascade="all, delete-orphan")


class GoodsReceiptLine(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "goods_receipt_line"
    __table_args__ = (CheckConstraint(f"qc_decision IN {QC_DECISIONS}", name="qc_decision"),)

    receipt_id: Mapped[UUID] = mapped_column(ForeignKey("goods_receipt.id", ondelete="CASCADE"), index=True)
    order_line_id: Mapped[UUID | None] = mapped_column(ForeignKey("purchase_order_line.id", ondelete="SET NULL"))
    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="RESTRICT"), index=True)
    lot_id: Mapped[UUID | None] = mapped_column(ForeignKey("stock_lot.id", ondelete="SET NULL"))
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 4))
    qc_decision: Mapped[str] = mapped_column(String(16), default="a_controler")
    qc_reason: Mapped[str | None] = mapped_column(Text)
    qc_photo: Mapped[str | None] = mapped_column(String(300))
    location_id: Mapped[UUID | None] = mapped_column(ForeignKey("location.id", ondelete="SET NULL"))


class ValuationLayer(UUIDPk, CountryBase):
    """Couches de valorisation (ajout seul — UPDATE/DELETE interdits par trigger PostgreSQL)."""
    __tablename__ = "valuation_layer"
    __table_args__ = (CheckConstraint(f"method IN {VALUATION_METHODS}", name="method"),)

    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="RESTRICT"), index=True)
    lot_id: Mapped[UUID | None] = mapped_column(ForeignKey("stock_lot.id", ondelete="SET NULL"), index=True)
    move_id: Mapped[UUID] = mapped_column(ForeignKey("stock_move.id", ondelete="RESTRICT"), index=True)
    quantity: Mapped[Decimal] = mapped_column(Numeric(18, 4))
    unit_cost: Mapped[int] = mapped_column(BigInteger)
    remaining_qty: Mapped[Decimal | None] = mapped_column(Numeric(18, 4))
    method: Mapped[str] = mapped_column(String(16))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class LandedCost(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "landed_cost"
    __table_args__ = (
        CheckConstraint(f"kind IN {LANDED_COST_KINDS}", name="kind"),
        CheckConstraint(f"allocation_method IN {LANDED_ALLOCATIONS}", name="allocation_method"),
    )

    receipt_id: Mapped[UUID] = mapped_column(ForeignKey("goods_receipt.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(16))
    amount: Mapped[int] = mapped_column(BigInteger)
    allocation_method: Mapped[str] = mapped_column(String(16), default="valeur")
    lines: Mapped[list["LandedCostLine"]] = relationship(lazy="selectin", cascade="all, delete-orphan")


class LandedCostLine(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "landed_cost_line"

    landed_cost_id: Mapped[UUID] = mapped_column(ForeignKey("landed_cost.id", ondelete="CASCADE"), index=True)
    receipt_line_id: Mapped[UUID] = mapped_column(ForeignKey("goods_receipt_line.id", ondelete="CASCADE"), index=True)
    allocated_amount: Mapped[int] = mapped_column(BigInteger)
