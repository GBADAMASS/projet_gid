"""Schémas Pydantic (JSON camelCase) du module Stock (STK)."""
from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import Field

from app.core.money import Amount, CurrencyCode
from app.core.schemas import Schema

WarehouseKind = Literal["magasin", "site", "parc", "vehicule_commercial"]
LocationKind = Literal["entrepot", "zone", "allee", "rack", "niveau", "case", "reception", "quarantaine",
                       "expedition", "rebut", "perte"]
LotStatus = Literal["libre", "quarantaine", "bloque"]
InventoryKind = Literal["tournant", "complet"]
AdjustmentKind = Literal["casse", "perte", "vol", "rebut", "ecart", "autre"]
TransferKind = Literal["inter_agence", "inter_pays"]
QcDecision = Literal["accepte", "refuse", "a_controler"]
LandedKind = Literal["transport", "douane", "assurance", "autre"]
LandedAlloc = Literal["valeur", "quantite", "poids"]


class WarehouseIn(Schema):
    agency_id: UUID
    code: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=120)
    kind: WarehouseKind = "magasin"
    manager_id: UUID | None = None
    capacity: Decimal | None = Field(default=None, gt=0)
    address: str | None = Field(default=None, max_length=200)


class WarehouseOut(Schema):
    id: UUID
    agency_id: UUID
    code: str
    name: str
    kind: str
    manager_id: UUID | None
    capacity: Decimal | None
    address: str | None
    created_at: datetime


class LocationIn(Schema):
    parent_id: UUID | None = None
    code: str = Field(min_length=1, max_length=60)
    kind: LocationKind
    capacity: Decimal | None = Field(default=None, gt=0)
    qr_code: str | None = Field(default=None, max_length=120)


class LocationOut(Schema):
    id: UUID
    warehouse_id: UUID
    parent_id: UUID | None
    code: str
    kind: str
    capacity: Decimal | None
    qr_code: str | None


class LotIn(Schema):
    article_id: UUID
    number: str = Field(min_length=1, max_length=80)
    expiry_date: date | None = None
    supplier_id: UUID | None = None
    received_on: date | None = None


class LotStatusPatch(Schema):
    status: LotStatus
    reason: str = Field(min_length=1)


class LotOut(Schema):
    id: UUID
    article_id: UUID
    number: str
    expiry_date: date | None
    supplier_id: UUID | None
    received_on: date | None
    status: str


class SerialIn(Schema):
    article_id: UUID
    lot_id: UUID | None = None
    number: str = Field(min_length=1, max_length=80)
    imei: str | None = None
    chassis: str | None = None
    location_id: UUID | None = None


class SerialOut(Schema):
    id: UUID
    article_id: UUID
    lot_id: UUID | None
    number: str
    imei: str | None
    chassis: str | None
    status: str
    location_id: UUID | None


class QuantOut(Schema):
    id: UUID
    article_id: UUID
    lot_id: UUID | None
    location_id: UUID
    qty_physical: Decimal
    qty_reserved: Decimal
    qty_available: Decimal


class StockMoveOut(Schema):
    id: UUID
    kind: str
    article_id: UUID
    lot_id: UUID | None
    serial_id: UUID | None
    from_location_id: UUID | None
    to_location_id: UUID | None
    quantity: Decimal
    unit_cost: int | None
    reason: str | None
    piece_type: str | None
    piece_id: UUID | None
    user_id: UUID
    occurred_at: datetime
    commercial_id: UUID | None


class PrepareOutIn(Schema):
    article_id: UUID
    warehouse_id: UUID
    quantity: Decimal = Field(gt=0)
    lot_id: UUID | None = None
    serial_id: UUID | None = None
    piece_type: str | None = None
    piece_id: UUID | None = None


class ReserveIn(Schema):
    article_id: UUID
    warehouse_id: UUID
    quantity: Decimal = Field(gt=0)
    sale_id: UUID
    commercial_id: UUID
    lot_id: UUID | None = None
    serial_id: UUID | None = None


class ReleaseIn(Schema):
    article_id: UUID
    warehouse_id: UUID
    quantity: Decimal = Field(gt=0)
    sale_id: UUID
    lot_id: UUID | None = None
    serial_id: UUID | None = None
    reason: str = Field(min_length=1)


class HandOverLineIn(Schema):
    article_id: UUID
    lot_id: UUID | None = None
    serial_id: UUID | None = None
    quantity: Decimal = Field(gt=0)


class HandOverIn(Schema):
    commercial_id: UUID
    warehouse_id: UUID
    lines: list[HandOverLineIn] = Field(min_length=1)


class HandOverConfirmIn(Schema):
    signature: str = Field(min_length=1)


class HandOverOut(Schema):
    id: UUID
    commercial_id: UUID
    storekeeper_id: UUID
    warehouse_id: UUID
    status: str
    signature: str | None
    confirmed_at: datetime | None


class StockInHandOut(Schema):
    id: UUID
    commercial_id: UUID
    article_id: UUID
    lot_id: UUID | None
    serial_id: UUID | None
    quantity: Decimal


class TransferLineIn(Schema):
    article_id: UUID
    lot_id: UUID | None = None
    serial_id: UUID | None = None
    qty_sent: Decimal = Field(gt=0)


class TransferIn(Schema):
    kind: TransferKind
    from_warehouse_id: UUID
    to_warehouse_id: UUID | None = None
    to_country: str | None = Field(default=None, min_length=2, max_length=2)
    to_agency_code: str | None = None
    lines: list[TransferLineIn] = Field(min_length=1)


class TransferReceiveLine(Schema):
    line_id: UUID
    qty_received: Decimal = Field(ge=0)
    to_location_id: UUID | None = None
    variance_reason: str | None = None


class TransferReceiveIn(Schema):
    lines: list[TransferReceiveLine] = Field(min_length=1)


class TransferOut(Schema):
    id: UUID
    number: str
    kind: str
    from_warehouse_id: UUID
    to_warehouse_id: UUID | None
    to_country: str | None
    status: str
    shipped_at: datetime | None
    received_at: datetime | None


class InventoryIn(Schema):
    warehouse_id: UUID
    kind: InventoryKind = "tournant"


class InventoryCountLineIn(Schema):
    article_id: UUID
    lot_id: UUID | None = None
    location_id: UUID
    qty_counted: Decimal = Field(ge=0)
    reason: str | None = None


class InventoryCountSubmit(Schema):
    lines: list[InventoryCountLineIn] = Field(min_length=1)


class InventoryOut(Schema):
    id: UUID
    warehouse_id: UUID
    kind: str
    status: str
    counter_id: UUID | None
    validator_id: UUID | None


class AdjustmentLineIn(Schema):
    article_id: UUID
    lot_id: UUID | None = None
    location_id: UUID
    quantity: Decimal = Field(gt=0)


class AdjustmentIn(Schema):
    warehouse_id: UUID
    inventory_id: UUID | None = None
    kind: AdjustmentKind
    reason: str = Field(min_length=1)
    attachment: str | None = None
    amount: Amount | None = None
    lines: list[AdjustmentLineIn] = Field(min_length=1)


class AdjustmentDecision(Schema):
    approve: bool
    reason: str = Field(min_length=1)


class AdjustmentOut(Schema):
    id: UUID
    number: str
    warehouse_id: UUID
    kind: str
    reason: str
    amount: int | None
    threshold_exceeded: bool
    status: str
    proposed_by: UUID
    validated_by: UUID | None


class SupplierIn(Schema):
    code: str = Field(min_length=1, max_length=40)
    name: str = Field(min_length=1, max_length=160)
    phone: str | None = None
    email: str | None = None
    address: str | None = None
    avg_lead_days: int | None = Field(default=None, ge=0)


class SupplierOut(Schema):
    id: UUID
    code: str
    name: str
    phone: str | None
    email: str | None
    avg_lead_days: int | None
    active: bool


class ReorderRuleIn(Schema):
    article_id: UUID
    warehouse_id: UUID
    minimum: Decimal = Field(ge=0)
    maximum: Decimal = Field(gt=0)
    lead_days: int | None = Field(default=None, ge=0)
    supplier_id: UUID | None = None


class PurchaseRequestLineIn(Schema):
    article_id: UUID
    quantity: Decimal = Field(gt=0)


class PurchaseRequestIn(Schema):
    warehouse_id: UUID | None = None
    lines: list[PurchaseRequestLineIn] = Field(min_length=1)


class PurchaseOrderLineIn(Schema):
    article_id: UUID
    quantity: Decimal = Field(gt=0)
    unit_price: Amount


class PurchaseOrderIn(Schema):
    supplier_id: UUID
    request_id: UUID | None = None
    warehouse_id: UUID | None = None
    currency: CurrencyCode = "XOF"
    expected_date: date | None = None
    lines: list[PurchaseOrderLineIn] = Field(min_length=1)


class PurchaseOrderOut(Schema):
    id: UUID
    number: str
    supplier_id: UUID
    warehouse_id: UUID | None
    status: str
    total_ht: int | None
    expected_date: date | None


class GoodsReceiptLineIn(Schema):
    order_line_id: UUID | None = None
    article_id: UUID
    lot_number: str | None = None
    expiry_date: date | None = None
    serial_numbers: list[str] | None = None
    quantity: Decimal = Field(gt=0)
    unit_cost: Amount | None = None
    location_id: UUID | None = None


class GoodsReceiptIn(Schema):
    order_id: UUID | None = None
    warehouse_id: UUID
    delivery_note: str | None = None
    lines: list[GoodsReceiptLineIn] = Field(min_length=1)


class QcDecisionIn(Schema):
    line_id: UUID
    decision: QcDecision
    reason: str | None = None
    photo: str | None = None
    location_id: UUID | None = None


class GoodsReceiptLineOut(Schema):
    id: UUID
    order_line_id: UUID | None
    article_id: UUID
    lot_id: UUID | None
    quantity: Decimal
    qc_decision: str
    qc_reason: str | None
    location_id: UUID | None


class GoodsReceiptOut(Schema):
    id: UUID
    number: str
    order_id: UUID | None
    warehouse_id: UUID
    status: str
    received_at: datetime
    lines: list[GoodsReceiptLineOut] = []


class LandedCostIn(Schema):
    receipt_id: UUID
    kind: LandedKind
    amount: Amount
    allocation_method: LandedAlloc = "valeur"


class ThreeWayMatchIn(Schema):
    order_id: UUID
    receipt_id: UUID
    invoice_amount: Amount
    invoice_qty_total: Decimal = Field(gt=0)
