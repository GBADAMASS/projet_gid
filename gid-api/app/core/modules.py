"""Activation des modules par pays (CFG-02).

Chaque module protège son routeur :

    router = APIRouter(prefix="/stock", dependencies=[Depends(module_enabled("stock"))])

Un module désactivé dans le pays de l'utilisateur renvoie 403 sur toutes ses routes ; ses données restent intactes.
La configuration est lue dans l'instantané signé (cache mémoire 60 s, puis base pays si le centre est injoignable).
"""
import time
from app.core.deps import CurrentCtx
from collections.abc import Callable, Coroutine
from typing import Annotated, Any

from fastapi import Depends

from app.core.deps import Ctx, get_ctx
from app.core.errors import Forbidden

_TTL = 60.0
_cache: dict[str, tuple[float, dict[str, bool]]] = {}


async def active_modules(country: str) -> dict[str, bool]:
    hit = _cache.get(country)
    if hit and time.monotonic() - hit[0] < _TTL:
        return hit[1]
    from app.modules.central.service import country_config
    modules = (await country_config(country))["data"]["modules"]
    _cache[country] = (time.monotonic(), modules)
    return modules


def clear_cache() -> None:
    _cache.clear()


def module_enabled(module: str) -> Callable[..., Coroutine[Any, Any, Ctx]]:
    async def dependency(ctx: CurrentCtx) -> Ctx:
        if not (await active_modules(ctx.principal.country)).get(module, False):
            raise Forbidden("Ce module n'est pas activé dans votre pays.", code="module_inactif",
                            fields={"module": module})
        return ctx
    return dependency
