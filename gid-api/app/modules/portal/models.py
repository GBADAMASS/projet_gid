"""Module ESP · Espace client — 5 tables de la base PAYS."""
from datetime import date, datetime
from uuid import UUID

from sqlalchemy import Boolean, CheckConstraint, Date, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import CountryBase, Timestamps, UUIDPk

CLIENT_ACCOUNT_STATUSES = ("en_attente", "actif", "bloque")
INTEREST_STATUSES = ("nouveau", "traite")


class ClientAccount(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "client_account"
    __table_args__ = (CheckConstraint(f"status IN {CLIENT_ACCOUNT_STATUSES}", name="status"),)

    client_id: Mapped[UUID | None] = mapped_column(unique=True, doc="Référence client terrain (module CLI)")
    user_id: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"), unique=True)
    phone: Mapped[str] = mapped_column(String(24), unique=True)
    password_hash: Mapped[str | None] = mapped_column(String(200))
    status: Mapped[str] = mapped_column(String(16), default="en_attente")
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ClientOtpChallenge(UUIDPk, Timestamps, CountryBase):
    """Défi OTP d'inscription client (table distincte de `otp_challenge` du socle 2FA)."""
    __tablename__ = "client_otp_challenge"

    phone: Mapped[str] = mapped_column(String(24), index=True)
    channel: Mapped[str] = mapped_column(String(12), default="sms")
    code_hash: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    used: Mapped[bool] = mapped_column(Boolean, default=False)


class NotificationPreference(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "notification_preference"

    client_id: Mapped[UUID] = mapped_column(unique=True)
    preferred_channel: Mapped[str | None] = mapped_column(String(16))
    sms: Mapped[bool] = mapped_column(Boolean, default=True)
    whatsapp: Mapped[bool] = mapped_column(Boolean, default=True)
    email: Mapped[bool] = mapped_column(Boolean, default=False)


class Interest(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "interest"
    __table_args__ = (CheckConstraint(f"status IN {INTEREST_STATUSES}", name="status"),)

    client_id: Mapped[UUID] = mapped_column(index=True)
    article_id: Mapped[UUID] = mapped_column(ForeignKey("article.id", ondelete="CASCADE"), index=True)
    message: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(16), default="nouveau")
    commercial_id: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"), index=True)


class MonthlyStatement(UUIDPk, Timestamps, CountryBase):
    __tablename__ = "monthly_statement"
    __table_args__ = (UniqueConstraint("client_id", "month", name="uq_monthly_statement_client_month"),)

    client_id: Mapped[UUID] = mapped_column(index=True)
    month: Mapped[date] = mapped_column(Date)
    file_path: Mapped[str] = mapped_column(String(300))
    generated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
