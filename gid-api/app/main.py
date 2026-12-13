"""Application FastAPI du GID PGI : toutes les routes sous /api/v1, documentation sur /docs."""
import logging
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.errors import install_error_handlers
from app.core.ids import uuid7
from app.core.logging import setup_logging
from app.db.session import databases
from app.modules import api_router

API_PREFIX = "/api/v1"
log = logging.getLogger("gid.http")

DESCRIPTION = """
API du **GID PGI** (Togo · Niger · Mali). Une base par pays et une base centrale de configuration.

* Authentification : `POST /api/v1/auth/login` puis en-tête `Authorization: Bearer <accessToken>`.
* Applications greffées : en-tête `X-Api-Key` (module Intégrations).
* Écritures rejouables : en-tête `Idempotency-Key`.
* Montants : entiers en FCFA (XOF), sans décimales.
"""


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    yield
    await databases.dispose()


def create_app() -> FastAPI:
    settings = get_settings()
    setup_logging()
    if problems := settings.production_problems():
        raise RuntimeError("Configuration refusée en production, à corriger : " + ", ".join(problems))
    app = FastAPI(title="GID PGI — API", version="1.0.0", description=DESCRIPTION, lifespan=lifespan,
                  docs_url="/docs", openapi_url=f"{API_PREFIX}/openapi.json")
    app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
                       allow_methods=["*"], allow_headers=["*"], allow_credentials=False,
                       expose_headers=["X-Request-Id"])
    install_error_handlers(app)

    @app.middleware("http")
    async def access_log(request: Request, call_next) -> Response:  # type: ignore[no-untyped-def]
        request_id = request.headers.get("X-Request-Id") or str(uuid7())
        started = time.perf_counter()
        response = await call_next(request)
        response.headers["X-Request-Id"] = request_id
        log.info("%s %s %s", request.method, request.url.path, response.status_code,
                 extra={"request_id": request_id, "method": request.method, "path": request.url.path,
                        "status": response.status_code,
                        "duration_ms": round((time.perf_counter() - started) * 1000, 1)})
        return response

    app.include_router(api_router(), prefix=API_PREFIX)

    @app.get("/health", include_in_schema=False)
    async def liveness() -> dict:
        return {"status": "ok"}

    return app


app = create_app()
