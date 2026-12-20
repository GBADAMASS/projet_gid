"""Module 9 · Relances et recouvrement — schemas Pydantic v2."""
from datetime import date, datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import Field

from app.core.schemas import Schema


# ── Règles de relance ─────────────────────────────────────────────────────────────

class ReminderRuleCreate(Schema):
    """Création d'une règle de relance."""
    nom: str = Field(max_length=200, description="Nom de la règle")
    decalage_jours: int = Field(gt=0, description="Nombre de jours après l'échéance")
    canal: Literal["sms", "whatsapp", "email"] = Field(description="Canal de relance")
    template_id: UUID | None = Field(None, description="Template de notification")
    actif: bool = True


class ReminderRuleOut(Schema):
    """Règle de relance."""
    id: UUID
    nom: str
    decalage_jours: int
    canal: str
    template_id: UUID | None
    actif: bool
    created_at: datetime
    updated_at: datetime


class ReminderRuleUpdate(Schema):
    """Mise à jour d'une règle de relance."""
    nom: str | None = Field(None, max_length=200)
    decalage_jours: int | None = Field(None, gt=0)
    canal: Literal["sms", "whatsapp", "email"] | None = None
    template_id: UUID | None = None
    actif: bool | None = None
    reason: str | None = Field(None, min_length=3, description="Motif de la modification")


# ── Journal de relance ────────────────────────────────────────────────────────────

class ReminderLogOut(Schema):
    """Journal de relance."""
    id: UUID
    installment_id: UUID
    rule_id: UUID
    envoye_le: date
    canal: str | None
    statut: str | None
    created_at: datetime


# ── Cas de retard ─────────────────────────────────────────────────────────────────

class OverdueCaseCreate(Schema):
    """Création d'un cas de retard."""
    installment_id: UUID = Field(description="Échéance en retard")
    sale_id: UUID = Field(description="Référence vers la vente")
    client_id: UUID = Field(description="Client concerné")
    jours_retard: int = Field(ge=0, description="Nombre de jours de retard")
    agent_id: UUID | None = Field(None, description="Agent en charge")


class OverdueCaseOut(Schema):
    """Cas de retard."""
    id: UUID
    installment_id: UUID
    sale_id: UUID
    client_id: UUID
    jours_retard: int
    statut: str
    agent_id: UUID | None
    ouvert_le: date
    created_at: datetime
    updated_at: datetime


class OverdueCaseUpdate(Schema):
    """Mise à jour d'un cas de retard."""
    statut: Literal["ouvert", "promesse", "reechelonne", "solde", "contentieux"] | None = None
    agent_id: UUID | None = None


# ── Promesse de paiement ─────────────────────────────────────────────────────────

class PaymentPromiseCreate(Schema):
    """Création d'une promesse de paiement."""
    case_id: UUID = Field(description="Cas de retard concerné")
    date_promise: date = Field(description="Date promise de paiement")
    montant: int | None = Field(None, ge=0, description="Montant promis en FCFA")
    note: str | None = Field(None, description="Note explicative")


class PaymentPromiseOut(Schema):
    """Promesse de paiement."""
    id: UUID
    case_id: UUID
    date_promise: date
    montant: int | None
    statut: str
    note: str | None
    created_at: datetime
    updated_at: datetime


class PaymentPromiseUpdate(Schema):
    """Mise à jour d'une promesse de paiement."""
    statut: Literal["en_attente", "tenue", "non_tenue"] | None = None
    note: str | None = None


# ── Pénalités ────────────────────────────────────────────────────────────────────

class PenaltyCreate(Schema):
    """Création d'une pénalité."""
    installment_id: UUID = Field(description="Échéance concernée")
    periode: date = Field(description="Période de la pénalité")
    regle: dict[str, Any] | None = Field(None, description="Règle de calcul appliquée")
    montant: int = Field(gt=0, description="Montant de la pénalité en FCFA")


class PenaltyOut(Schema):
    """Pénalité."""
    id: UUID
    installment_id: UUID
    periode: date
    regle: dict[str, Any] | None
    montant: int
    appliquee_le: date | None
    created_at: datetime
    updated_at: datetime


# ── Réclamations ─────────────────────────────────────────────────────────────────

class ClaimCreate(Schema):
    """Création d'une réclamation."""
    client_id: UUID = Field(description="Client qui réclame")
    sale_id: UUID | None = Field(None, description="Référence vers la vente concernée")
    objet: str = Field(max_length=500, description="Objet de la réclamation")
    canal: str | None = Field(None, max_length=50, description="Canal de la réclamation")
    delai_reponse: date | None = Field(None, description="Date limite de réponse")
    responsable_id: UUID | None = Field(None, description="Responsable du traitement")


class ClaimOut(Schema):
    """Réclamation."""
    id: UUID
    client_id: UUID
    sale_id: UUID | None
    objet: str
    statut: str
    canal: str | None
    ouverte_le: date
    delai_reponse: date | None
    responsable_id: UUID | None
    created_at: datetime
    updated_at: datetime


class ClaimUpdate(Schema):
    """Mise à jour d'une réclamation."""
    statut: Literal["ouverte", "en_cours", "repondue", "close"] | None = None
    responsable_id: UUID | None = None
    delai_reponse: date | None = None


# ── Événements de réclamation ────────────────────────────────────────────────────

class ClaimEventCreate(Schema):
    """Création d'un événement sur une réclamation."""
    claim_id: UUID = Field(description="Réclamation concernée")
    auteur_id: UUID | None = Field(None, description="Auteur de l'événement")
    type: Literal["commentaire", "action", "decision"] = Field(description="Type d'événement")
    texte: str | None = Field(None, description="Contenu de l'événement")


class ClaimEventOut(Schema):
    """Événement de réclamation."""
    id: UUID
    claim_id: UUID
    auteur_id: UUID | None
    type: str
    texte: str | None
    created_at: datetime
