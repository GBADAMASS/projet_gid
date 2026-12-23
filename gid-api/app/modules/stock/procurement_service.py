"""Achats, réapprovisionnement, contrôle qualité à la réception, frais d'approche et rapprochement 3 pièces (STK)."""
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import audit
from app.core.audit import Actor
from app.core.errors import BusinessRule
from app.modules.catalog.models import Article, ArticleFamily
from app.modules.stock.models import (GoodsReceipt, GoodsReceiptLine, LandedCost, LandedCostLine, Location,
                                      PurchaseOrder, PurchaseOrderLine, PurchaseRequest, PurchaseRequestLine,
                                      ReorderRule, StockLot, StockQuant, StockReturn, StockReturnLine, StockSerial,
                                      Supplier, ValuationLayer, Warehouse)
from app.modules.stock.service import _adjust_quant, _ref, _special_location, get_or_404, record_move


async def reorder_proposals(session: AsyncSession, warehouse_id: UUID | None = None) -> list[dict[str, Any]]:
    """Propose les réapprovisionnements quand disponible < minimum (STK-10 / STK-43)."""
    stmt = select(ReorderRule).where(ReorderRule.active.is_(True))
    if warehouse_id:
        stmt = stmt.where(ReorderRule.warehouse_id == warehouse_id)
    rules = list((await session.execute(stmt)).scalars())
    proposals: list[dict[str, Any]] = []
    for r in rules:
        avail_stmt = (
            select(func.coalesce(func.sum(StockQuant.qty_physical - StockQuant.qty_reserved), 0))
            .join(Location, StockQuant.location_id == Location.id)
            .where(StockQuant.article_id == r.article_id, Location.warehouse_id == r.warehouse_id,
                   Location.kind.notin_(("quarantaine", "rebut", "perte")))
        )
        available = (await session.execute(avail_stmt)).scalar_one()
        if available < r.minimum:
            proposals.append({
                "articleId": r.article_id,
                "warehouseId": r.warehouse_id,
                "supplierId": r.supplier_id,
                "available": available,
                "minimum": r.minimum,
                "maximum": r.maximum,
                "suggestedQty": r.maximum - available,
            })
    return proposals


async def create_purchase_request(session: AsyncSession, *, actor: Actor, warehouse_id: UUID | None,
                                  lines: list[dict[str, Any]]) -> PurchaseRequest:
    if warehouse_id:
        await get_or_404(session, Warehouse, warehouse_id, "Entrepôt")
    pr = PurchaseRequest(
        number=_ref("DA"), requester_id=actor.user_id, warehouse_id=warehouse_id, status="soumise",
        lines=[PurchaseRequestLine(article_id=l["article_id"], quantity=l["quantity"]) for l in lines],
    )
    session.add(pr)
    await session.flush()
    await audit.record(session, actor, "stock.pr.create", "purchase_request", pr.id, after={"number": pr.number})
    return pr


async def decide_purchase_request(session: AsyncSession, *, actor: Actor, request_id: UUID,
                                  approve: bool, reason: str | None) -> PurchaseRequest:
    pr = await get_or_404(session, PurchaseRequest, request_id, "Demande d'achat")
    if pr.status != "soumise":
        raise BusinessRule("Cette demande d'achat n'est plus soumise à validation.")
    if not approve and not (reason and reason.strip()):
        raise BusinessRule("Un motif est obligatoire pour rejeter une demande d'achat.", code="motif_obligatoire")
    pr.approved_by = actor.user_id
    pr.status = "approuvee" if approve else "rejetee"
    pr.reject_reason = None if approve else reason
    await session.flush()
    await audit.record(session, actor, "stock.pr.decide", "purchase_request", pr.id,
                       after={"status": pr.status}, reason=reason, require_reason=not approve)
    return pr


async def create_purchase_order(session: AsyncSession, *, actor: Actor, data: dict[str, Any]) -> PurchaseOrder:
    await get_or_404(session, Supplier, data["supplier_id"], "Fournisseur")
    if data.get("request_id"):
        pr = await get_or_404(session, PurchaseRequest, data["request_id"], "Demande d'achat")
        if pr.status != "approuvee":
            raise BusinessRule("La demande d'achat doit être approuvée avant commande.")
        pr.status = "commandee"
    total_ht = sum(int(Decimal(l["quantity"]) * l["unit_price"]) for l in data["lines"])
    po = PurchaseOrder(
        number=_ref("BC"), supplier_id=data["supplier_id"], request_id=data.get("request_id"),
        warehouse_id=data.get("warehouse_id"), status="envoye", currency=data.get("currency", "XOF"),
        total_ht=total_ht, expected_date=data.get("expected_date"),
        lines=[PurchaseOrderLine(**l) for l in data["lines"]],
    )
    session.add(po)
    await session.flush()
    await audit.record(session, actor, "stock.po.create", "purchase_order", po.id,
                       after={"number": po.number, "totalHt": total_ht})
    return po


async def create_goods_receipt(session: AsyncSession, *, actor: Actor, data: dict[str, Any]) -> GoodsReceipt:
    await get_or_404(session, Warehouse, data["warehouse_id"], "Entrepôt")
    po = await get_or_404(session, PurchaseOrder, data["order_id"], "Bon de commande") if data.get("order_id") else None
    po_line_by_art = {pl.article_id: pl.id for pl in po.lines} if po else {}
    gr_lines: list[GoodsReceiptLine] = []
    for line in data["lines"]:
        await get_or_404(session, Article, line["article_id"], "Article")
        lot_id = None
        if line.get("lot_number"):
            lot = (await session.execute(select(StockLot).where(
                StockLot.article_id == line["article_id"], StockLot.number == line["lot_number"]
            ))).scalar_one_or_none()
            if lot is None:
                lot = StockLot(
                    article_id=line["article_id"], number=line["lot_number"],
                    expiry_date=line.get("expiry_date"),
                    supplier_id=po.supplier_id if po else None,
                    received_on=datetime.now(UTC).date(), status="libre",
                )
                session.add(lot)
                await session.flush()
            lot_id = lot.id
        for sn in line.get("serial_numbers") or []:
            session.add(StockSerial(article_id=line["article_id"], lot_id=lot_id, number=sn,
                                    location_id=line.get("location_id"), status="en_stock"))
        order_line_id = line.get("order_line_id") or po_line_by_art.get(line["article_id"])
        gr_lines.append(GoodsReceiptLine(
            order_line_id=order_line_id, article_id=line["article_id"], lot_id=lot_id,
            quantity=line["quantity"], qc_decision="a_controler", location_id=line.get("location_id"),
        ))
    gr = GoodsReceipt(
        number=_ref("REC"), order_id=data.get("order_id"), warehouse_id=data["warehouse_id"],
        receiver_id=actor.user_id, delivery_note=data.get("delivery_note"), status="controle",
        lines=gr_lines,
    )
    session.add(gr)
    await session.flush()
    await audit.record(session, actor, "stock.receipt.create", "goods_receipt", gr.id,
                       after={"number": gr.number, "linesCount": len(gr_lines)})
    return gr


async def apply_qc_decision(session: AsyncSession, *, country: str, actor: Actor,
                            receipt_id: UUID, body: dict[str, Any]) -> GoodsReceipt:
    """Contrôle qualité à la réception (P07 / UC-19) : accepté → stock dispo + valorisation ; refusé → quarantaine + retour."""
    gr = await get_or_404(session, GoodsReceipt, receipt_id, "Réception")
    line = next((l for l in gr.lines if l.id == body["line_id"]), None)
    if line is None:
        raise BusinessRule("Ligne de réception introuvable.")
    if line.qc_decision != "a_controler":
        raise BusinessRule("Le contrôle qualité a déjà été décidé sur cette ligne.")

    decision = body["decision"]
    if decision == "refuse" and not (body.get("reason") and body["reason"].strip()):
        raise BusinessRule("Un motif est obligatoire pour refuser un lot au contrôle qualité.", code="motif_obligatoire")

    line.qc_decision = decision
    line.qc_reason = body.get("reason")
    line.qc_photo = body.get("photo")
    po = await session.get(PurchaseOrder, gr.order_id) if gr.order_id else None
    po_line = await session.get(PurchaseOrderLine, line.order_line_id) if line.order_line_id else None

    if decision == "accepte":
        dest_loc_id = body.get("location_id") or line.location_id
        if dest_loc_id is None:
            dest_loc_id = (await _special_location(session, gr.warehouse_id, "reception")).id
        line.location_id = dest_loc_id
        await _adjust_quant(session, line.article_id, line.lot_id, dest_loc_id, delta_physical=line.quantity)
        unit_cost = po_line.unit_price if po_line else (await get_or_404(session, Article, line.article_id, "Article")).sale_price
        move = await record_move(
            session, country=country, actor=actor, kind="reception", article_id=line.article_id,
            lot_id=line.lot_id, to_location_id=dest_loc_id, quantity=line.quantity, unit_cost=unit_cost,
            piece_type="goods_receipt", piece_id=gr.id, warehouse_id=gr.warehouse_id,
        )
        art = await get_or_404(session, Article, line.article_id, "Article")
        fam = await session.get(ArticleFamily, art.family_id) if art.family_id else None
        session.add(ValuationLayer(
            article_id=line.article_id, lot_id=line.lot_id, move_id=move.id,
            quantity=line.quantity, unit_cost=unit_cost, remaining_qty=line.quantity,
            method=fam.valuation_method if fam else "cmp",
        ))
        if po_line:
            po_line.qty_received += line.quantity
    elif decision == "refuse":
        q_loc = await _special_location(session, gr.warehouse_id, "quarantaine")
        line.location_id = q_loc.id
        if line.lot_id:
            lot = await session.get(StockLot, line.lot_id)
            if lot:
                lot.status = "quarantaine"
        await _adjust_quant(session, line.article_id, line.lot_id, q_loc.id, delta_physical=line.quantity)
        ret = StockReturn(
            kind="fournisseur", supplier_id=po.supplier_id if po else None,
            reason=body.get("reason") or "Refus contrôle qualité", condition="endommage", status="valide",
            lines=[StockReturnLine(article_id=line.article_id, lot_id=line.lot_id,
                                   quantity=line.quantity, destination_location_id=q_loc.id)],
        )
        session.add(ret)

    if all(l.qc_decision != "a_controler" for l in gr.lines):
        gr.status = "refusee" if all(l.qc_decision == "refuse" for l in gr.lines) else "rangee"
    if po:
        if all(pl.qty_received >= pl.quantity for pl in po.lines):
            po.status = "recu"
        elif any(pl.qty_received > 0 for pl in po.lines):
            po.status = "partiel"

    await session.flush()
    await audit.record(session, actor, "stock.receipt.qc", "goods_receipt_line", line.id,
                       after={"decision": decision}, reason=body.get("reason"), require_reason=(decision == "refuse"))
    return gr


async def three_way_match(session: AsyncSession, *, order_id: UUID, receipt_id: UUID,
                          invoice_amount: int, invoice_qty_total: Decimal) -> dict[str, Any]:
    """Rapprochement 3 pièces (STK-31 / UC-22) : commande, réception et facture."""
    po = await get_or_404(session, PurchaseOrder, order_id, "Bon de commande")
    gr = await get_or_404(session, GoodsReceipt, receipt_id, "Réception")
    if gr.order_id != po.id:
        raise BusinessRule("Cette réception n'est pas rattachée à ce bon de commande.", code="rapprochement_invalide")
    accepted_qty = sum((l.quantity for l in gr.lines if l.qc_decision == "accepte"), Decimal("0"))
    if accepted_qty != invoice_qty_total:
        raise BusinessRule(
            f"Écart de quantité au rapprochement ({accepted_qty} reçues vs {invoice_qty_total} facturées) : paiement bloqué.",
            code="ecart_rapprochement",
        )
    po_unit_by_line = {l.id: l.unit_price for l in po.lines}
    po_unit_by_art = {l.article_id: l.unit_price for l in po.lines}
    expected_amount = sum(
        (int(l.quantity * (po_unit_by_line[l.order_line_id] if l.order_line_id in po_unit_by_line
                           else po_unit_by_art.get(l.article_id, 0)))
         for l in gr.lines if l.qc_decision == "accepte"), 0
    )
    if expected_amount != invoice_amount:
        raise BusinessRule(
            f"Écart de prix au rapprochement ({expected_amount} FCFA attendus vs {invoice_amount} FCFA facturés) : paiement bloqué.",
            code="ecart_rapprochement",
        )
    po.status = "clos"
    await session.flush()
    return {"matched": True, "orderId": str(po.id), "receiptId": str(gr.id), "amount": invoice_amount}


async def allocate_landed_cost(session: AsyncSession, *, actor: Actor, data: dict[str, Any]) -> LandedCost:
    gr = await get_or_404(session, GoodsReceipt, data["receipt_id"], "Réception")
    accepted = [l for l in gr.lines if l.qc_decision == "accepte"]
    if not accepted:
        raise BusinessRule("Aucune ligne acceptée sur cette réception pour répartir les frais d'approche.")
    total_qty = sum((l.quantity for l in accepted), Decimal("0"))
    lc_lines: list[LandedCostLine] = []
    allocated_sum = 0
    for idx, line in enumerate(accepted):
        if idx == len(accepted) - 1:
            part = data["amount"] - allocated_sum
        else:
            part = int((Decimal(data["amount"]) * line.quantity) // total_qty)
            allocated_sum += part
        lc_lines.append(LandedCostLine(receipt_line_id=line.id, allocated_amount=part))
    lc = LandedCost(receipt_id=gr.id, kind=data["kind"], amount=data["amount"],
                    allocation_method=data["allocation_method"], lines=lc_lines)
    session.add(lc)
    await session.flush()
    await audit.record(session, actor, "stock.landed_cost.create", "landed_cost", lc.id,
                       after={"receiptId": str(gr.id), "amount": data["amount"]})
    return lc


async def valuation_report(session: AsyncSession) -> list[dict[str, Any]]:
    """Rapport synthétique de valorisation du stock disponible et physique (STK-42)."""
    rows = (await session.execute(
        select(
            Article.id, Article.code, Article.name,
            func.coalesce(func.sum(StockQuant.qty_physical), 0).label("qty"),
        )
        .join(StockQuant, StockQuant.article_id == Article.id)
        .group_by(Article.id, Article.code, Article.name)
        .order_by(Article.name)
    )).all()
    out: list[dict[str, Any]] = []
    for art_id, code, name, qty in rows:
        layers = list((await session.execute(
            select(ValuationLayer).where(ValuationLayer.article_id == art_id)
        )).scalars())
        if layers:
            tot_q = sum((l.quantity for l in layers), Decimal("0"))
            tot_v = sum((l.quantity * l.unit_cost for l in layers), Decimal("0"))
            unit_cost = int(tot_v // tot_q) if tot_q > 0 else 0
        else:
            art = await session.get(Article, art_id)
            unit_cost = art.sale_price if art else 0
        out.append({"articleId": art_id, "code": code, "name": name, "quantity": qty,
                    "unitCost": unit_cost, "totalValue": int(qty * unit_cost)})
    return out
