from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import EmailStr, Field, field_validator

from app.core.schemas import Schema


class LoginIn(Schema):
    """Identifiant = téléphone (+228…), adresse e-mail ou identifiant remis par l'administration.
    `phone` est accepté pour compatibilité avec le front actuel."""
    identifier: str | None = Field(None, max_length=120)
    phone: str | None = Field(None, max_length=30)
    password: str = Field(min_length=1, max_length=200)
    country: str | None = Field(None, pattern="^[A-Z]{2}$")
    device_id: str | None = Field(None, max_length=120)

    @property
    def login(self) -> str:
        return (self.identifier or self.phone or "").strip()


class UserOut(Schema):
    """Format attendu par le front (types/domain.ts · User) + rôles détaillés."""
    id: UUID
    full_name: str
    phone: str | None
    email: str | None = None
    identifier: str
    role: str
    roles: list[str]
    country: str
    agency_id: UUID | None
    must_change_password: bool = False


class TokenOut(Schema):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    token: str = Field(description="Alias de access_token (compatibilité front)")
    user: UserOut


class TwoFactorRequired(Schema):
    two_factor_required: Literal[True] = True
    challenge_id: UUID
    country: str
    channel: str
    dev_code: str | None = Field(None, description="Code affiché seulement en développement (NOTIFY_DRIVER=log)")


class TwoFactorIn(Schema):
    challenge_id: UUID
    country: str = Field(pattern="^[A-Z]{2}$")
    code: str = Field(min_length=6, max_length=6, pattern="^[0-9]{6}$")
    device_id: str | None = None


class RefreshIn(Schema):
    refresh_token: str


class LogoutIn(Schema):
    refresh_token: str | None = None


class PasswordChangeIn(Schema):
    current_password: str
    new_password: str = Field(min_length=10, max_length=200)

    @field_validator("new_password")
    @classmethod
    def strong(cls, v: str) -> str:
        classes = [any(c.islower() for c in v), any(c.isupper() for c in v), any(c.isdigit() for c in v),
                   any(not c.isalnum() for c in v)]
        if sum(classes) < 3:
            raise ValueError("Au moins 10 caractères et trois types parmi : minuscules, majuscules, chiffres, symboles.")
        return v


class MeOut(Schema):
    user: UserOut
    permissions: list[str]


# ── Utilisateurs ───────────────────────────────────────────────────────────────────────

class UserListItem(Schema):
    id: UUID
    identifier: str
    phone: str | None
    email: str | None
    full_name: str
    status: str
    role: str = Field(description="Rôle principal au format du front")
    roles: list[str]
    country: str
    agency_id: UUID | None
    two_factor_enabled: bool
    locked: bool = Field(description="Verrouillé après trop d'échecs de connexion")
    last_login_at: datetime | None


class AgencyOut(Schema):
    id: UUID
    code: str
    name: str
    city: str
    country: str
    active: bool


class UserCreate(Schema):
    identifier: str = Field(min_length=3, max_length=120)
    phone: str | None = Field(None, pattern=r"^\+[0-9]{8,15}$")
    email: EmailStr | None = None
    full_name: str = Field(min_length=2, max_length=160)
    roles: list[str] = Field(min_length=1)
    agency_id: UUID | None = None
    all_agencies: bool = False
    agency_ids: list[UUID] = []
    password: str | None = Field(None, min_length=10, description="Vide : mot de passe provisoire généré")
    two_factor_enabled: bool = False


class UserCreated(Schema):
    user: UserListItem
    temporary_password: str | None = Field(None, description="Affiché une seule fois")


class UserUpdate(Schema):
    full_name: str | None = Field(None, min_length=2, max_length=160)
    phone: str | None = Field(None, pattern=r"^\+[0-9]{8,15}$")
    email: EmailStr | None = None
    roles: list[str] | None = None
    agency_id: UUID | None = None
    all_agencies: bool | None = None
    agency_ids: list[UUID] | None = None
    status: Literal["active", "suspended"] | None = None
    two_factor_enabled: bool | None = None
    unlock: bool = Field(False, description="Lever le verrouillage dû aux échecs de connexion")
    reason: str | None = Field(None, description="Obligatoire pour un changement de rôles ou de statut")


# ── Rôles et droits ────────────────────────────────────────────────────────────────────

class PermissionOut(Schema):
    code: str
    module: str
    screen: str
    action: str
    label: str


class RoleOut(Schema):
    id: int
    code: str
    label: str
    sensitive: bool
    system: bool
    permissions: list[str]


class RoleCreate(Schema):
    code: str = Field(pattern="^[a-z][a-z0-9_]{1,39}$")
    label: str = Field(min_length=2, max_length=80)
    sensitive: bool = False
    permissions: list[str] = []


class RolePermissionsIn(Schema):
    permissions: list[str]
    reason: str = Field(min_length=3)


# ── Appareils, audit, corbeille, sauvegardes ───────────────────────────────────────────

class DeviceRegister(Schema):
    fingerprint: str = Field(min_length=8, max_length=120)
    label: str = Field(min_length=1, max_length=120)
    platform: str | None = Field(None, max_length=60)


class DeviceOut(Schema):
    id: UUID
    user_id: UUID
    user_label: str | None = None
    fingerprint: str
    label: str
    platform: str | None
    status: str
    last_seen_at: datetime | None
    wipe_requested_at: datetime | None
    created_at: datetime


class AuditOut(Schema):
    seq: int
    occurred_at: datetime
    user_id: UUID | None
    user_label: str | None
    device_id: str | None
    action: str
    object_type: str
    object_id: str | None
    before: dict[str, Any] | None
    after: dict[str, Any] | None
    reason: str | None
    hash: str


class ChainOut(Schema):
    ok: bool
    checked: int
    broken_at: int | None
    message: str


class RecycleOut(Schema):
    id: UUID
    object_type: str
    object_id: str
    label: str
    deleted_by: UUID | None
    deleted_at: datetime
    reason: str | None
    restored_at: datetime | None


class BackupOut(Schema):
    id: int
    started_at: datetime
    finished_at: datetime | None
    status: str
    file_path: str | None
    size_bytes: int | None
    restore_tested: bool
    restore_ok: bool | None
    message: str | None


# ── Paramètres d'apparence ─────────────────────────────────────────────────────────────

HEX_COLOR = r"^#[0-9A-Fa-f]{6}$"


class AppearanceColors(Schema):
    brand: str = Field(pattern=HEX_COLOR, description="Couleur institutionnelle")
    action: str = Field(pattern=HEX_COLOR, description="Boutons et liens")
    accent: str = Field(pattern=HEX_COLOR, description="Mises en valeur")
    signal: str = Field(pattern=HEX_COLOR, description="Pastilles et rappels de marque")


class AppearanceOut(Schema):
    country: str
    colors: AppearanceColors | None = Field(None, description="Vide : couleurs GID par défaut")
    updated_at: datetime | None = None
