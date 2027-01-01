"""Service d'intégration pour le module REC."""
from datetime import datetime, date
from uuid import UUID
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.ids import uuid7
from app.modules.rec.models import OverdueCase, PaymentPromise
from app.modules.rec.schemas import OverdueCaseCreate, PaymentPromiseCreate


class RecIntegrationService:
    """Service pour les intégrations inter-modules (ENC → REC)."""

    @staticmethod
    async def detect_overdue_case(
        session: AsyncSession,
        installment_id: UUID,
        sale_id: UUID,
        client_id: UUID,
        due_date: date,
        amount_due: int
    ) -> OverdueCase:
        """
        Détecte automatiquement un cas de retard lors de la validation d'un paiement incomplet.
        
        Cette méthode est appelée par le module ENC lorsqu'un paiement est validé
        mais ne couvre pas le montant total dû sur l'échéance.
        """
        # Calculer le nombre de jours de retard
        today = date.today()
        days_overdue = (today - due_date).days if today > due_date else 0
        
        if days_overdue <= 0:
            return None  # Pas de retard
        
        # Vérifier si un cas existe déjà
        stmt = await session.execute(
            select(OverdueCase).where(OverdueCase.installment_id == str(installment_id))
        )
        existing_case = stmt.scalar_one_or_none()
        
        if existing_case:
            return existing_case  # Cas déjà existant
        
        # Créer un nouveau cas de retard
        overdue_case = OverdueCase(
            id=uuid7(),
            installment_id=str(installment_id),
            sale_id=str(sale_id),
            client_id=str(client_id),
            jours_retard=days_overdue,
            statut="ouvert",
            ouvert_le=datetime.now(),
        )
        session.add(overdue_case)
        
        return overdue_case

    @staticmethod
    async def resolve_overdue_on_payment(
        session: AsyncSession,
        installment_id: UUID,
        payment_amount: int
    ) -> OverdueCase:
        """
        Résout automatiquement un cas de retard lors d'un paiement complet.
        
        Cette méthode est appelée par le module ENC lorsqu'un paiement
        couvre intégralement le montant dû de l'échéance.
        """
        # Récupérer le cas de retard
        stmt = await session.execute(
            select(OverdueCase).where(OverdueCase.installment_id == str(installment_id))
        )
        overdue_case = stmt.scalar_one_or_none()
        
        if not overdue_case:
            return None  # Pas de cas à résoudre
        
        # Marquer le cas comme résolu
        overdue_case.statut = "solde"
        
        return overdue_case

    @staticmethod
    async def create_payment_promise(
        session: AsyncSession,
        case_id: UUID,
        promise_date: date,
        promise_amount: int,
        note: str = None
    ) -> PaymentPromise:
        """
        Crée une promesse de paiement pour un cas de retard.
        
        Cette méthode peut être appelée manuellement par un agent de recouvrement
        ou automatiquement si le client communique une date de paiement.
        """
        promise = PaymentPromise(
            id=uuid7(),
            case_id=str(case_id),
            date_promise=promise_date,
            montant=promise_amount,
            statut="en_attente",
            note=note,
        )
        session.add(promise)
        
        # Mettre à jour le statut du cas
        stmt = await session.execute(
            select(OverdueCase).where(OverdueCase.id == str(case_id))
        )
        overdue_case = stmt.scalar_one_or_none()
        if overdue_case:
            overdue_case.statut = "promesse"
        await session.flush()

        return promise

    @staticmethod
    async def check_promise_fulfillment(
        session: AsyncSession,
        promise_id: UUID,
        payment_amount: int
    ) -> PaymentPromise:
        """
        Vérifie si une promesse de paiement a été tenue.
        
        Cette méthode est appelée par le module ENC lorsqu'un paiement est validé
        pour vérifier s'il correspond à une promesse existante.
        """
        stmt = await session.execute(
            select(PaymentPromise).where(PaymentPromise.id == str(promise_id))
        )
        promise = stmt.scalar_one_or_none()
        
        if not promise:
            return None
        
        # Vérifier si le montant payé correspond à la promesse
        if payment_amount >= promise.montant:
            promise.statut = "tenue"
            
            # Mettre à jour le cas associé
            stmt_case = await session.execute(
                select(OverdueCase).where(OverdueCase.id == str(promise.case_id))
            )
            overdue_case = stmt_case.scalar_one_or_none()
            if overdue_case:
                overdue_case.statut = "solde"
        else:
            promise.statut = "non_tenue"
        
        return promise
