"""Idempotence des écritures rejouables (règle 7).

Le client envoie l'en-tête `Idempotency-Key` (ou l'UUID de l'opération). Rejouer la même requête renvoie
la réponse mémorisée ; réutiliser la clé avec un autre contenu est refusé (409).

    async def create_x(..., key: IdemKey, session=Depends(...)):
        return await run_idempotent(session, "payments.cash", key, body.model_dump(mode="json"),
                                    lambda: service.create(...))
"""
import json
from collections.abc import Awaitable, Callable
from typing import Annotated, Any

from fastapi import Header
from fastapi.encoders import jsonable_encoder
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import Conflict
from app.core.security import sha256
from app.db.shared_models import IdempotencyKey

IdemKey = Annotated[str | None, Header(alias="Idempotency-Key", max_length=120)]


def _hash(body: Any) -> str:
    return sha256(json.dumps(body, sort_keys=True, default=str))


async def run_idempotent(session: AsyncSession, scope: str, key: str | None, body: Any,
                         handler: Callable[[], Awaitable[Any]], *, status_code: int = 200) -> Any:
    if not key:
        return await handler()
    request_hash = _hash(body)
    existing = (await session.execute(
        select(IdempotencyKey).where(IdempotencyKey.scope == scope, IdempotencyKey.key == key))).scalar_one_or_none()
    if existing:
        if existing.request_hash != request_hash:
            raise Conflict("Cette clé d'idempotence a déjà servi pour une autre requête.", code="cle_idempotence")
        return existing.response
    result = jsonable_encoder(await handler())
    session.add(IdempotencyKey(scope=scope, key=key, request_hash=request_hash, status_code=status_code,
                               response=result))
    await session.flush()
    return result
