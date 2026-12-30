"""Routes du module Stock (STK) : /api/v1/stock/*."""
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import select

from app.core import audit
from app.core.deps import Ctx, require
from app.core.modules import module_enabled
from app.core.pagination import Page, PageParams, page_of, page_params, paginate
from app.core.schemas import Reason
from app.modules.stock import procurement_service as psvc
from app.modules.stock import service as svc
from app.modules.stock.models import (GoodsReceipt, HandOver, Inventory, Location, PurchaseOrder, PurchaseRequest,
                                      ReorderRule, StockAdjustment, StockInHand, StockLot, StockMove, StockQuant,
                                      StockSerial, Supplier, Transfer, Warehouse)
from app.modules.stock.schemas import (AdjustmentDecision, AdjustmentIn, AdjustmentOut, GoodsReceiptIn,
                                       GoodsReceiptOut, HandOverConfirmIn, HandOverIn, HandOverOut, InventoryCountSubmit,
                                       InventoryIn, InventoryOut, LandedCostIn, LocationIn, LocationOut, LotIn, LotOut,
                                       LotStatusPatch, PrepareOutIn, PurchaseOrderIn, PurchaseOrderOut,
                                       PurchaseRequestIn, QcDecisionIn, QuantOut, ReleaseIn, ReorderRuleIn, ReserveIn,
                                       SerialIn, SerialOut, StockInHandOut, StockMoveOut, SupplierIn, SupplierOut,
                                       ThreeWayMatchIn, TransferIn, TransferOut, TransferReceiveIn, WarehouseIn,
                                       WarehouseOut)

router = APIRouter(prefix="/stock", tags=["Stock (STK)"], dependencies=[Depends(module_enabled("stock"))])


def can(screen: str, action: str):
    return Depends(require(screen, action))


# ── Entrepôts & Emplacements ───────────────────────────────────────────────────────────

@router.get("/warehouses", response_model=list[WarehouseOut])
async def list_warehouses(ctx: Ctx = can("stock.warehouses", "view")) -> list:
    stmt = select(Warehouse).where(ctx.principal.agency_filter(Warehouse.agency_id)).order_by(Warehouse.name)
    return list((await ctx.session.execute(stmt)).scalars())


@router.post("/warehouses", response_model=WarehouseOut, status_code=201)
async def create_warehouse(body: WarehouseIn, ctx: Ctx = can("stock.warehouses", "create")) -> Warehouse:
    obj = Warehouse(**body.model_dump())
    await svc.save(ctx.session, obj, "Un entrepôt avec ce code existe déjà.")
    await audit.record(ctx.session, ctx.principal.actor, "stock.warehouse.create", "warehouse", obj.id,
                       after={"code": obj.code})
    await ctx.session.commit()
    return obj


@router.get("/warehouses/{warehouse_id}/locations", response_model=list[LocationOut])
async def list_locations(warehouse_id: UUID, ctx: Ctx = can("stock.warehouses", "view")) -> list:
    await svc.get_or_404(ctx.session, Warehouse, warehouse_id, "Entrepôt")
    return list((await ctx.session.execute(select(Location).where(Location.warehouse_id == warehouse_id).order_by(Location.code))).scalars())


@router.post("/warehouses/{warehouse_id}/locations", response_model=LocationOut, status_code=201)
async def create_location(warehouse_id: UUID, body: LocationIn, ctx: Ctx = can("stock.warehouses", "create")) -> Location:
    await svc.get_or_404(ctx.session, Warehouse, warehouse_id, "Entrepôt")
    obj = Location(warehouse_id=warehouse_id, **body.model_dump())
    await svc.save(ctx.session, obj, "Cet emplacement (ou code QR) existe déjà.")
    await ctx.session.commit()
    return obj


# ── Lots, Séries, Niveaux (3 quantités) & Mouvements ──────────────────────────────────

@router.get("/lots", response_model=list[LotOut])
async def list_lots(article_id: UUID | None = None, status: str | None = None,
                    ctx: Ctx = can("stock.levels", "view")) -> list:
    stmt = select(StockLot).order_by(StockLot.expiry_date.asc().nullslast())
    if article_id:
        stmt = stmt.where(StockLot.article_id == article_id)
    if status:
        stmt = stmt.where(StockLot.status == status)
    return list((await ctx.session.execute(stmt)).scalars())


@router.post("/lots", response_model=LotOut, status_code=201)
async def create_lot(body: LotIn, ctx: Ctx = can("stock.levels", "create")) -> StockLot:
    obj = StockLot(**body.model_dump())
    await svc.save(ctx.session, obj, "Ce numéro de lot existe déjà pour cet article.")
    await ctx.session.commit()
    return obj


@router.patch("/lots/{lot_id}/status", response_model=LotOut)
async def set_lot_status(lot_id: UUID, body: LotStatusPatch, ctx: Ctx = can("stock.levels", "validate")) -> StockLot:
    lot = await svc.get_or_404(ctx.session, StockLot, lot_id, "Lot")
    before = lot.status
    lot.status = body.status
    await audit.record(ctx.session, ctx.principal.actor, "stock.lot.status", "stock_lot", lot.id,
                       before={"status": before}, after={"status": body.status}, reason=body.reason, require_reason=True)
    await ctx.session.commit()
    return lot


@router.get("/lots/expiring", response_model=list[LotOut])
async def get_expiring_lots(days: int = 30, ctx: Ctx = can("stock.levels", "view")) -> list:
    return await svc.expiring_lots(ctx.session, days)


@router.get("/lots/{lot_id}/trace")
async def trace_lot(lot_id: UUID, ctx: Ctx = can("stock.levels", "view")) -> dict:
    data = await svc.trace_lot(ctx.session, lot_id)
    return {
        "lot": LotOut.model_validate(data["lot"]),
        "moves": [StockMoveOut.model_validate(m) for m in data["moves"]],
        "quants": [QuantOut(
            id=q.id, article_id=q.article_id, lot_id=q.lot_id, location_id=q.location_id,
            qty_physical=q.qty_physical, qty_reserved=q.qty_reserved, qty_available=q.qty_physical - q.qty_reserved,
        ) for q in data["quants"]],
        "stockInHand": [StockInHandOut.model_validate(h) for h in data["stockInHand"]],
    }


@router.get("/serials", response_model=list[SerialOut])
async def list_serials(article_id: UUID | None = None, ctx: Ctx = can("stock.levels", "view")) -> list:
    stmt = select(StockSerial)
    if article_id:
        stmt = stmt.where(StockSerial.article_id == article_id)
    return list((await ctx.session.execute(stmt)).scalars())


@router.post("/serials", response_model=SerialOut, status_code=201)
async def create_serial(body: SerialIn, ctx: Ctx = can("stock.levels", "create")) -> StockSerial:
    obj = StockSerial(**body.model_dump())
    await svc.save(ctx.session, obj, "Ce numéro de série existe déjà pour cet article.")
    await ctx.session.commit()
    return obj


@router.get("/quants", response_model=list[QuantOut])
async def list_quants(article_id: UUID | None = None, warehouse_id: UUID | None = None,
                      ctx: Ctx = can("stock.levels", "view")) -> list[QuantOut]:
    stmt = select(StockQuant).join(Location, StockQuant.location_id == Location.id)
    if article_id:
        stmt = stmt.where(StockQuant.article_id == article_id)
    if warehouse_id:
        stmt = stmt.where(Location.warehouse_id == warehouse_id)
    rows = list((await ctx.session.execute(stmt)).scalars())
    return [QuantOut(
        id=q.id, article_id=q.article_id, lot_id=q.lot_id, location_id=q.location_id,
        qty_physical=q.qty_physical, qty_reserved=q.qty_reserved, qty_available=q.qty_physical - q.qty_reserved,
    ) for q in rows]


@router.get("/availability/{article_id}")
async def check_availability(article_id: UUID, warehouse_id: UUID | None = None,
                             ctx: Ctx = can("stock.levels", "view")) -> dict:
    return await svc.check_availability(ctx.session, article_id, warehouse_id)


@router.get("/moves", response_model=Page[StockMoveOut])
async def list_moves(params: Annotated[PageParams, Depends(page_params)], article_id: UUID | None = None,
                     kind: str | None = None, ctx: Ctx = can("stock.movements", "view")) -> dict:
    stmt = select(StockMove).order_by(StockMove.occurred_at.desc())
    if article_id:
        stmt = stmt.where(StockMove.article_id == article_id)
    if kind:
        stmt = stmt.where(StockMove.kind == kind)
    rows, total = await paginate(ctx.session, stmt, params)
    return page_of([StockMoveOut.model_validate(m) for m in rows], total, params)


@router.post("/reserve", response_model=list[QuantOut])
async def reserve_stock(body: ReserveIn, ctx: Ctx = can("stock.movements", "create")) -> list[QuantOut]:
    quants = await svc.reserve_for_sale(
        ctx.session, country=ctx.principal.country, actor=ctx.principal.actor, article_id=body.article_id,
        warehouse_id=body.warehouse_id, quantity=body.quantity, sale_id=body.sale_id,
        lot_id=body.lot_id, serial_id=body.serial_id,
    )
    await ctx.session.commit()
    return [QuantOut(
        id=q.id, article_id=q.article_id, lot_id=q.lot_id, location_id=q.location_id,
        qty_physical=q.qty_physical, qty_reserved=q.qty_reserved, qty_available=q.qty_physical - q.qty_reserved,
    ) for q in quants]


@router.post("/release", status_code=204)
async def release_stock(body: ReleaseIn, ctx: Ctx = can("stock.movements", "update")) -> None:
    await svc.release_for_sale(
        ctx.session, actor=ctx.principal.actor, article_id=body.article_id, warehouse_id=body.warehouse_id,
        quantity=body.quantity, sale_id=body.sale_id, lot_id=body.lot_id, serial_id=body.serial_id, reason=body.reason,
    )
    await ctx.session.commit()


@router.post("/prepare-exit", response_model=list[StockMoveOut])
async def prepare_exit(body: PrepareOutIn, ctx: Ctx = can("stock.movements", "create")) -> list:
    moves = await svc.prepare_and_exit(
        ctx.session, country=ctx.principal.country, actor=ctx.principal.actor, article_id=body.article_id,
        warehouse_id=body.warehouse_id, quantity=body.quantity, lot_id=body.lot_id, serial_id=body.serial_id,
        piece_type=body.piece_type, piece_id=body.piece_id,
    )
    await ctx.session.commit()
    return moves


# ── Stock en main du commercial (HandOver) ─────────────────────────────────────────────

@router.get("/in-hand", response_model=list[StockInHandOut])
async def list_in_hand(commercial_id: UUID | None = None, ctx: Ctx = can("stock.handovers", "view")) -> list:
    stmt = select(StockInHand).where(StockInHand.quantity > 0)
    if commercial_id:
        stmt = stmt.where(StockInHand.commercial_id == commercial_id)
    return list((await ctx.session.execute(stmt)).scalars())


@router.post("/handovers", response_model=HandOverOut, status_code=201)
async def create_handover(body: HandOverIn, ctx: Ctx = can("stock.handovers", "create")) -> HandOver:
    ho = await svc.create_handover(ctx.session, actor=ctx.principal.actor, commercial_id=body.commercial_id,
                                   warehouse_id=body.warehouse_id, lines=[l.model_dump() for l in body.lines])
    await ctx.session.commit()
    return (await ctx.session.execute(select(HandOver).where(HandOver.id == ho.id))).scalar_one()


@router.post("/handovers/{handover_id}/confirm", response_model=HandOverOut)
async def confirm_handover(handover_id: UUID, body: HandOverConfirmIn,
                           ctx: Ctx = can("stock.handovers", "update")) -> HandOver:
    ho = await svc.confirm_handover(ctx.session, country=ctx.principal.country, actor=ctx.principal.actor,
                                    handover_id=handover_id, signature=body.signature)
    await ctx.session.commit()
    return (await ctx.session.execute(select(HandOver).where(HandOver.id == ho.id))).scalar_one()


# ── Transferts inter-agences et inter-pays ─────────────────────────────────────────────

@router.get("/transfers", response_model=list[TransferOut])
async def list_transfers(ctx: Ctx = can("stock.transfers", "view")) -> list:
    return list((await ctx.session.execute(select(Transfer).order_by(Transfer.created_at.desc()))).scalars())


@router.post("/transfers", response_model=TransferOut, status_code=201)
async def create_transfer(body: TransferIn, ctx: Ctx = can("stock.transfers", "create")) -> Transfer:
    tr = await svc.create_transfer(ctx.session, actor=ctx.principal.actor, data=body.model_dump())
    await ctx.session.commit()
    return (await ctx.session.execute(select(Transfer).where(Transfer.id == tr.id))).scalar_one()


@router.post("/transfers/{transfer_id}/validate", response_model=TransferOut)
async def validate_transfer(transfer_id: UUID, ctx: Ctx = can("stock.transfers", "validate")) -> Transfer:
    as_direction = "direction" in ctx.principal.roles or "admin_central" in ctx.principal.roles
    tr = await svc.validate_and_ship_transfer(ctx.session, country=ctx.principal.country, actor=ctx.principal.actor,
                                              transfer_id=transfer_id, as_direction=as_direction)
    await ctx.session.commit()
    return (await ctx.session.execute(select(Transfer).where(Transfer.id == tr.id))).scalar_one()


@router.post("/transfers/{transfer_id}/receive", response_model=TransferOut)
async def receive_transfer(transfer_id: UUID, body: TransferReceiveIn,
                           ctx: Ctx = can("stock.transfers", "update")) -> Transfer:
    tr = await svc.receive_transfer(ctx.session, country=ctx.principal.country, actor=ctx.principal.actor,
                                    transfer_id=transfer_id, lines_in=[l.model_dump() for l in body.lines])
    await ctx.session.commit()
    return (await ctx.session.execute(select(Transfer).where(Transfer.id == tr.id))).scalar_one()


# ── Inventaires à l'aveugle & Ajustements ──────────────────────────────────────────────

@router.get("/inventories", response_model=list[InventoryOut])
async def list_inventories(ctx: Ctx = can("stock.inventories", "view")) -> list:
    return list((await ctx.session.execute(select(Inventory).order_by(Inventory.created_at.desc()))).scalars())


@router.post("/inventories", response_model=InventoryOut, status_code=201)
async def open_inventory(body: InventoryIn, ctx: Ctx = can("stock.inventories", "create")) -> Inventory:
    inv = await svc.open_inventory(ctx.session, actor=ctx.principal.actor, warehouse_id=body.warehouse_id, kind=body.kind)
    await ctx.session.commit()
    return (await ctx.session.execute(select(Inventory).where(Inventory.id == inv.id))).scalar_one()


@router.post("/inventories/{inventory_id}/count", response_model=InventoryOut)
async def submit_count(inventory_id: UUID, body: InventoryCountSubmit,
                       ctx: Ctx = can("stock.inventories", "update")) -> Inventory:
    inv = await svc.submit_blind_count(ctx.session, actor=ctx.principal.actor, inventory_id=inventory_id,
                                       lines_in=[l.model_dump() for l in body.lines])
    await ctx.session.commit()
    return (await ctx.session.execute(select(Inventory).where(Inventory.id == inv.id))).scalar_one()


@router.post("/inventories/{inventory_id}/validate", response_model=InventoryOut)
async def validate_inventory(inventory_id: UUID, body: Reason,
                             ctx: Ctx = can("stock.inventories", "validate")) -> Inventory:
    inv = await svc.validate_inventory(ctx.session, country=ctx.principal.country, actor=ctx.principal.actor,
                                       inventory_id=inventory_id, reason=body.reason)
    await ctx.session.commit()
    return (await ctx.session.execute(select(Inventory).where(Inventory.id == inv.id))).scalar_one()


@router.get("/adjustments", response_model=list[AdjustmentOut])
async def list_adjustments(ctx: Ctx = can("stock.adjustments", "view")) -> list:
    return list((await ctx.session.execute(select(StockAdjustment).order_by(StockAdjustment.created_at.desc()))).scalars())


@router.post("/adjustments", response_model=AdjustmentOut, status_code=201)
async def propose_adjustment(body: AdjustmentIn, ctx: Ctx = can("stock.adjustments", "create")) -> StockAdjustment:
    adj = await svc.propose_adjustment(ctx.session, country=ctx.principal.country, actor=ctx.principal.actor,
                                       data=body.model_dump())
    await ctx.session.commit()
    return (await ctx.session.execute(select(StockAdjustment).where(StockAdjustment.id == adj.id))).scalar_one()


@router.post("/adjustments/{adjustment_id}/decide", response_model=AdjustmentOut)
async def decide_adjustment(adjustment_id: UUID, body: AdjustmentDecision,
                            ctx: Ctx = can("stock.adjustments", "validate")) -> StockAdjustment:
    adj = await svc.decide_adjustment(ctx.session, country=ctx.principal.country, actor=ctx.principal.actor,
                                      adjustment_id=adjustment_id, approve=body.approve, reason=body.reason)
    await ctx.session.commit()
    return (await ctx.session.execute(select(StockAdjustment).where(StockAdjustment.id == adj.id))).scalar_one()


# ── Fournisseurs, Réapprovisionnement, Achats, Réception QC & Valorisation ─────────────

@router.get("/suppliers", response_model=list[SupplierOut])
async def list_suppliers(ctx: Ctx = can("stock.purchases", "view")) -> list:
    return list((await ctx.session.execute(select(Supplier).order_by(Supplier.name))).scalars())


@router.post("/suppliers", response_model=SupplierOut, status_code=201)
async def create_supplier(body: SupplierIn, ctx: Ctx = can("stock.purchases", "create")) -> Supplier:
    obj = Supplier(**body.model_dump())
    await svc.save(ctx.session, obj, "Un fournisseur avec ce code existe déjà.")
    await ctx.session.commit()
    return obj


@router.post("/reorder-rules", status_code=201)
async def create_reorder_rule(body: ReorderRuleIn, ctx: Ctx = can("stock.purchases", "create")) -> dict:
    obj = ReorderRule(**body.model_dump())
    await svc.save(ctx.session, obj, "Une règle de réapprovisionnement existe déjà pour cet article et cet entrepôt.")
    await ctx.session.commit()
    return {"id": obj.id}


@router.get("/reorder-proposals")
async def get_reorder_proposals(warehouse_id: UUID | None = None, ctx: Ctx = can("stock.purchases", "view")) -> list:
    return await psvc.reorder_proposals(ctx.session, warehouse_id)


@router.post("/purchase-requests", status_code=201)
async def create_pr(body: PurchaseRequestIn, ctx: Ctx = can("stock.purchases", "create")) -> dict:
    pr = await psvc.create_purchase_request(ctx.session, actor=ctx.principal.actor, warehouse_id=body.warehouse_id,
                                            lines=[l.model_dump() for l in body.lines])
    await ctx.session.commit()
    return {"id": pr.id, "number": pr.number, "status": pr.status}


@router.post("/purchase-requests/{request_id}/decide")
async def decide_pr(request_id: UUID, body: AdjustmentDecision, ctx: Ctx = can("stock.purchases", "validate")) -> dict:
    pr = await psvc.decide_purchase_request(ctx.session, actor=ctx.principal.actor, request_id=request_id,
                                            approve=body.approve, reason=body.reason)
    await ctx.session.commit()
    return {"id": pr.id, "status": pr.status}


@router.get("/purchase-orders", response_model=list[PurchaseOrderOut])
async def list_pos(ctx: Ctx = can("stock.purchases", "view")) -> list:
    return list((await ctx.session.execute(select(PurchaseOrder).order_by(PurchaseOrder.created_at.desc()))).scalars())


@router.post("/purchase-orders", response_model=PurchaseOrderOut, status_code=201)
async def create_po(body: PurchaseOrderIn, ctx: Ctx = can("stock.purchases", "create")) -> PurchaseOrder:
    po = await psvc.create_purchase_order(ctx.session, actor=ctx.principal.actor, data=body.model_dump())
    await ctx.session.commit()
    return (await ctx.session.execute(select(PurchaseOrder).where(PurchaseOrder.id == po.id))).scalar_one()


@router.post("/receipts", response_model=GoodsReceiptOut, status_code=201)
async def create_receipt(body: GoodsReceiptIn, ctx: Ctx = can("stock.purchases", "create")) -> GoodsReceipt:
    gr = await psvc.create_goods_receipt(ctx.session, actor=ctx.principal.actor, data=body.model_dump())
    await ctx.session.commit()
    return (await ctx.session.execute(select(GoodsReceipt).where(GoodsReceipt.id == gr.id))).scalar_one()


@router.get("/receipts/{receipt_id}", response_model=GoodsReceiptOut)
async def get_receipt(receipt_id: UUID, ctx: Ctx = can("stock.purchases", "view")) -> GoodsReceipt:
    return await svc.get_or_404(ctx.session, GoodsReceipt, receipt_id, "Réception")


@router.post("/receipts/{receipt_id}/qc", response_model=GoodsReceiptOut)
async def qc_receipt_line(receipt_id: UUID, body: QcDecisionIn,
                          ctx: Ctx = can("stock.purchases", "validate")) -> GoodsReceipt:
    gr = await psvc.apply_qc_decision(ctx.session, country=ctx.principal.country, actor=ctx.principal.actor,
                                      receipt_id=receipt_id, body=body.model_dump())
    await ctx.session.commit()
    return (await ctx.session.execute(select(GoodsReceipt).where(GoodsReceipt.id == gr.id))).scalar_one()


@router.post("/three-way-match")
async def three_way_match(body: ThreeWayMatchIn, ctx: Ctx = can("stock.purchases", "validate")) -> dict:
    res = await psvc.three_way_match(ctx.session, order_id=body.order_id, receipt_id=body.receipt_id,
                                     invoice_amount=body.invoice_amount, invoice_qty_total=body.invoice_qty_total)
    await ctx.session.commit()
    return res


@router.post("/landed-costs", status_code=201)
async def add_landed_cost(body: LandedCostIn, ctx: Ctx = can("stock.valuation", "create")) -> dict:
    lc = await psvc.allocate_landed_cost(ctx.session, actor=ctx.principal.actor, data=body.model_dump())
    await ctx.session.commit()
    return {"id": lc.id, "amount": lc.amount, "linesCount": len(lc.lines)}


@router.get("/valuation")
async def get_valuation(ctx: Ctx = can("stock.valuation", "view")) -> list:
    return await psvc.valuation_report(ctx.session)
