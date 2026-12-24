"""Module 9 · Relances et recouvrement — service métier."""
from datetime import date
from typing import Optional
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.audit import Actor, record, snapshot, SYSTEM
from app.core.errors import NotFound, BusinessRule
from app.core.ids import uuid7
from app.modules.rec.models import (
    ReminderRule, ReminderLog, OverdueCase, PaymentPromise, Penalty, Claim, ClaimEvent,
    REMINDER_CHANNELS, OVERDUE_STATUSES, PROMISE_STATUSES, CLAIM_STATUSES, CLAIM_EVENT_TYPES,
)
from app.modules.rec.schemas import (
    ReminderRuleCreate, ReminderRuleOut, ReminderRuleUpdate,
    ReminderLogOut,
    OverdueCaseCreate, OverdueCaseOut, OverdueCaseUpdate,
    PaymentPromiseCreate, PaymentPromiseOut, PaymentPromiseUpdate,
    PenaltyCreate, PenaltyOut,
    ClaimCreate, ClaimOut, ClaimUpdate,
    ClaimEventCreate, ClaimEventOut,
)


class ReminderRuleService:
    """Service métier pour les règles de relance."""

    @staticmethod
    async def create(db: AsyncSession, data: ReminderRuleCreate) -> ReminderRuleOut:
        """Créer une règle de relance."""
        rule = ReminderRule(
            id=uuid7(),
            nom=data.nom,
            decalage_jours=data.decalage_jours,
            canal=data.canal,
            template_id=data.template_id,
            actif=data.actif,
        )
        db.add(rule)
        await db.commit()
        await db.refresh(rule)
        return ReminderRuleOut.model_validate(rule)

    @staticmethod
    async def get(db: AsyncSession, rule_id: UUID) -> ReminderRuleOut:
        """Récupérer une règle de relance."""
        rule = await db.get(ReminderRule, rule_id)
        if not rule:
            raise NotFound("Règle de relance non trouvée")
        return ReminderRuleOut.model_validate(rule)

    @staticmethod
    async def list(db: AsyncSession, skip: int = 0, limit: int = 100) -> list[ReminderRuleOut]:
        """Lister les règles de relance."""
        result = await db.execute(
            select(ReminderRule)
            .offset(skip)
            .limit(limit)
            .order_by(ReminderRule.created_at.desc())
        )
        return [ReminderRuleOut.model_validate(r) for r in result.scalars().all()]

    @staticmethod
    async def update(db: AsyncSession, rule_id: UUID, data: ReminderRuleUpdate, reason: str | None = None, actor: Actor | None = None) -> ReminderRuleOut:
        """Mettre à jour une règle de relance."""
        rule = await db.get(ReminderRule, rule_id)
        if not rule:
            raise NotFound("Règle de relance non trouvée")

        before = snapshot(rule, ["id", "nom", "decalage_jours", "canal", "actif"])

        if data.nom is not None:
            rule.nom = data.nom
        if data.decalage_jours is not None:
            rule.decalage_jours = data.decalage_jours
        if data.canal is not None:
            rule.canal = data.canal
        if data.template_id is not None:
            rule.template_id = data.template_id
        if data.actif is not None:
            rule.actif = data.actif

        after = snapshot(rule, ["id", "nom", "decalage_jours", "canal", "actif"])

        # Audit avec motif optionnel
        await record(db, actor or SYSTEM, "reminder_rule.update", "reminder_rule", rule_id,
                    before=before, after=after, reason=reason)

        await db.commit()
        await db.refresh(rule)
        return ReminderRuleOut.model_validate(rule)

    @staticmethod
    async def delete(db: AsyncSession, rule_id: UUID) -> None:
        """Supprimer une règle de relance."""
        rule = await db.get(ReminderRule, rule_id)
        if not rule:
            raise NotFound("Règle de relance non trouvée")
        await db.delete(rule)
        await db.commit()


class OverdueCaseService:
    """Service métier pour les cas de retard."""

    @staticmethod
    async def create(db: AsyncSession, data: OverdueCaseCreate) -> OverdueCaseOut:
        """Créer un cas de retard."""
        case = OverdueCase(
            id=uuid7(),
            installment_id=data.installment_id,
            sale_id=data.sale_id,
            client_id=data.client_id,
            jours_retard=data.jours_retard,
            statut="ouvert",
            agent_id=data.agent_id,
            ouvert_le=date.today(),
        )
        db.add(case)
        await db.commit()
        await db.refresh(case)
        return OverdueCaseOut.model_validate(case)

    @staticmethod
    async def get(db: AsyncSession, case_id: UUID) -> OverdueCaseOut:
        """Récupérer un cas de retard."""
        case = await db.get(OverdueCase, case_id)
        if not case:
            raise NotFound("Cas de retard non trouvé")
        return OverdueCaseOut.model_validate(case)

    @staticmethod
    async def list_by_client(db: AsyncSession, client_id: UUID, skip: int = 0, limit: int = 100) -> list[OverdueCaseOut]:
        """Lister les cas de retard d'un client."""
        result = await db.execute(
            select(OverdueCase)
            .where(OverdueCase.client_id == client_id)
            .offset(skip)
            .limit(limit)
            .order_by(OverdueCase.created_at.desc())
        )
        return [OverdueCaseOut.model_validate(c) for c in result.scalars().all()]

    @staticmethod
    async def update(db: AsyncSession, case_id: UUID, data: OverdueCaseUpdate) -> OverdueCaseOut:
        """Mettre à jour un cas de retard."""
        case = await db.get(OverdueCase, case_id)
        if not case:
            raise NotFound("Cas de retard non trouvé")
        
        if data.statut is not None:
            case.statut = data.statut
        if data.agent_id is not None:
            case.agent_id = data.agent_id
        
        await db.commit()
        await db.refresh(case)
        return OverdueCaseOut.model_validate(case)


class PaymentPromiseService:
    """Service métier pour les promesses de paiement."""

    @staticmethod
    async def create(db: AsyncSession, data: PaymentPromiseCreate) -> PaymentPromiseOut:
        """Créer une promesse de paiement."""
        # Vérifier que le cas existe
        case = await db.get(OverdueCase, data.case_id)
        if not case:
            raise NotFound("Cas de retard non trouvé")
        
        promise = PaymentPromise(
            id=uuid7(),
            case_id=data.case_id,
            date_promise=data.date_promise,
            montant=data.montant,
            statut="en_attente",
            note=data.note,
        )
        db.add(promise)
        
        # Mettre à jour le statut du cas
        case.statut = "promesse"
        
        await db.commit()
        await db.refresh(promise)
        return PaymentPromiseOut.model_validate(promise)

    @staticmethod
    async def get(db: AsyncSession, promise_id: UUID) -> PaymentPromiseOut:
        """Récupérer une promesse de paiement."""
        promise = await db.get(PaymentPromise, promise_id)
        if not promise:
            raise NotFound("Promesse de paiement non trouvée")
        return PaymentPromiseOut.model_validate(promise)

    @staticmethod
    async def update(db: AsyncSession, promise_id: UUID, data: PaymentPromiseUpdate) -> PaymentPromiseOut:
        """Mettre à jour une promesse de paiement."""
        promise = await db.get(PaymentPromise, promise_id)
        if not promise:
            raise NotFound("Promesse de paiement non trouvée")
        
        if data.statut is not None:
            promise.statut = data.statut
        if data.note is not None:
            promise.note = data.note
        
        await db.commit()
        await db.refresh(promise)
        return PaymentPromiseOut.model_validate(promise)


class PenaltyService:
    """Service métier pour les pénalités."""

    @staticmethod
    async def create(db: AsyncSession, data: PenaltyCreate) -> PenaltyOut:
        """Créer une pénalité."""
        penalty = Penalty(
            id=uuid7(),
            installment_id=data.installment_id,
            periode=data.periode,
            regle=data.regle,
            montant=data.montant,
            appliquee_le=date.today(),
        )
        db.add(penalty)
        await db.commit()
        await db.refresh(penalty)
        return PenaltyOut.model_validate(penalty)

    @staticmethod
    async def get(db: AsyncSession, penalty_id: UUID) -> PenaltyOut:
        """Récupérer une pénalité."""
        penalty = await db.get(Penalty, penalty_id)
        if not penalty:
            raise NotFound("Pénalité non trouvée")
        return PenaltyOut.model_validate(penalty)

    @staticmethod
    async def list_by_installment(db: AsyncSession, installment_id: UUID) -> list[PenaltyOut]:
        """Lister les pénalités d'une échéance."""
        result = await db.execute(
            select(Penalty)
            .where(Penalty.installment_id == installment_id)
            .order_by(Penalty.periode.desc())
        )
        return [PenaltyOut.model_validate(p) for p in result.scalars().all()]


class ClaimService:
    """Service métier pour les réclamations."""

    @staticmethod
    async def create(db: AsyncSession, data: ClaimCreate) -> ClaimOut:
        """Créer une réclamation."""
        claim = Claim(
            id=uuid7(),
            client_id=data.client_id,
            sale_id=data.sale_id,
            objet=data.objet,
            statut="ouverte",
            canal=data.canal,
            ouverte_le=date.today(),
            delai_reponse=data.delai_reponse,
            responsable_id=data.responsable_id,
        )
        db.add(claim)
        await db.commit()
        await db.refresh(claim)
        return ClaimOut.model_validate(claim)

    @staticmethod
    async def get(db: AsyncSession, claim_id: UUID) -> ClaimOut:
        """Récupérer une réclamation."""
        claim = await db.get(Claim, claim_id)
        if not claim:
            raise NotFound("Réclamation non trouvée")
        return ClaimOut.model_validate(claim)

    @staticmethod
    async def list_by_client(db: AsyncSession, client_id: UUID, skip: int = 0, limit: int = 100) -> list[ClaimOut]:
        """Lister les réclamations d'un client."""
        result = await db.execute(
            select(Claim)
            .where(Claim.client_id == client_id)
            .offset(skip)
            .limit(limit)
            .order_by(Claim.created_at.desc())
        )
        return [ClaimOut.model_validate(c) for c in result.scalars().all()]

    @staticmethod
    async def update(db: AsyncSession, claim_id: UUID, data: ClaimUpdate) -> ClaimOut:
        """Mettre à jour une réclamation."""
        claim = await db.get(Claim, claim_id)
        if not claim:
            raise NotFound("Réclamation non trouvée")
        
        if data.statut is not None:
            claim.statut = data.statut
        if data.responsable_id is not None:
            claim.responsable_id = data.responsable_id
        if data.delai_reponse is not None:
            claim.delai_reponse = data.delai_reponse
        
        await db.commit()
        await db.refresh(claim)
        return ClaimOut.model_validate(claim)


class ClaimEventService:
    """Service métier pour les événements de réclamation."""

    @staticmethod
    async def create(db: AsyncSession, data: ClaimEventCreate) -> ClaimEventOut:
        """Créer un événement sur une réclamation."""
        # Vérifier que la réclamation existe
        claim = await db.get(Claim, data.claim_id)
        if not claim:
            raise NotFound("Réclamation non trouvée")
        
        event = ClaimEvent(
            id=uuid7(),
            claim_id=data.claim_id,
            auteur_id=data.auteur_id,
            type=data.type,
            texte=data.texte,
        )
        db.add(event)
        await db.commit()
        await db.refresh(event)
        return ClaimEventOut.model_validate(event)

    @staticmethod
    async def list_by_claim(db: AsyncSession, claim_id: UUID) -> list[ClaimEventOut]:
        """Lister les événements d'une réclamation."""
        result = await db.execute(
            select(ClaimEvent)
            .where(ClaimEvent.claim_id == claim_id)
            .order_by(ClaimEvent.created_at.asc())
        )
        return [ClaimEventOut.model_validate(e) for e in result.scalars().all()]
