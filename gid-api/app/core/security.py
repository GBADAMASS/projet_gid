"""Hachage (Argon2), jetons d'accès JWT courts, jetons de rafraîchissement opaques et signatures HMAC."""
import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any

import base64

import jwt
from cryptography.fernet import Fernet, InvalidToken
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from app.core.config import get_settings
from app.core.errors import Unauthorized

_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerificationError, InvalidHashError):
        return False


def sha256(value: str | bytes) -> str:
    data = value.encode() if isinstance(value, str) else value
    return hashlib.sha256(data).hexdigest()


def random_token(nbytes: int = 32) -> str:
    return secrets.token_urlsafe(nbytes)


def random_digits(length: int = 6) -> str:
    return "".join(secrets.choice("0123456789") for _ in range(length))


def create_access_token(*, user_id: str, country: str, roles: list[str], agency_id: str | None,
                        device_id: str | None = None) -> tuple[str, int]:
    settings = get_settings()
    ttl = settings.access_token_minutes * 60
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": user_id, "cty": country, "roles": roles, "agc": agency_id, "dev": device_id,
        "typ": "access", "iat": now, "exp": now + timedelta(seconds=ttl),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm), ttl


def decode_access_token(token: str) -> dict[str, Any]:
    settings = get_settings()
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
    except jwt.ExpiredSignatureError as exc:
        raise Unauthorized("Session expirée, reconnectez-vous.", code="jeton_expire") from exc
    except jwt.PyJWTError as exc:
        raise Unauthorized("Jeton invalide.", code="jeton_invalide") from exc
    if payload.get("typ") != "access":
        raise Unauthorized("Jeton invalide.", code="jeton_invalide")
    return payload


def new_refresh_token(country: str) -> str:
    """Jeton opaque préfixé du pays : il désigne la base où il est enregistré (haché)."""
    return f"{country}.{random_token(48)}"


def refresh_token_country(token: str) -> str:
    country, _, rest = token.partition(".")
    if not rest:
        raise Unauthorized("Jeton de rafraîchissement invalide.", code="jeton_invalide")
    return country.upper()


def hmac_signature(secret: str, body: bytes, timestamp: int) -> str:
    mac = hmac.new(secret.encode(), f"{timestamp}.".encode() + body, hashlib.sha256).hexdigest()
    return f"t={timestamp},v1={mac}"


def verify_hmac_signature(secret: str, body: bytes, header: str, *, tolerance_s: int = 300,
                          now: int | None = None) -> bool:
    """Vérification côté récepteur d'un webhook GID (utilisable telle quelle par les applications greffées)."""
    try:
        parts = dict(p.split("=", 1) for p in header.split(","))
        ts = int(parts["t"])
    except (ValueError, KeyError):
        return False
    current = now if now is not None else int(datetime.now(UTC).timestamp())
    if abs(current - ts) > tolerance_s:
        return False
    expected = hmac_signature(secret, body, ts)
    return hmac.compare_digest(expected, header)


def sign_payload(data: bytes) -> str:
    return hmac.new(get_settings().config_signing_key.encode(), data, hashlib.sha256).hexdigest()


# ── Chiffrement au repos des secrets récupérables (ex. secret HMAC d'un webhook) ──────────
# Fernet = AES-128-CBC + HMAC-SHA256. La clé dérive de SECRETS_KEY : changer celle-ci rend les secrets illisibles.
ENC_PREFIX = "enc1:"


def _fernet() -> Fernet:
    digest = hashlib.sha256(get_settings().secrets_key.encode()).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt_secret(plain: str) -> str:
    return ENC_PREFIX + _fernet().encrypt(plain.encode()).decode()


def decrypt_secret(stored: str) -> str:
    """Accepte aussi une valeur en clair (rangée avant le chiffrement)."""
    if not stored.startswith(ENC_PREFIX):
        return stored
    try:
        return _fernet().decrypt(stored[len(ENC_PREFIX):].encode()).decode()
    except InvalidToken as exc:
        raise RuntimeError("Secret illisible : SECRETS_KEY a changé depuis son chiffrement.") from exc
