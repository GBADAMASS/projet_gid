"""Logique métier cœur du module Stock (STK) : niveaux, FIFO/FEFO, réservations, remises, transferts, inventaires, ajustements."""
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import audit
from app.core.audit import Actor
from app.core.errors import BusinessRule, Conflict, NotFound
from app.core.ids import uuid7
from app.modules.catalog.models import Article, ArticleFamily
from app.modules.catalog.service import transition_article_status
from app.modules.central.service import country_config
from app.modules.stock.accounting_hook import notify_stock_event
from app.modules.stock.models import (HandOver, HandOverLine, Inventory, InventoryLine, Location, StockAdjustment,
                                      StockAdjustmentLine, StockInHand, StockLot, StockMove, StockQuant, StockReturn,
                                      StockReturnLine, StockSerial, Transfer, TransferLine, ValuationLayer, Warehouse)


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


def _ref(prefix: str) -> str:
    return f"{prefix}-{str(uuid7()).split('-')[0].upper()}"


async def _get_or_create_quant(session: AsyncSession, article_id: UUID, lot_id: UUID | None,
                               location_id: UUID) -> StockQuant:
    stmt = select(StockQuant).where(
        StockQuant.article_id == article_id,
        StockQuant.location_id == location_id,
        StockQuant.lot_id.is_(None) if lot_id is None else StockQuant.lot_id == lot_id,
    ).with_for_update()
    quant = (await session.execute(stmt)).scalar_one_or_none()
    if quant is None:
        quant = StockQuant(article_id=article_id, lot_id=lot_id, location_id=location_id,
                           qty_physical=Decimal("0"), qty_reserved=Decimal("0"))
        session.add(quant)
        await session.flush()
    return quant


async def _adjust_quant(session: AsyncSession, article_id: UUID, lot_id: UUID | None, location_id: UUID,
                        *, delta_physical: Decimal = Decimal("0"), delta_reserved: Decimal = Decimal("0")) -> StockQuant:
    quant = await _get_or_create_quant(session, article_id, lot_id, location_id)
    new_phys = quant.qty_physical + delta_physical
    new_res = quant.qty_reserved + delta_reserved
    if new_phys < 0:
        raise BusinessRule("Stock physique insuffisant sur cet emplacement.", code="stock_insuffisant")
    if new_res < 0 or new_res > new_phys:
        raise BusinessRule("Quantité réservée incohérente avec le stock physique.", code="reservation_invalide")
    quant.qty_physical = new_phys
    quant.qty_reserved = new_res
    await session.flush()
    return quant


async def record_move(
    session: AsyncSession,
    *,
    country: str,
    actor: Actor,
    kind: str,
    article_id: UUID,
    quantity: Decimal,
    lot_id: UUID | None = None,
    serial_id: UUID | None = None,
    from_location_id: UUID | None = None,
    to_location_id: UUID | None = None,
    unit_cost: int | None = None,
    reason: str | None = None,
    piece_type: str | None = None,
    piece_id: UUID | None = None,
    commercial_id: UUID | None = None,
    client_op_id: UUID | None = None,
    warehouse_id: UUID | None = None,
) -> StockMove:
    user_id = actor.user_id
    if user_id is None:
        raise BusinessRule("Un utilisateur est requis pour enregistrer un mouvement de stock.")
    move = StockMove(
        kind=kind, article_id=article_id, lot_id=lot_id, serial_id=serial_id,
        from_location_id=from_location_id, to_location_id=to_location_id,
        quantity=quantity, unit_cost=unit_cost, reason=reason, piece_type=piece_type, piece_id=piece_id,
        user_id=user_id, commercial_id=commercial_id, client_op_id=client_op_id,
    )
    session.add(move)
    await session.flush()
    await notify_stock_event(
        session, country=country, move_id=move.id, move_kind=kind, article_id=article_id,
        warehouse_id=warehouse_id, quantity=quantity, unit_cost=unit_cost, piece_type=piece_type, piece_id=piece_id,
    )
    return move


async def _special_location(session: AsyncSession, warehouse_id: UUID, kind: str) -> Location:
    loc = (await session.execute(
        select(Location).where(Location.warehouse_id == warehouse_id, Location.kind == kind).limit(1)
    )).scalar_one_or_none()
    if loc is None:
        loc = Location(warehouse_id=warehouse_id, code=f"{kind.upper()}-{str(warehouse_id)[:4]}", kind=kind)
        session.add(loc)
        await session.flush()
    return loc


async def _exit_strategy_for(session: AsyncSession, article_id: UUID) -> str:
    art = await get_or_404(session, Article, article_id, "Article")
    if art.family_id:
        fam = await session.get(ArticleFamily, art.family_id)
        if fam:
            return fam.exit_strategy
    return "libre"


async def pick_quants_fifo_fefo(session: AsyncSession, article_id: UUID, warehouse_id: UUID,
                                quantity: Decimal, requested_lot_id: UUID | None = None) -> list[tuple[StockQuant, Decimal]]:
    """Sélectionne les quants disponibles selon FIFO/FEFO. Refuse tout lot en quarantaine ou différent du lot imposé."""
    strategy = await _exit_strategy_for(session, article_id)
    stmt = (
        select(StockQuant, StockLot)
        .join(Location, StockQuant.location_id == Location.id)
        .outerjoin(StockLot, StockQuant.lot_id == StockLot.id)
        .where(
            StockQuant.article_id == article_id,
            Location.warehouse_id == warehouse_id,
            Location.kind.notin_(("quarantaine", "rebut", "perte")),
            (StockQuant.qty_physical - StockQuant.qty_reserved) > 0,
        )
    )
    if strategy == "fefo":
        stmt = stmt.order_by(StockLot.expiry_date.asc().nullslast(), StockLot.received_on.asc().nullslast(),
                             StockQuant.created_at.asc())
    else:
        stmt = stmt.order_by(StockLot.received_on.asc().nullslast(), StockQuant.created_at.asc())

    rows = [(q, lot) for q, lot in (await session.execute(stmt)).all()
            if lot is None or lot.status == "libre"]
    if not rows:
        raise BusinessRule("Aucun stock disponible (ou lots bloqués en quarantaine).", code="stock_indisponible")

    if requested_lot_id is not None:
        req_lot = await session.get(StockLot, requested_lot_id)
        if req_lot and req_lot.status != "libre":
            raise BusinessRule("Ce lot est en quarantaine ou bloqué : prélèvement interdit.", code="lot_bloque")
        if strategy in ("fifo", "fefo") and rows[0][0].lot_id and rows[0][0].lot_id != requested_lot_id:
            imposed = rows[0][1]
            raise BusinessRule(
                f"Lot non conforme à la règle {strategy.upper()} : prélevez d'abord le lot {imposed.number if imposed else rows[0][0].lot_id}.",
                code="lot_non_conforme_fifo_fefo",
                fields={"imposedLotId": str(rows[0][0].lot_id), "imposedLotNumber": imposed.number if imposed else ""},
            )
        rows = [(q, l) for q, l in rows if q.lot_id == requested_lot_id]
        if not rows:
            raise BusinessRule("Quantité insuffisante pour ce lot.", code="stock_insuffisant")

    remaining = quantity
    picked: list[tuple[StockQuant, Decimal]] = []
    for quant, _ in rows:
        avail = quant.qty_physical - quant.qty_reserved
        take = min(avail, remaining)
        if take > 0:
            picked.append((quant, take))
            remaining -= take
        if remaining <= 0:
            break
    if remaining > 0:
        raise BusinessRule("Stock disponible insuffisant dans cet entrepôt.", code="stock_insuffisant")
    return picked


async def check_availability(session: AsyncSession, article_id: UUID, warehouse_id: UUID | None = None) -> dict[str, Any]:
    stmt = (
        select(func.coalesce(func.sum(StockQuant.qty_physical), 0),
               func.coalesce(func.sum(StockQuant.qty_reserved), 0))
        .join(Location, StockQuant.location_id == Location.id)
        .outerjoin(StockLot, StockQuant.lot_id == StockLot.id)
        .where(
            StockQuant.article_id == article_id,
            Location.kind.notin_(("quarantaine", "rebut", "perte")),
            (StockLot.id.is_(None)) | (StockLot.status == "libre"),
        )
    )
    if warehouse_id:
        stmt = stmt.where(Location.warehouse_id == warehouse_id)
    phys, res = (await session.execute(stmt)).one()
    return {"physical": phys, "reserved": res, "available": phys - res}


async def reserve_for_sale(session: AsyncSession, *, country: str, actor: Actor, article_id: UUID,
                           warehouse_id: UUID, quantity: Decimal, sale_id: UUID,
                           lot_id: UUID | None = None, serial_id: UUID | None = None) -> list[StockQuant]:
    """Interface STK ↔ VTE : réserve le stock en FIFO/FEFO et met à jour série / article unique."""
    article = await get_or_404(session, Article, article_id, "Article")
    picked = await pick_quants_fifo_fefo(session, article_id, warehouse_id, quantity, lot_id)
    updated: list[StockQuant] = []
    for quant, qty in picked:
        updated.append(await _adjust_quant(session, article_id, quant.lot_id, quant.location_id, delta_reserved=qty))
    if serial_id:
        serial = await get_or_404(session, StockSerial, serial_id, "Numéro de série")
        if serial.status != "en_stock":
            raise BusinessRule("Ce numéro de série n'est pas disponible en stock.", code="serie_indisponible")
        serial.status = "reserve"
    if article.unique_item and article.status == "disponible":
        await transition_article_status(session, article_id, "reserve", actor=actor)
    await audit.record(session, actor, "stock.reserve", "article", article_id,
                       after={"saleId": str(sale_id), "quantity": str(quantity), "warehouseId": str(warehouse_id)})
    return updated


async def release_for_sale(session: AsyncSession, *, actor: Actor, article_id: UUID, warehouse_id: UUID,
                           quantity: Decimal, sale_id: UUID, lot_id: UUID | None = None,
                           serial_id: UUID | None = None, reason: str) -> None:
    article = await get_or_404(session, Article, article_id, "Article")
    stmt = (
        select(StockQuant)
        .join(Location, StockQuant.location_id == Location.id)
        .where(StockQuant.article_id == article_id, Location.warehouse_id == warehouse_id,
               StockQuant.qty_reserved > 0)
    )
    if lot_id is not None:
        stmt = stmt.where(StockQuant.lot_id == lot_id)
    quants = list((await session.execute(stmt.with_for_update())).scalars())
    rem = quantity
    for q in quants:
        take = min(q.qty_reserved, rem)
        if take > 0:
            await _adjust_quant(session, article_id, q.lot_id, q.location_id, delta_reserved=-take)
            rem -= take
        if rem <= 0:
            break
    if rem > 0:
        raise BusinessRule("Quantité réservée insuffisante à libérer.")
    if serial_id:
        serial = await get_or_404(session, StockSerial, serial_id, "Numéro de série")
        if serial.status == "reserve":
            serial.status = "en_stock"
    if article.unique_item and article.status == "reserve":
        await transition_article_status(session, article_id, "disponible", actor=actor, reason=reason)
    await audit.record(session, actor, "stock.release", "article", article_id,
                       after={"saleId": str(sale_id), "quantity": str(quantity)}, reason=reason, require_reason=True)


async def prepare_and_exit(session: AsyncSession, *, country: str, actor: Actor, article_id: UUID,
                           warehouse_id: UUID, quantity: Decimal, lot_id: UUID | None = None,
                           serial_id: UUID | None = None, piece_type: str | None = None,
                           piece_id: UUID | None = None) -> list[StockMove]:
    """Sortie magasin avec contrôle FIFO/FEFO et décrémentation de valorisation (P08 / UC-20)."""
    picked = await pick_quants_fifo_fefo(session, article_id, warehouse_id, quantity, lot_id)
    exp_loc = await _special_location(session, warehouse_id, "expedition")
    moves: list[StockMove] = []
    for quant, qty in picked:
        await _adjust_quant(session, article_id, quant.lot_id, quant.location_id, delta_physical=-qty)
        unit_cost = await consume_valuation(session, article_id, quant.lot_id, qty)
        moves.append(await record_move(
            session, country=country, actor=actor, kind="sortie", article_id=article_id,
            lot_id=quant.lot_id, serial_id=serial_id, from_location_id=quant.location_id,
            to_location_id=exp_loc.id, quantity=-qty, unit_cost=unit_cost,
            piece_type=piece_type, piece_id=piece_id, warehouse_id=warehouse_id,
        ))
    if serial_id:
        serial = await get_or_404(session, StockSerial, serial_id, "Numéro de série")
        serial.status = "vendu"
    return moves


async def create_handover(session: AsyncSession, *, actor: Actor, commercial_id: UUID,
                          warehouse_id: UUID, lines: list[dict[str, Any]]) -> HandOver:
    await get_or_404(session, Warehouse, warehouse_id, "Entrepôt")
    ho = HandOver(
        commercial_id=commercial_id, storekeeper_id=actor.user_id, warehouse_id=warehouse_id, status="validee",
        lines=[HandOverLine(**l) for l in lines],
    )
    session.add(ho)
    await session.flush()
    await audit.record(session, actor, "stock.handover.create", "hand_over", ho.id,
                       after={"commercialId": str(commercial_id), "linesCount": len(lines)})
    return ho


async def confirm_handover(session: AsyncSession, *, country: str, actor: Actor,
                           handover_id: UUID, signature: str) -> HandOver:
    """Confirmation par signature du commercial (UC-08) : stock magasin → stock en main."""
    ho = await get_or_404(session, HandOver, handover_id, "Remise au commercial")
    if ho.status != "validee":
        raise BusinessRule("Cette remise ne peut plus être confirmée.")
    for line in ho.lines:
        picked = await pick_quants_fifo_fefo(session, line.article_id, ho.warehouse_id, line.quantity, line.lot_id)
        for quant, qty in picked:
            await _adjust_quant(session, line.article_id, quant.lot_id, quant.location_id, delta_physical=-qty)
            in_hand = (await session.execute(select(StockInHand).where(
                StockInHand.commercial_id == ho.commercial_id,
                StockInHand.article_id == line.article_id,
                StockInHand.lot_id.is_(None) if quant.lot_id is None else StockInHand.lot_id == quant.lot_id,
            ))).scalar_one_or_none()
            if in_hand is None:
                in_hand = StockInHand(commercial_id=ho.commercial_id, article_id=line.article_id,
                                      lot_id=quant.lot_id, serial_id=line.serial_id, quantity=qty)
                session.add(in_hand)
            else:
                in_hand.quantity += qty
            await record_move(
                session, country=country, actor=actor, kind="remise_commercial", article_id=line.article_id,
                lot_id=quant.lot_id, serial_id=line.serial_id, from_location_id=quant.location_id,
                quantity=-qty, piece_type="hand_over", piece_id=ho.id, commercial_id=ho.commercial_id,
                warehouse_id=ho.warehouse_id,
            )
        if line.serial_id:
            ser = await get_or_404(session, StockSerial, line.serial_id, "Numéro de série")
            ser.status = "en_main"
    ho.status = "confirmee"
    ho.signature = signature
    ho.confirmed_at = datetime.now(UTC)
    await session.flush()
    return ho


async def create_transfer(session: AsyncSession, *, actor: Actor, data: dict[str, Any]) -> Transfer:
    await get_or_404(session, Warehouse, data["from_warehouse_id"], "Entrepôt départ")
    if data["kind"] == "inter_agence" and not data.get("to_warehouse_id"):
        raise BusinessRule("L'entrepôt de destination est requis pour un transfert inter-agence.")
    if data["kind"] == "inter_pays" and not data.get("to_country"):
        raise BusinessRule("Le pays de destination est requis pour un transfert inter-pays.")
    tr = Transfer(
        number=_ref("TRF"), kind=data["kind"], from_warehouse_id=data["from_warehouse_id"],
        to_warehouse_id=data.get("to_warehouse_id"), to_country=data.get("to_country"),
        to_agency_code=data.get("to_agency_code"), status="demande",
        lines=[TransferLine(**l) for l in data["lines"]],
    )
    session.add(tr)
    await session.flush()
    await audit.record(session, actor, "stock.transfer.create", "transfer", tr.id,
                       after={"number": tr.number, "kind": tr.kind})
    return tr


async def validate_and_ship_transfer(session: AsyncSession, *, country: str, actor: Actor,
                                     transfer_id: UUID, as_direction: bool = False) -> Transfer:
    tr = await get_or_404(session, Transfer, transfer_id, "Transfert")
    if tr.status not in ("demande", "valide"):
        raise BusinessRule("Ce transfert n'est plus en attente de validation.")
    if tr.kind == "inter_pays":
        if as_direction:
            tr.validated_direction_by = actor.user_id
        else:
            tr.validated_agency_by = actor.user_id
        if not (tr.validated_agency_by and tr.validated_direction_by):
            tr.status = "valide"
            await session.flush()
            return tr
    else:
        tr.validated_agency_by = actor.user_id

    for line in tr.lines:
        picked = await pick_quants_fifo_fefo(session, line.article_id, tr.from_warehouse_id, line.qty_sent, line.lot_id)
        for quant, qty in picked:
            await _adjust_quant(session, line.article_id, quant.lot_id, quant.location_id, delta_physical=-qty)
            cost = await consume_valuation(session, line.article_id, quant.lot_id, qty)
            await record_move(
                session, country=country, actor=actor, kind="transfert_sortie", article_id=line.article_id,
                lot_id=quant.lot_id, serial_id=line.serial_id, from_location_id=quant.location_id,
                quantity=-qty, unit_cost=cost, piece_type="transfer", piece_id=tr.id, warehouse_id=tr.from_warehouse_id,
            )
    tr.status = "en_transit"
    tr.shipped_at = datetime.now(UTC)
    await session.flush()
    await audit.record(session, actor, "stock.transfer.ship", "transfer", tr.id, after={"status": "en_transit"})
    return tr


async def receive_transfer(session: AsyncSession, *, country: str, actor: Actor, transfer_id: UUID,
                           lines_in: list[dict[str, Any]]) -> Transfer:
    tr = await get_or_404(session, Transfer, transfer_id, "Transfert")
    if tr.status != "en_transit":
        raise BusinessRule("Seul un transfert en transit peut être réceptionné.")
    if not tr.to_warehouse_id:
        raise BusinessRule("Aucun entrepôt de destination local sur ce transfert.")
    default_loc = await _special_location(session, tr.to_warehouse_id, "reception")
    by_id = {l.id: l for l in tr.lines}
    has_variance = False
    for item in lines_in:
        line = by_id.get(item["line_id"])
        if line is None:
            raise NotFound("Ligne de transfert introuvable.")
        line.qty_received = item["qty_received"]
        line.variance_reason = item.get("variance_reason")
        if line.qty_received != line.qty_sent:
            if not line.variance_reason:
                raise BusinessRule("Un motif est obligatoire en cas d'écart de réception.", code="motif_obligatoire")
            has_variance = True
        if line.qty_received > 0:
            dest_loc = item.get("to_location_id") or default_loc.id
            await _adjust_quant(session, line.article_id, line.lot_id, dest_loc, delta_physical=line.qty_received)
            await record_move(
                session, country=country, actor=actor, kind="transfert_entree", article_id=line.article_id,
                lot_id=line.lot_id, serial_id=line.serial_id, to_location_id=dest_loc,
                quantity=line.qty_received, piece_type="transfer", piece_id=tr.id, warehouse_id=tr.to_warehouse_id,
            )
    tr.status = "ecart" if has_variance else "recu"
    tr.received_at = datetime.now(UTC)
    await session.flush()
    await audit.record(session, actor, "stock.transfer.receive", "transfer", tr.id, after={"status": tr.status})
    return tr


async def open_inventory(session: AsyncSession, *, actor: Actor, warehouse_id: UUID, kind: str) -> Inventory:
    await get_or_404(session, Warehouse, warehouse_id, "Entrepôt")
    inv = Inventory(warehouse_id=warehouse_id, kind=kind, status="ouvert", counter_id=actor.user_id)
    session.add(inv)
    await session.flush()
    return inv


async def submit_blind_count(session: AsyncSession, *, actor: Actor, inventory_id: UUID,
                             lines_in: list[dict[str, Any]]) -> Inventory:
    """Comptage à l'aveugle (P05 / UC-13) : calcule théorique vs compté sans le montrer avant validation."""
    inv = await get_or_404(session, Inventory, inventory_id, "Inventaire")
    if inv.status not in ("ouvert", "comptage"):
        raise BusinessRule("Cet inventaire est déjà clôturé.")
    inv.counter_id = actor.user_id
    inv.lines.clear()
    await session.flush()
    has_gap = False
    for row in lines_in:
        quant = (await session.execute(select(StockQuant).where(
            StockQuant.article_id == row["article_id"],
            StockQuant.location_id == row["location_id"],
            StockQuant.lot_id.is_(None) if row.get("lot_id") is None else StockQuant.lot_id == row["lot_id"],
        ))).scalar_one_or_none()
        theo = quant.qty_physical if quant else Decimal("0")
        variance = row["qty_counted"] - theo
        if variance != 0:
            has_gap = True
        inv.lines.append(InventoryLine(
            article_id=row["article_id"], lot_id=row.get("lot_id"), location_id=row["location_id"],
            qty_theoretical=theo, qty_counted=row["qty_counted"], variance=variance, reason=row.get("reason"),
        ))
    inv.status = "ecarts" if has_gap else "comptage"
    await session.flush()
    return inv


async def validate_inventory(session: AsyncSession, *, country: str, actor: Actor,
                             inventory_id: UUID, reason: str) -> Inventory:
    inv = await get_or_404(session, Inventory, inventory_id, "Inventaire")
    if inv.counter_id == actor.user_id:
        raise BusinessRule("Séparation des tâches : le compteur ne peut pas valider son propre inventaire.",
                           code="separation_taches")
    if inv.status in ("valide", "clos"):
        raise BusinessRule("Inventaire déjà validé.")
    for line in inv.lines:
        if line.variance and line.variance != 0 and line.location_id:
            await _adjust_quant(session, line.article_id, line.lot_id, line.location_id, delta_physical=line.variance)
            await record_move(
                session, country=country, actor=actor, kind="inventaire", article_id=line.article_id,
                lot_id=line.lot_id, to_location_id=line.location_id, quantity=line.variance,
                reason=reason, piece_type="inventory", piece_id=inv.id, warehouse_id=inv.warehouse_id,
            )
    inv.validator_id = actor.user_id
    inv.status = "clos"
    await session.flush()
    await audit.record(session, actor, "stock.inventory.validate", "inventory", inv.id,
                       after={"status": "clos"}, reason=reason, require_reason=True)
    return inv


async def _adjustment_threshold(country: str) -> int:
    cfg = await country_config(country)
    for t in cfg["data"].get("thresholds", []):
        if t.get("key") == "stock.adjustment_second_validation":
            return int(t["value"])
    return 250_000


async def propose_adjustment(session: AsyncSession, *, country: str, actor: Actor,
                             data: dict[str, Any]) -> StockAdjustment:
    await get_or_404(session, Warehouse, data["warehouse_id"], "Entrepôt")
    amount = data.get("amount") or 0
    if not data.get("reason") or not data["reason"].strip():
        raise BusinessRule("Un motif est obligatoire pour tout ajustement de stock.", code="motif_obligatoire")
    threshold = await _adjustment_threshold(country)
    exceeded = amount >= threshold
    adj = StockAdjustment(
        number=_ref("ADJ"), warehouse_id=data["warehouse_id"], inventory_id=data.get("inventory_id"),
        kind=data["kind"], reason=data["reason"], attachment=data.get("attachment"),
        amount=amount, threshold_exceeded=exceeded,
        status="propose" if exceeded else "valide",
        proposed_by=actor.user_id, validated_by=None if exceeded else actor.user_id,
        lines=[StockAdjustmentLine(**l) for l in data["lines"]],
    )
    session.add(adj)
    await session.flush()
    if not exceeded:
        await _apply_adjustment(session, country=country, actor=actor, adj=adj)
    await audit.record(session, actor, "stock.adjustment.propose", "stock_adjustment", adj.id,
                       after={"status": adj.status, "amount": amount, "thresholdExceeded": exceeded},
                       reason=adj.reason, require_reason=True)
    return adj


async def decide_adjustment(session: AsyncSession, *, country: str, actor: Actor,
                            adjustment_id: UUID, approve: bool, reason: str) -> StockAdjustment:
    adj = await get_or_404(session, StockAdjustment, adjustment_id, "Ajustement")
    if adj.status != "propose":
        raise BusinessRule("Cet ajustement a déjà été traité.")
    if adj.proposed_by == actor.user_id:
        raise BusinessRule("Séparation des tâches : un autre responsable doit valider cet ajustement.",
                           code="separation_taches")
    adj.validated_by = actor.user_id
    if approve:
        adj.status = "valide"
        await _apply_adjustment(session, country=country, actor=actor, adj=adj)
    else:
        adj.status = "refuse"
    await session.flush()
    await audit.record(session, actor, "stock.adjustment.decide", "stock_adjustment", adj.id,
                       after={"status": adj.status}, reason=reason, require_reason=True)
    return adj


async def _apply_adjustment(session: AsyncSession, *, country: str, actor: Actor, adj: StockAdjustment) -> None:
    dest_kind = "rebut" if adj.kind == "rebut" else "perte"
    dest_loc = await _special_location(session, adj.warehouse_id, dest_kind)
    move_kind = "rebut" if adj.kind == "rebut" else ("perte" if adj.kind in ("casse", "perte", "vol") else "ajustement")
    for line in adj.lines:
        await _adjust_quant(session, line.article_id, line.lot_id, line.location_id, delta_physical=-line.quantity)
        cost = await consume_valuation(session, line.article_id, line.lot_id, line.quantity)
        await record_move(
            session, country=country, actor=actor, kind=move_kind, article_id=line.article_id,
            lot_id=line.lot_id, from_location_id=line.location_id, to_location_id=dest_loc.id,
            quantity=-line.quantity, unit_cost=cost, reason=adj.reason, piece_type="stock_adjustment",
            piece_id=adj.id, warehouse_id=adj.warehouse_id,
        )


async def consume_valuation(session: AsyncSession, article_id: UUID, lot_id: UUID | None,
                            quantity: Decimal) -> int:
    """Consomme les couches de valorisation (FIFO / CMP) et renvoie le coût unitaire entier FCFA."""
    layers = list((await session.execute(
        select(ValuationLayer).where(ValuationLayer.article_id == article_id,
                                     ValuationLayer.remaining_qty > 0)
        .order_by(ValuationLayer.created_at.asc()).with_for_update()
    )).scalars())
    if not layers:
        art = await session.get(Article, article_id)
        return art.sale_price if art else 0
    total_qty = sum((l.remaining_qty or Decimal("0")) for l in layers)
    total_val = sum((l.remaining_qty or Decimal("0")) * l.unit_cost for l in layers)
    cmp = int(total_val // total_qty) if total_qty > 0 else layers[0].unit_cost
    # Mise à jour sur la couche autorisée uniquement si c'est le moteur FIFO? Attention: valuation_layer est ajout seul en SQL!
    # Donc on retourne le CMP/FIFO calculé sans UPDATE sur valuation_layer (table ajout seul !).
    if lot_id:
        lot_layer = next((l for l in layers if l.lot_id == lot_id), None)
        if lot_layer:
            return lot_layer.unit_cost
    return cmp


async def expiring_lots(session: AsyncSession, days: int = 30) -> list[StockLot]:
    limit = date.today() + timedelta(days=days)
    stmt = select(StockLot).where(StockLot.expiry_date.is_not(None), StockLot.expiry_date <= limit,
                                  StockLot.status == "libre").order_by(StockLot.expiry_date.asc())
    return list((await session.execute(stmt)).scalars())


async def trace_lot(session: AsyncSession, lot_id: UUID) -> dict[str, Any]:
    lot = await get_or_404(session, StockLot, lot_id, "Lot")
    moves = list((await session.execute(select(StockMove).where(StockMove.lot_id == lot_id)
                                        .order_by(StockMove.occurred_at.asc()))).scalars())
    quants = list((await session.execute(select(StockQuant).where(StockQuant.lot_id == lot_id))).scalars())
    in_hand = list((await session.execute(select(StockInHand).where(StockInHand.lot_id == lot_id))).scalars())
    return {"lot": lot, "moves": moves, "quants": quants, "stockInHand": in_hand}
