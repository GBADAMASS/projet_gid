"""Module 1 · Centre de configuration central — tables de la base CENTRALE.

Rappel : cette base ne contient AUCUNE donnée opérationnelle (client, vente, versement, stock).
Un test vérifie automatiquement le schéma (tests/test_central.py).
"""
from datetime import date, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import (BigInteger, Boolean, CheckConstraint, Date, DateTime, ForeignKey, Identity, Integer, String,
                        Text, UniqueConstraint, func)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import CentralBase, Timestamps, UUIDPk

ARTICLE_CATEGORIES = ("terrain", "vehicule", "bien_durable", "bien_courant")
FIELD_TYPES = ("text", "number", "amount", "date", "boolean", "select", "geo", "file")
FREQUENCIES = ("daily", "weekly", "biweekly", "monthly")
MODULES = (
    "central", "security", "integrations", "catalog", "stock", "census", "sales", "payments", "cash",
    "supervision", "portal", "collections", "accounting", "hr", "blockchain",
)


class Currency(CentralBase):
    __tablename__ = "currency"

    code: Mapped[str] = mapped_column(String(3), primary_key=True)
    name: Mapped[str] = mapped_column(String(60))
    minor_units: Mapped[int] = mapped_column(Integer, default=0, doc="0 pour le FCFA (pas de décimales)")


class Country(Timestamps, CentralBase):
    __tablename__ = "country"

    code: Mapped[str] = mapped_column(String(2), primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    dial_code: Mapped[str] = mapped_column(String(6))
    currency_code: Mapped[str] = mapped_column(ForeignKey("currency.code"))
    timezone: Mapped[str] = mapped_column(String(40))
    hosting: Mapped[str] = mapped_column(String(120), doc="Lieu d'hébergement de la base du pays")
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class Company(UUIDPk, Timestamps, CentralBase):
    __tablename__ = "company"

    country_code: Mapped[str] = mapped_column(ForeignKey("country.code"), index=True)
    name: Mapped[str] = mapped_column(String(160))
    legal_id: Mapped[str | None] = mapped_column(String(60), doc="RCCM / NIF")
    address: Mapped[str | None] = mapped_column(Text)


class ModuleActivation(CentralBase):
    __tablename__ = "module_activation"
    __table_args__ = (UniqueConstraint("country_code", "module"),)

    id: Mapped[int] = mapped_column(Integer, Identity(), primary_key=True)
    country_code: Mapped[str] = mapped_column(ForeignKey("country.code"))
    module: Mapped[str] = mapped_column(String(40))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    since: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ArticleType(UUIDPk, Timestamps, CentralBase):
    """Modèle de catalogue : un type d'article et ses champs (CFG-03), créés sans développement."""
    __tablename__ = "article_type"
    __table_args__ = (CheckConstraint(f"category IN {ARTICLE_CATEGORIES}", name="category"),)

    code: Mapped[str] = mapped_column(String(40), unique=True)
    label: Mapped[str] = mapped_column(String(120))
    category: Mapped[str] = mapped_column(String(20))
    unique_item: Mapped[bool] = mapped_column(Boolean, default=False, doc="Article unique (terrain, véhicule)")
    transferable: Mapped[bool] = mapped_column(Boolean, default=True, doc="Un terrain ne se transfère pas")
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    fields: Mapped[list["ArticleField"]] = relationship(lazy="selectin", cascade="all, delete-orphan",
                                                        order_by="ArticleField.position")


class ArticleField(UUIDPk, CentralBase):
    __tablename__ = "article_field"
    __table_args__ = (UniqueConstraint("article_type_id", "key"),
                      CheckConstraint(f"field_type IN {FIELD_TYPES}", name="field_type"))

    article_type_id: Mapped[UUID] = mapped_column(ForeignKey("article_type.id", ondelete="CASCADE"))
    key: Mapped[str] = mapped_column(String(60))
    label: Mapped[str] = mapped_column(String(120))
    field_type: Mapped[str] = mapped_column(String(10))
    required: Mapped[bool] = mapped_column(Boolean, default=False)
    options: Mapped[list[str] | None] = mapped_column(JSONB, doc="Valeurs possibles d'un champ « select »")
    position: Mapped[int] = mapped_column(Integer, default=0)


class PaymentPlan(UUIDPk, CentralBase):
    """Grille d'échelonnement (CFG-04) par type d'article, pays et tranche de prix.

    VERSIONNÉE : modifier un plan crée une nouvelle version (valid_from) et clôt l'ancienne (valid_to).
    Une vente copie le plan qu'elle utilise : un contrat signé ne change jamais.
    """
    __tablename__ = "payment_plan"
    __table_args__ = (
        CheckConstraint("price_min >= 0 AND price_max > price_min", name="tranche"),
        CheckConstraint(f"frequency IN {FREQUENCIES}", name="frequency"),
    )

    plan_key: Mapped[UUID] = mapped_column(index=True, doc="Identifiant stable à travers les versions")
    version: Mapped[int] = mapped_column(Integer, default=1)
    article_type_id: Mapped[UUID] = mapped_column(ForeignKey("article_type.id"), index=True)
    country_code: Mapped[str] = mapped_column(ForeignKey("country.code"), index=True)
    label: Mapped[str] = mapped_column(String(120))
    currency: Mapped[str] = mapped_column(ForeignKey("currency.code"))
    price_min: Mapped[int] = mapped_column(BigInteger)
    price_max: Mapped[int] = mapped_column(BigInteger, doc="Borne exclue : la tranche est [min, max[")
    min_down_payment_bp: Mapped[int] = mapped_column(Integer, doc="Apport minimum en points de base")
    durations: Mapped[list[int]] = mapped_column(JSONB, doc="Durées proposées, en nombre de termes")
    frequency: Mapped[str] = mapped_column(String(10))
    fees_bp: Mapped[int] = mapped_column(Integer, default=0)
    late_penalty_bp: Mapped[int] = mapped_column(Integer, default=0)
    valid_from: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    valid_to: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_by: Mapped[UUID | None]


class Threshold(UUIDPk, Timestamps, CentralBase):
    """Seuils (CFG-06) : plafond d'espèces, remise maximale, seuil de validation direction, ajustement de stock…"""
    __tablename__ = "threshold"
    __table_args__ = (UniqueConstraint("key", "country_code", "article_type_id"),)

    key: Mapped[str] = mapped_column(String(60))
    country_code: Mapped[str] = mapped_column(ForeignKey("country.code"))
    article_type_id: Mapped[UUID | None] = mapped_column(ForeignKey("article_type.id"))
    value: Mapped[int] = mapped_column(BigInteger, doc="Montant (FCFA) ou points de base selon `unit`")
    unit: Mapped[str] = mapped_column(String(10), doc="amount | bp | count | days")
    label: Mapped[str] = mapped_column(String(160))


class DocumentTemplate(UUIDPk, Timestamps, CentralBase):
    """Modèles de documents, reçus et notifications (CFG-05). Variables : {{ client_nom }}…"""
    __tablename__ = "document_template"
    __table_args__ = (UniqueConstraint("code", "country_code", "channel"),)

    code: Mapped[str] = mapped_column(String(60))
    country_code: Mapped[str | None] = mapped_column(ForeignKey("country.code"), doc="NULL : tous les pays")
    kind: Mapped[str] = mapped_column(String(20), doc="document | receipt | notification")
    channel: Mapped[str] = mapped_column(String(12), doc="pdf | sms | whatsapp | email | app")
    subject: Mapped[str | None] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text)
    version: Mapped[int] = mapped_column(Integer, default=1)


class ValidationCircuit(UUIDPk, Timestamps, CentralBase):
    """Circuit de validation par pays (CFG-07) : étapes ordonnées, chacune tenue par un rôle distinct."""
    __tablename__ = "validation_circuit"
    __table_args__ = (UniqueConstraint("country_code", "object_type"),)

    country_code: Mapped[str] = mapped_column(ForeignKey("country.code"))
    object_type: Mapped[str] = mapped_column(String(60), doc="Ex. cash_payment, stock_adjustment, discount")
    steps: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, doc='[{"role": "regisseur", "label": "Vérifier"}, …]')
    distinct_actors: Mapped[bool] = mapped_column(Boolean, default=True)


class ConfigVersion(CentralBase):
    """Historique daté de chaque paramètre (avant / après, auteur, motif)."""
    __tablename__ = "config_version"

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    entity: Mapped[str] = mapped_column(String(60), index=True)
    entity_id: Mapped[str] = mapped_column(String(80))
    country_code: Mapped[str | None] = mapped_column(String(2), index=True)
    before: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    after: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    changed_by: Mapped[UUID | None]
    changed_by_label: Mapped[str | None] = mapped_column(String(160))
    reason: Mapped[str | None] = mapped_column(Text)
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)


class CountryKpi(CentralBase):
    """Indicateurs AGRÉGÉS poussés par chaque pays pour la vue consolidée (CFG-08). Jamais de ligne de détail."""
    __tablename__ = "country_kpi"
    __table_args__ = (UniqueConstraint("country_code", "kpi", "period"),)

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    country_code: Mapped[str] = mapped_column(ForeignKey("country.code"))
    kpi: Mapped[str] = mapped_column(String(60))
    period: Mapped[date] = mapped_column(Date, doc="Premier jour de la période (mois)")
    value: Mapped[int] = mapped_column(BigInteger)
    unit: Mapped[str] = mapped_column(String(10), default="amount")
    pushed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class IntegrationSecret(UUIDPk, Timestamps, CentralBase):
    """Secrets d'intégration par pays (webhook, SMS, WhatsApp, e-mail, API tiers)."""
    __tablename__ = "integration_secret"
    __table_args__ = (UniqueConstraint("country_code", "provider", "secret_key"),)

    country_code: Mapped[str] = mapped_column(ForeignKey("country.code"), index=True)
    provider: Mapped[str] = mapped_column(String(40), doc="mobile_money, sms, whatsapp, email, webhook")
    secret_key: Mapped[str] = mapped_column(String(100), doc="Clé identifiant le secret (ex: webhook_signature)")
    secret_value: Mapped[str] = mapped_column(Text, doc="Valeur du secret (chiffrée en prod)")
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    notes: Mapped[str | None] = mapped_column(Text)
