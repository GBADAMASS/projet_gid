"""Adaptateur STK → CPT (CPT-04) + émission webhook stock.moved dans la transaction métier."""
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.integrations.service import emit


async def notify_stock_event(
    session: AsyncSession,
    *,
    country: str,
    move_id: UUID,
    move_kind: str,
    article_id: UUID,
    warehouse_id: UUID | None,
    quantity: Decimal,
    unit_cost: int | None,
    piece_type: str | None,
    piece_id: UUID | None,
) -> dict[str, Any]:
    """Émet l'événement webhook `stock.moved` (contrat docs/contrats-api.md) et prépare la charge CPT-04."""
    ref = str(piece_id) if piece_id else str(move_id)
    await emit(session, "stock.moved", {
        "articleId": str(article_id),
        "quantite": str(quantity),
        "typeMouvement": move_kind,
        "reference": ref,
    }, country=country)

    total = int(abs(quantity) * Decimal(unit_cost)) if unit_cost is not None else 0
    return {
        "evenement": f"stock.{move_kind}",
        "sourceType": "stock_move",
        "sourceId": str(move_id),
        "date": datetime.now(UTC).date().isoformat(),
        "articleId": str(article_id),
        "warehouseId": str(warehouse_id) if warehouse_id else None,
        "quantite": str(quantity),
        "coutUnitaire": unit_cost or 0,
        "montantTotal": total,
        "devise": "XOF",
        "pieceType": piece_type,
        "pieceId": str(piece_id) if piece_id else None,
    }
