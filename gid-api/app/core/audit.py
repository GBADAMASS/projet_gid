"""Journal d'audit infalsifiable (SEC-06), commun à tous les modules.

Usage dans un service :
    await audit.record(session, actor, "stock.adjust", "stock_quant", quant.id,
                       before=..., after=..., reason=motif)

Toute action sensible (remise, rejet, ajustement de stock, changement de salaire, transfert inter-pays,
validation de versement) DOIT fournir un motif : `require_reason=True` le vérifie.
"""
import json
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import BusinessRule
from app.core.security import sha256
from app.db.shared_models import AuditLog, CentralAuditLog

GENESIS = "0" * 64
_LOCK_KEY = 7_340_001  # verrou consultatif : une seule écriture de chaîne à la fois par base


@dataclass(frozen=True)
class Actor:
    user_id: UUID | None
    label: str | None = None
    device_id: str | None = None
    ip: str | None = None


SYSTEM = Actor(user_id=None, label="Système")


def _canonical(value: Any) -> str:
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":"), default=str)


def compute_hash(prev_hash: str, fields: dict[str, Any]) -> str:
    return sha256(prev_hash + _canonical(fields))


def _fields(row: AuditLog | CentralAuditLog) -> dict[str, Any]:
    return {
        "occurred_at": row.occurred_at.astimezone(UTC).isoformat(),
        "user_id": str(row.user_id) if row.user_id else None,
        "user_label": row.user_label, "device_id": row.device_id, "ip": row.ip,
        "action": row.action, "object_type": row.object_type, "object_id": row.object_id,
        "before": row.before, "after": row.after, "reason": row.reason,
    }


def _jsonable(value: dict[str, Any] | None) -> dict[str, Any] | None:
    return None if value is None else json.loads(_canonical(value))


async def record(session: AsyncSession, actor: Actor, action: str, object_type: str, object_id: Any = None, *,
                 before: dict[str, Any] | None = None, after: dict[str, Any] | None = None,
                 reason: str | None = None, require_reason: bool = False, central: bool = False) -> None:
    """Ajoute une ligne chaînée. S'exécute dans la transaction de l'appelant (validée avec l'action)."""
    if require_reason and not (reason and reason.strip()):
        raise BusinessRule("Un motif est obligatoire pour cette action.", code="motif_obligatoire",
                           fields={"reason": "Motif obligatoire."})
    model = CentralAuditLog if central else AuditLog
    await session.execute(text("SELECT pg_advisory_xact_lock(:k)"), {"k": _LOCK_KEY})
    prev = (await session.execute(select(model.hash).order_by(model.seq.desc()).limit(1))).scalar_one_or_none()
    row = model(
        occurred_at=datetime.now(UTC), user_id=actor.user_id, user_label=actor.label, device_id=actor.device_id,
        ip=actor.ip, action=action, object_type=object_type, object_id=None if object_id is None else str(object_id),
        before=_jsonable(before), after=_jsonable(after), reason=reason, prev_hash=prev or GENESIS, hash="",
    )
    row.hash = compute_hash(row.prev_hash, _fields(row))
    session.add(row)
    await session.flush()


@dataclass
class ChainReport:
    ok: bool
    checked: int
    broken_at: int | None = None
    message: str = "Chaîne intègre."


async def verify_chain(session: AsyncSession, *, central: bool = False) -> ChainReport:
    """Recalcule toute la chaîne. Détecte une ligne modifiée, supprimée ou insérée hors du service."""
    model = CentralAuditLog if central else AuditLog
    prev = GENESIS
    count = 0
    result = await session.stream_scalars(select(model).order_by(model.seq).execution_options(yield_per=1000))
    try:
        async for row in result:
            count += 1
            if row.prev_hash != prev or compute_hash(prev, _fields(row)) != row.hash:
                return ChainReport(False, count, row.seq, f"Rupture de la chaîne d'audit à la ligne {row.seq}.")
            prev = row.hash
    finally:
        await result.close()  # libère le curseur serveur
    return ChainReport(True, count)


def snapshot(obj: Any, fields: list[str]) -> dict[str, Any]:
    """État d'un objet pour les colonnes avant/après (jamais de secret ni de mot de passe)."""
    return {f: getattr(obj, f) for f in fields}
