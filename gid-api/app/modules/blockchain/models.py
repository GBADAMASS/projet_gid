"""Module BLK · Contrats intelligents et blockchain — tables de la base PAYS (schéma `gid`).

Conforme au schéma « GID PGI - Schema PostgreSQL base pays.sql » :
- `anchor` : une empreinte (hash) d'un objet métier, soumise au réseau de façon asynchrone ;
- `smart_contract_instance` / `contract_event` : contrats intelligents rattachés à une vente ;
- `verification_log` : journal des vérifications publiques (scan QR).
"""
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import CentralBase, CountryBase, Timestamps, UUIDPk

OBJECT_TYPES = ("contrat", "versement", "document")
ANCHOR_STATUS = ("en_file", "ancre", "echec")
CONTRACT_TYPES = ("echelonnement", "reservation", "reserve_propriete", "transfert", "commission", "sequestre")


class Anchor(UUIDPk, Timestamps, CountryBase):
    """Demande d'ancrage idempotente : (objet_type, objet_id, hash) est unique — une même
    empreinte n'est jamais soumise deux fois. Aucune donnée personnelle n'est stockée ici,
    seulement l'empreinte (UC-15)."""
    __tablename__ = "anchor"
    __table_args__ = (UniqueConstraint("objet_type", "objet_id", "hash", name="uq_anchor_objet_hash"),)

    objet_type: Mapped[str] = mapped_column(String(30), index=True, doc="contrat, versement, document")
    objet_id: Mapped[UUID] = mapped_column(index=True)
    hash: Mapped[str] = mapped_column(String(64), index=True)
    tx_id: Mapped[str | None] = mapped_column(String(120))
    bloc: Mapped[int | None] = mapped_column(Integer)
    ancre_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    statut: Mapped[str] = mapped_column(String(12), default="en_file", index=True, doc="en_file, ancre, echec")
    tentatives: Mapped[int] = mapped_column(Integer, default=0)
    canal_reseau: Mapped[str | None] = mapped_column(String(60))


class SmartContractInstance(UUIDPk, Timestamps, CountryBase):
    """Instance de contrat intelligent. `sale_id` reste un UUID sans clé étrangère tant que
    la table `sale` (module VTE) n'existe pas : la contrainte sera ajoutée par sa migration."""
    __tablename__ = "smart_contract_instance"

    type: Mapped[str] = mapped_column(String(30), doc="|".join(CONTRACT_TYPES))
    sale_id: Mapped[UUID | None] = mapped_column(index=True)
    adresse: Mapped[str | None] = mapped_column(String(120))
    etat: Mapped[str | None] = mapped_column(String(40), index=True)
    parametres: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    anchor_id: Mapped[UUID | None] = mapped_column(ForeignKey("anchor.id", ondelete="SET NULL"))
    deploye_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ContractEvent(UUIDPk, CountryBase):
    __tablename__ = "contract_event"

    instance_id: Mapped[UUID] = mapped_column(ForeignKey("smart_contract_instance.id", ondelete="CASCADE"), index=True)
    evenement: Mapped[str] = mapped_column(String(60))
    tx_id: Mapped[str | None] = mapped_column(String(120))
    donnees: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    date: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class VerificationLog(UUIDPk, CountryBase):
    """Chaque scan QR est journalisé : hash recalculé vs hash ancré (BLK-09)."""
    __tablename__ = "verification_log"

    objet_type: Mapped[str] = mapped_column(String(30), index=True)
    objet_id: Mapped[UUID] = mapped_column(index=True)
    hash_calcule: Mapped[str] = mapped_column(String(64))
    hash_ancre: Mapped[str | None] = mapped_column(String(64))
    conforme: Mapped[bool] = mapped_column(Boolean, default=False)
    verifie_par: Mapped[UUID | None] = mapped_column(ForeignKey("app_user.id", ondelete="SET NULL"))
    verifie_le: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class AnchorRegistry(UUIDPk, CentralBase):
    """Registre central des ancres (base `gid_central`) — ajout seul.

    Prouve l'existence d'une empreinte ancrée sans aucune donnée métier ni personnelle :
    pays, type d'objet, empreinte, transaction et date suffisent à la vérification."""
    __tablename__ = "anchor_registry"
    __table_args__ = (UniqueConstraint("country_code", "objet_type", "hash", "tx_id",
                                       name="uq_anchor_registry_preuve"),)

    country_code: Mapped[str] = mapped_column(String(2), ForeignKey("country.code", ondelete="CASCADE"),
                                              index=True, doc="Code ISO du pays (TG, NE, ML)")
    objet_type: Mapped[str] = mapped_column(String(30))
    hash: Mapped[str] = mapped_column(String(64), index=True)
    tx_id: Mapped[str] = mapped_column(String(120))
    ancre_le: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
