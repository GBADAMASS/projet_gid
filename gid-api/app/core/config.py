"""Configuration par variables d'environnement (aucun secret dans le code)."""
from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "development"

    db_host: str = "localhost"
    db_port: int = 5433
    db_user: str = "gid"
    db_password: str = "gid"
    db_prefix: str = "gid"
    # Code ISO du pays : suffixe de sa base. Exemple : TG:togo,NE:niger,ML:mali
    countries_raw: str = Field("TG:togo,NE:niger,ML:mali", alias="COUNTRIES")

    redis_url: str = "redis://localhost:6380/0"

    jwt_secret: str = "change-me-dev-only-jwt-secret-32-chars-min"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 15
    refresh_token_days: int = 14
    config_signing_key: str = "change-me-dev-only-config-signing-key"
    # Chiffrement au repos des secrets récupérables (secrets HMAC des webhooks)
    secrets_key: str = "change-me-dev-only-secrets-encryption-key"

    login_max_attempts: int = 5
    login_lock_minutes: int = 15
    enforce_2fa: bool = False
    otp_minutes: int = 10
    # log : aucun envoi (code renvoyé en développement) · providers : SMS / WhatsApp / e-mail configurés ci-dessous
    notify_driver: str = "log"
    sms_http_url: str = ""          # passerelle SMS HTTP : POST JSON {to, from, text}, en-tête Bearer
    sms_http_token: str = ""
    sms_from: str = "GID"
    whatsapp_phone_number_id: str = ""  # WhatsApp Business Cloud API (Meta)
    whatsapp_token: str = ""
    whatsapp_api_url: str = "https://graph.facebook.com/v20.0"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "GID <no-reply@gid.local>"
    smtp_starttls: bool = True

    # Appareils autorisés (SEC-05) : rôles terrain liés à leurs téléphones enregistrés
    enforce_devices: bool = False
    device_roles_raw: str = Field("agent,commercial,livreur,agent_recouvrement", alias="DEVICE_ROLES")
    max_devices_per_user: int = 1

    cors_origins: str = "http://localhost:5173"
    backup_dir: str = "/srv/backups"
    # Module BLK : « mock » = réseau simulé déterministe (dev) · autre valeur = réseau privé du pays
    blockchain_driver: str = "mock"
    blockchain_url: str = ""
    backup_retention_days: int = 30   # au-delà, les fichiers sont supprimés…
    backup_keep_min: int = 3          # …sauf les N plus récents de chaque base, quoi qu'il arrive

    # Secret HMAC pour webhooks Mobile Money
    webhook_mm_secret: str = Field("change-me-dev-only-webhook-mm-secret-64-chars-min", env="WEBHOOK_MM_SECRET")

    @property
    def device_roles(self) -> set[str]:
        return {r.strip() for r in self.device_roles_raw.split(",") if r.strip()}

    def production_problems(self) -> list[str]:
        """Réglages interdits en production (clés de développement, 2FA coupée…)."""
        if self.app_env != "production":
            return []
        out = [name for name in ("jwt_secret", "config_signing_key", "secrets_key", "webhook_mm_secret")
               if getattr(self, name).startswith("change-me") or len(getattr(self, name)) < 32]
        if not self.enforce_2fa:
            out.append("enforce_2fa")
        if self.notify_driver == "log":
            out.append("notify_driver")
        return out

    @property
    def countries(self) -> dict[str, str]:
        """{'TG': 'togo', ...}"""
        out: dict[str, str] = {}
        for part in self.countries_raw.split(","):
            code, _, name = part.strip().partition(":")
            if code and name:
                out[code.upper()] = name.lower()
        return out

    def database_name(self, key: str) -> str:
        """key = 'central' ou un code pays ('TG')."""
        if key == "central":
            return f"{self.db_prefix}_central"
        return f"{self.db_prefix}_{self.countries[key]}"

    def database_url(self, key: str, *, sync: bool = False) -> str:
        driver = "postgresql+psycopg" if sync else "postgresql+asyncpg"
        return (f"{driver}://{self.db_user}:{self.db_password}@{self.db_host}:{self.db_port}/"
                f"{self.database_name(key)}")

    @property
    def is_dev(self) -> bool:
        return self.app_env in {"development", "test"}


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
