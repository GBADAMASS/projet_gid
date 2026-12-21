"""Module REC - Intégrations avec les autres modules."""
from datetime import date, datetime, timedelta
from uuid import UUID
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFound, BusinessRule
from app.core.ids import uuid7
from app.modules.rec.models import OverdueCase, PaymentPromise
from app.modules.rec.schemas import OverdueCaseCreate, PaymentPromiseCreate


class RecIntegrationService:
    """Service d'intégration pour la détection automatique des retards."""

    @staticmethod
    async def detect_overdue_cases(
        db: AsyncSession,
        client_id: UUID,
        installment_id: UUID,
        amount_due: int,
        due_date: date,
        sale_id: UUID,
        country_code: str,
    ) -> Optional[OverdueCase]:
        """
        Détecter automatiquement un cas de retard (REC ↔ ENC).
        
        Appelé lors de la validation d'un paiement dans ENC pour vérifier
        si l'échéance était en retard.
        """
        today = date.today()
        if due_date >= today:
            return None  # Pas de retard

        # Calculer les jours de retard
        days_late = (today - due_date).days

        # Vérifier si un cas de retard existe déjà pour cette échéance
        existing = await db.execute(
            select(OverdueCase).where(
                OverdueCase.installment_id == installment_id,
                OverdueCase.statut != "resolu"
            )
        )
        existing_case = existing.scalar_one_or_none()
        if existing_case:
            return existing_case

        # Créer un nouveau cas de retard
        overdue_case = OverdueCase(
            id=uuid7(),
            client_id=client_id,
            sale_id=sale_id,
            installment_id=installment_id,
            montant_du=amount_due,
            jours_retard=days_late,
            date_echeance=due_date,
            statut="en_cours",
            note=None,
            resolu_le=None,
            country_code=country_code,
        )
        db.add(overdue_case)
        await db.commit()
        await db.refresh(overdue_case)
        return overdue_case

    @staticmethod
    async def resolve_overdue_on_payment(
        db: AsyncSession,
        installment_id: UUID,
        payment_amount: int,
    ) -> Optional[OverdueCase]:
        """
        Résoudre automatiquement un cas de retard lors d'un paiement complet (REC ↔ ENC).
        
        Appelé lors de la validation d'un paiement dans ENC.
        """
        # Récupérer le cas de retard pour cette échéance
        result = await db.execute(
            select(OverdueCase).where(
                OverdueCase.installment_id == installment_id,
                OverdueCase.statut == "en_cours"
            )
        )
        overdue_case = result.scalar_one_or_none()
        if not overdue_case:
            return None

        # Si le paiement couvre le montant dû, résoudre le cas
        if payment_amount >= overdue_case.montant_du:
            overdue_case.statut = "resolu"
            overdue_case.resolu_le = datetime.now()
            await db.commit()
            await db.refresh(overdue_case)
            return overdue_case

        return overdue_case
