"""Module 6 · Recensement et carnet client — tables de la base PAYS."""
from datetime import date, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import CountryBase, Timestamps, UUIDPk

CLIENT_STATUSES = (
    "local",
    "synchronise",
    "a_valider",
    "actif",
    "rejete",
    "doublon",
    "archive",
)
CONSENT_TYPES = ("biometrie", "donnees", "geoloc")
CARD_STATUSES = ("active", "suspendue", "perdue")
DUPLICATE_CRITERES = ("telephone", "piece", "empreinte", "gps")
DUPLICATE_STATUSES = ("ouverte", "confirmee", "ecartee")
SCORE_COLORS = ("vert", "bleu", "rouge")


class Territory(UUIDPk, Timestamps, CountryBase):
    """Territoire géographique (pays, région, ville, quartier, zone)."""
    __tablename__ = "territory"

    code: Mapped[str] = mapped_column(String(30), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    parent_id: Mapped[UUID | None] = mapped_column(ForeignKey("territory.id"))
    type: Mapped[str | None] = mapped_column(String(20))
    agency_id: Mapped[UUID | None] = mapped_column(ForeignKey("agency.id"))

    parent: Mapped["Territory"] = relationship("Territory", remote_side=[parent_id])


class Client(UUIDPk, Timestamps, CountryBase):
    """Client recencé (CLI-01)."""
    __tablename__ = "client"
    __table_args__ = (
        CheckConstraint(f"status IN {CLIENT_STATUSES}", name="client_status"),
    )

    code: Mapped[str] = mapped_column(String(30), unique=True)
    first_name: Mapped[str] = mapped_column(String(120))
    last_name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(30))
    phone_normalized: Mapped[str] = mapped_column(String(30), index=True)
    piece_type: Mapped[str | None] = mapped_column(String(50))
    piece_number: Mapped[str | None] = mapped_column(String(100))
    piece_number_normalized: Mapped[str | None] = mapped_column(String(100), index=True)
    birth_date: Mapped[date | None] = mapped_column()
    address: Mapped[str | None] = mapped_column(Text)
    territory_id: Mapped[UUID | None] = mapped_column(ForeignKey("territory.id"))
    gps: Mapped[str | None] = mapped_column(String(100))  # Stocké comme "lat,lon"
    photo: Mapped[str | None] = mapped_column(String(500))  # Chemin via interface stockage
    status: Mapped[str] = mapped_column(String(20), default="local")
    commercial_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id"))
    agency_id: Mapped[UUID] = mapped_column(ForeignKey("agency.id"))
    duplicate_of_id: Mapped[UUID | None] = mapped_column(ForeignKey("client.id"))
    created_offline: Mapped[bool] = mapped_column(Boolean, default=False)
    client_op_id: Mapped[UUID | None] = mapped_column(unique=True)
    validated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    territory: Mapped[Territory] = relationship("Territory")
    consent: Mapped["ClientConsent"] = relationship("ClientConsent", back_populates="client", uselist=False)
    biometric: Mapped["ClientBiometric"] = relationship("ClientBiometric", back_populates="client", uselist=False)
    card: Mapped["ClientCard"] = relationship("ClientCard", back_populates="client", uselist=False)
    needs: Mapped[list["ClientNeed"]] = relationship("ClientNeed", back_populates="client", lazy="selectin")
    validations: Mapped[list["CensusValidation"]] = relationship("CensusValidation", back_populates="client", lazy="selectin")
    duplicate_of: Mapped["Client"] = relationship("Client", remote_side=[duplicate_of_id])
    duplicates: Mapped[list["Client"]] = relationship("Client", remote_side=[duplicate_of_id])
    ledger_entries: Mapped[list["ClientLedgerEntry"]] = relationship("ClientLedgerEntry", back_populates="client", lazy="selectin")
    regularity_score: Mapped["RegularityScore"] = relationship("RegularityScore", back_populates="client", uselist=False)


class ClientConsent(UUIDPk, Timestamps, CountryBase):
    """Consentement (données, biométrie, géolocalisation)."""
    __tablename__ = "client_consent"
    __table_args__ = (CheckConstraint(f"type IN {CONSENT_TYPES}", name="consent_type"),)

    client_id: Mapped[UUID] = mapped_column(ForeignKey("client.id"))
    type: Mapped[str] = mapped_column(String(20))
    text_version: Mapped[str] = mapped_column(String(50))
    consented: Mapped[bool] = mapped_column(Boolean, default=False)
    consented_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    signature: Mapped[str | None] = mapped_column(Text)  # Base64 ou chemin

    client: Mapped[Client] = relationship("Client", back_populates="consent")
    biometric: Mapped["ClientBiometric"] = relationship("ClientBiometric", back_populates="consent", uselist=False)


class ClientBiometric(UUIDPk, Timestamps, CountryBase):
    """Empreinte biométrique chiffrée (CLI-02)."""
    __tablename__ = "client_biometric"

    client_id: Mapped[UUID] = mapped_column(ForeignKey("client.id"), unique=True)
    encrypted_model: Mapped[bytes] = mapped_column()
    algorithm: Mapped[str | None] = mapped_column(String(50))
    version: Mapped[int] = mapped_column(Integer, default=1)
    consent_id: Mapped[UUID] = mapped_column(ForeignKey("client_consent.id"))
    created_at: Mapped[datetime] = mapped_column()

    consent: Mapped[ClientConsent] = relationship("ClientConsent", back_populates="biometric")
    client: Mapped[Client] = relationship("Client", back_populates="biometric")


class ClientCard(UUIDPk, Timestamps, CountryBase):
    """Carte client avec code et QR (CLI-08)."""
    __tablename__ = "client_card"
    __table_args__ = (CheckConstraint(f"status IN {CARD_STATUSES}", name="card_status"),)

    client_id: Mapped[UUID] = mapped_column(ForeignKey("client.id"), unique=True)
    code: Mapped[str] = mapped_column(String(30), unique=True)
    qr: Mapped[str] = mapped_column(String(200), unique=True)
    issued_at: Mapped[date | None] = mapped_column()
    status: Mapped[str] = mapped_column(String(20), default="active")

    client: Mapped[Client] = relationship("Client", back_populates="card")


class ClientNeed(UUIDPk, Timestamps, CountryBase):
    """Besoin du client (catégorie, article type, budget estimé)."""
    __tablename__ = "client_need"

    client_id: Mapped[UUID] = mapped_column(ForeignKey("client.id"))
    category: Mapped[str | None] = mapped_column(String(50))
    article_type_code: Mapped[str | None] = mapped_column(String(50))
    estimated_budget: Mapped[int | None] = mapped_column()  # En FCFA (entier)
    situation: Mapped[str | None] = mapped_column(Text)
    comment: Mapped[str | None] = mapped_column(Text)

    client: Mapped[Client] = relationship("Client", back_populates="needs")


class CensusValidation(UUIDPk, CountryBase):
    """Décision de validation/rejet d'une fiche de recensement (CLI-05)."""
    __tablename__ = "census_validation"

    client_id: Mapped[UUID] = mapped_column(ForeignKey("client.id"))
    validator_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id"))
    decision: Mapped[str] = mapped_column(String(20))  # "valide" ou "rejete"
    reason: Mapped[str | None] = mapped_column(Text)
    decided_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    client: Mapped[Client] = relationship("Client", back_populates="validations")


class CensusTarget(UUIDPk, Timestamps, CountryBase):
    """Objectif journalier de recensement d'un commercial (CLI-07)."""
    __tablename__ = "census_target"
    __table_args__ = (UniqueConstraint("commercial_id", "day"),)

    commercial_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id"))
    day: Mapped[date] = mapped_column()
    target: Mapped[int] = mapped_column()
    achieved: Mapped[int] = mapped_column(Integer, default=0)


class CounterVisit(UUIDPk, Timestamps, CountryBase):
    """Contre-visite de contrôle qualité (CLI-06)."""
    __tablename__ = "counter_visit"

    client_id: Mapped[UUID] = mapped_column(ForeignKey("client.id"))
    supervisor_id: Mapped[UUID] = mapped_column(ForeignKey("app_user.id"))
    drawn_at: Mapped[datetime] = mapped_column()
    compliant: Mapped[bool] = mapped_column(Boolean, default=False)
    discrepancies: Mapped[dict[str, Any] | None] = mapped_column(JSONB)


class DuplicateAlert(UUIDPk, Timestamps, CountryBase):
    """Alerte de doublon potentiel (CLI-03, CLI-04)."""
    __tablename__ = "duplicate_alert"
    __table_args__ = (CheckConstraint(f"criteria IN {DUPLICATE_CRITERES}", name="duplicate_criteria"),
                      CheckConstraint(f"status IN {DUPLICATE_STATUSES}", name="duplicate_status"),)

    client_id: Mapped[UUID] = mapped_column(ForeignKey("client.id"))
    existing_client_id: Mapped[UUID] = mapped_column(ForeignKey("client.id"))
    criteria: Mapped[str] = mapped_column(String(20))
    score: Mapped[float | None] = mapped_column(Numeric(5, 2))
    status: Mapped[str] = mapped_column(String(20), default="ouverte")


class RegularityScore(UUIDPk, Timestamps, CountryBase):
    """Score de régularité (vert, bleu, rouge) du client (CLI-13)."""
    __tablename__ = "regularity_score"
    __table_args__ = (CheckConstraint(f"color IN {SCORE_COLORS}", name="score_color"),)

    client_id: Mapped[UUID] = mapped_column(ForeignKey("client.id"), unique=True)
    color: Mapped[str] = mapped_column(String(10))
    delays_30d: Mapped[int] = mapped_column(Integer, default=0)
    calculated_at: Mapped[datetime] = mapped_column()

    client: Mapped[Client] = relationship("Client", back_populates="regularity_score")


class ClientImportBatch(UUIDPk, Timestamps, CountryBase):
    """Lot d'import Excel (CLI-12)."""
    __tablename__ = "client_import_batch"

    file_path: Mapped[str] = mapped_column(String(500))
    rows: Mapped[int] = mapped_column(Integer)
    errors: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    status: Mapped[str] = mapped_column(String(20), default="en_cours")
    imported_by: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id"))


class ClientLedgerEntry(UUIDPk, CountryBase):
    """Ligne du carnet client (CLI-09, CLI-10). Table en ajout seul."""
    __tablename__ = "client_ledger_entry"

    client_id: Mapped[UUID] = mapped_column(ForeignKey("client.id"))
    sale_id: Mapped[UUID | None] = mapped_column()  # Ajouté par module VTE
    installment_id: Mapped[UUID | None] = mapped_column()  # Ajouté par module VTE
    payment_id: Mapped[UUID | None] = mapped_column()  # Ajouté par module ENC
    type: Mapped[str] = mapped_column(String(20))  # "vente", "echeance", "versement", "penalite", "remise", "correction"
    amount: Mapped[int] = mapped_column()  # En FCFA (entier)
    balance_after: Mapped[int] = mapped_column()
    date: Mapped[datetime] = mapped_column()

    client: Mapped[Client] = relationship("Client", back_populates="ledger_entries")
