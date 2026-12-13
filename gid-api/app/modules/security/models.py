"""Module 2 · Utilisateurs, rôles et sécurité — tables de la base PAYS."""
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import (BigInteger, Boolean, CheckConstraint, Column, DateTime, ForeignKey, Identity, Integer, String,
                        Table, Text, UniqueConstraint, func)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import CountryBase, Timestamps, UUIDPk

ACTIONS = ("view", "create", "update", "validate", "export")
USER_STATUSES = ("active", "suspended", "deleted")
DEVICE_STATUSES = ("active", "locked", "wiped")

role_permission = Table(
    "role_permission", CountryBase.metadata,
    Column("role_id", ForeignKey("role.id", ondelete="CASCADE"), primary_key=True),
    Column("permission_id", ForeignKey("permission.id", ondelete="CASCADE"), primary_key=True),
)

user_role = Table(
    "user_role", CountryBase.metadata,
    Column("user_id", ForeignKey("app_user.id", ondelete="CASCADE"), primary_key=True),
    Column("role_id", ForeignKey("role.id", ondelete="CASCADE"), primary_key=True),
)


class Agency(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "agency"

    code: Mapped[str] = mapped_column(String(30), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    city: Mapped[str] = mapped_column(String(80))
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class Role(CountryBase):
    """Rôle = groupe d'utilisateurs (SEC-01) portant une matrice de droits écran × action (SEC-02)."""
    __tablename__ = "role"

    id: Mapped[int] = mapped_column(Integer, Identity(), primary_key=True)
    code: Mapped[str] = mapped_column(String(40), unique=True)
    label: Mapped[str] = mapped_column(String(80))
    sensitive: Mapped[bool] = mapped_column(Boolean, default=False, doc="Double authentification obligatoire")
    system: Mapped[bool] = mapped_column(Boolean, default=False, doc="Rôle livré, non supprimable")
    permissions: Mapped[list["Permission"]] = relationship(secondary=role_permission, lazy="selectin")


class Permission(CountryBase):
    """Droit élémentaire : un écran (ex. security.users) et une action (view, create, update, validate, export)."""
    __tablename__ = "permission"
    __table_args__ = (UniqueConstraint("screen", "action"),
                      CheckConstraint(f"action IN {ACTIONS}", name="action"))

    id: Mapped[int] = mapped_column(Integer, Identity(), primary_key=True)
    module: Mapped[str] = mapped_column(String(40), index=True)
    screen: Mapped[str] = mapped_column(String(80))
    action: Mapped[str] = mapped_column(String(10))
    label: Mapped[str] = mapped_column(String(160))

    @property
    def code(self) -> str:
        return f"{self.screen}:{self.action}"


class User(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "app_user"
    __table_args__ = (CheckConstraint(f"status IN {USER_STATUSES}", name="status"),)

    identifier: Mapped[str] = mapped_column(String(120), unique=True, doc="E-mail ou identifiant remis")
    phone: Mapped[str | None] = mapped_column(String(20), unique=True, doc="Format E.164 : +22890123456")
    email: Mapped[str | None] = mapped_column(String(160), unique=True, doc="En minuscules ; sert aussi à se connecter")
    full_name: Mapped[str] = mapped_column(String(160))
    password_hash: Mapped[str] = mapped_column(String(200))
    must_change_password: Mapped[bool] = mapped_column(Boolean, default=False)
    country_code: Mapped[str] = mapped_column(String(2))
    agency_id: Mapped[UUID | None] = mapped_column(ForeignKey("agency.id"))
    status: Mapped[str] = mapped_column(String(12), default="active")
    two_factor_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    failed_attempts: Mapped[int] = mapped_column(Integer, default=0)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    roles: Mapped[list[Role]] = relationship(secondary=user_role, lazy="selectin")
    scopes: Mapped[list["UserScope"]] = relationship(lazy="selectin", cascade="all, delete-orphan")


class UserScope(CountryBase):
    """Périmètre (SEC-03) : agences accessibles. Sans ligne : agence de rattachement seulement ;
    ligne avec agency_id NULL : toutes les agences du pays."""
    __tablename__ = "user_scope"
    __table_args__ = (UniqueConstraint("user_id", "agency_id"),)

    id: Mapped[int] = mapped_column(Integer, Identity(), primary_key=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="CASCADE"), index=True)
    agency_id: Mapped[UUID | None] = mapped_column(ForeignKey("agency.id", ondelete="CASCADE"))


class RefreshToken(UUIDPk, CountryBase):
    """Jeton de rafraîchissement tournant : chaque usage le remplace ; réutiliser un ancien révoque la famille."""
    __tablename__ = "refresh_token"

    user_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    family_id: Mapped[UUID] = mapped_column(index=True)
    device_id: Mapped[str | None] = mapped_column(String(120))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class OtpChallenge(UUIDPk, CountryBase):
    """Code à usage unique (2FA, réinitialisation) : haché, 10 minutes, tentatives limitées."""
    __tablename__ = "otp_challenge"

    user_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="CASCADE"), index=True)
    purpose: Mapped[str] = mapped_column(String(20))
    code_hash: Mapped[str] = mapped_column(String(64))
    device_id: Mapped[str | None] = mapped_column(String(120))
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    consumed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Device(UUIDPk, Timestamps, CountryBase):
    """Appareil enregistré (SEC-05). Verrouillé ou effacé : plus aucune requête ni synchronisation."""
    __tablename__ = "device"
    __table_args__ = (UniqueConstraint("fingerprint"), CheckConstraint(f"status IN {DEVICE_STATUSES}", name="status"))

    user_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id", ondelete="CASCADE"), index=True)
    fingerprint: Mapped[str] = mapped_column(String(120), doc="Identifiant stable généré par l'application")
    label: Mapped[str] = mapped_column(String(120))
    platform: Mapped[str | None] = mapped_column(String(60))
    status: Mapped[str] = mapped_column(String(10), default="active")
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    wipe_requested_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class RecycleBinItem(UUIDPk, CountryBase):
    """Corbeille (SEC-07) : instantané de l'objet supprimé, restaurable."""
    __tablename__ = "recycle_bin"

    object_type: Mapped[str] = mapped_column(String(80), index=True)
    object_id: Mapped[str] = mapped_column(String(80))
    label: Mapped[str] = mapped_column(String(200))
    snapshot: Mapped[dict[str, Any]] = mapped_column(JSONB)
    deleted_by: Mapped[UUID | None]
    deleted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    reason: Mapped[str | None] = mapped_column(Text)
    restored_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    restored_by: Mapped[UUID | None]


class BackupRun(CountryBase):
    """Sauvegarde (SEC-08) : fichier produit et résultat du test de restauration."""
    __tablename__ = "backup_run"

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(12), default="running")
    file_path: Mapped[str | None] = mapped_column(String(300))
    size_bytes: Mapped[int | None] = mapped_column(BigInteger)
    restore_tested: Mapped[bool] = mapped_column(Boolean, default=False)
    restore_ok: Mapped[bool | None] = mapped_column(Boolean)
    message: Mapped[str | None] = mapped_column(Text)


class AppSetting(CountryBase):
    """Paramètre d'application du pays (clé → valeur JSON), ex. « appearance » : couleurs de l'interface."""
    __tablename__ = "app_setting"

    key: Mapped[str] = mapped_column(String(60), primary_key=True)
    value: Mapped[dict[str, Any]] = mapped_column(JSONB)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    updated_by: Mapped[UUID | None] = mapped_column()
