"""Erreurs métier en français, format JSON unique : {"detail": "...", "code": "...", "fields": {...}}."""
import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("gid.errors")


class AppError(Exception):
    status_code = 400
    code = "erreur"

    def __init__(self, detail: str, *, code: str | None = None, fields: dict[str, str] | None = None,
                 status_code: int | None = None) -> None:
        super().__init__(detail)
        self.detail = detail
        self.code = code or self.code
        self.fields = fields or {}
        if status_code:
            self.status_code = status_code


class NotFound(AppError):
    status_code, code = 404, "introuvable"


class Forbidden(AppError):
    status_code, code = 403, "interdit"


class Unauthorized(AppError):
    status_code, code = 401, "non_authentifie"


class Conflict(AppError):
    status_code, code = 409, "conflit"


class BusinessRule(AppError):
    status_code, code = 422, "regle_metier"


class Locked(AppError):
    status_code, code = 423, "verrouille"


def _body(detail: str, code: str, fields: dict[str, Any] | None = None) -> dict[str, Any]:
    out: dict[str, Any] = {"detail": detail, "code": code}
    if fields:
        out["fields"] = fields
    return out


HTTP_MESSAGES = {
    401: "Authentification requise.", 403: "Accès refusé.", 404: "Ressource introuvable.",
    405: "Méthode non autorisée.", 429: "Trop de requêtes, réessayez dans un instant.",
}


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(_: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(_body(exc.detail, exc.code, exc.fields), status_code=exc.status_code)

    @app.exception_handler(RequestValidationError)
    async def _validation(_: Request, exc: RequestValidationError) -> JSONResponse:
        fields: dict[str, str] = {}
        for err in exc.errors():
            loc = ".".join(str(p) for p in err.get("loc", ()) if p not in ("body", "query", "path"))
            fields[loc or "requete"] = _translate(err)
        return JSONResponse(_body("Données invalides.", "validation", fields), status_code=422)

    @app.exception_handler(StarletteHTTPException)
    async def _http(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        detail = exc.detail if isinstance(exc.detail, str) and exc.detail not in ("Not Found", "Unauthorized", "Forbidden") \
            else HTTP_MESSAGES.get(exc.status_code, "Erreur.")
        return JSONResponse(_body(detail, "http"), status_code=exc.status_code, headers=getattr(exc, "headers", None))

    @app.exception_handler(Exception)
    async def _unexpected(request: Request, exc: Exception) -> JSONResponse:
        log.exception("Erreur inattendue sur %s %s", request.method, request.url.path)
        from app.modules.integrations.service import record_error  # import tardif : évite le cycle
        await record_error(request, exc)
        return JSONResponse(_body("Une erreur inattendue s'est produite. L'équipe technique est prévenue.", "interne"),
                            status_code=500)


def _translate(err: dict[str, Any]) -> str:
    kind = err.get("type", "")
    ctx = err.get("ctx") or {}
    return {
        "missing": "Champ obligatoire.",
        "string_too_short": f"Au moins {ctx.get('min_length')} caractère(s).",
        "string_too_long": f"Au plus {ctx.get('max_length')} caractère(s).",
        "greater_than_equal": f"Doit être supérieur ou égal à {ctx.get('ge')}.",
        "less_than_equal": f"Doit être inférieur ou égal à {ctx.get('le')}.",
        "greater_than": f"Doit être supérieur à {ctx.get('gt')}.",
        "int_parsing": "Nombre entier attendu.",
        "int_from_float": "Nombre entier attendu (pas de décimales).",
        "uuid_parsing": "Identifiant invalide.",
        "enum": "Valeur non autorisée.",
        "literal_error": "Valeur non autorisée.",
        "string_pattern_mismatch": "Format invalide.",
        "value_error": str(ctx.get("error", "Valeur invalide.")),
    }.get(kind, "Valeur invalide.")
