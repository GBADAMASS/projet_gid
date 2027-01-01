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
    async def detect_overdue_case(session: AsyncSession, installment_id: int,
                                  today: date | None = None) -> OverdueCase | None:
        """Ouvre (ou met à jour) le dossier de retard d'une échéance VTE échue et non soldée.

        Client, contrat et date d'échéance sont lus dans VTE : l'appelant ne donne que l'échéance.
        Renvoie None si l'échéance n'est pas en retard.
        """
        from app.modules.vte.models import Installment, InstallmentContract
        today = today or date.today()
        installment = await session.get(Installment, installment_id)
        if installment is None or installment.status == "paye" or installment.balance <= 0:
            return None
        days_overdue = (today - installment.due_date).days
        if days_overdue <= 0:
            return None
        contract = await session.get(InstallmentContract, installment.contract_id)
        if contract is None or contract.status != "actif":
            return None

        if installment.status == "a_venir":
            installment.status = "en_retard"  # le statut VTE reflète le retard (partiellement_paye reste tel quel)

        existing = (await session.execute(
            select(OverdueCase).where(OverdueCase.installment_id == installment.id))).scalar_one_or_none()
        if existing is not None:
            if existing.statut != "solde":
                existing.jours_retard = days_overdue
            await session.flush()
            return existing

        overdue_case = OverdueCase(
            id=uuid7(),
            installment_id=installment.id,
            sale_id=contract.id,
            client_id=contract.client_id,
            jours_retard=days_overdue,
            statut="ouvert",
            ouvert_le=today,
        )
        session.add(overdue_case)
        await session.flush()
        return overdue_case

    @staticmethod
    async def detect_overdue_installments(session: AsyncSession, today: date | None = None) -> dict[str, int]:
        """Balaye les échéances VTE échues non soldées des contrats actifs (tâche quotidienne, une base pays)."""
        from app.modules.vte.models import Installment, InstallmentContract
        today = today or date.today()
        ids = (await session.execute(
            select(Installment.id)
            .join(InstallmentContract, InstallmentContract.id == Installment.contract_id)
            .where(Installment.due_date < today, Installment.status != "paye", Installment.balance > 0,
                   InstallmentContract.status == "actif")
            .order_by(Installment.due_date)
        )).scalars().all()
        opened = updated = 0
        for installment_id in ids:
            known = (await session.execute(
                select(OverdueCase.id).where(OverdueCase.installment_id == installment_id))).scalar_one_or_none()
            case = await RecIntegrationService.detect_overdue_case(session, installment_id, today)
            if case is not None:
                if known is None:
                    opened += 1
                else:
                    updated += 1
        return {"echeances_en_retard": len(ids), "dossiers_ouverts": opened, "dossiers_mis_a_jour": updated}

    @staticmethod
    async def resolve_overdue_on_payment(session: AsyncSession, installment_id: int,
                                         payment_amount: int) -> OverdueCase | None:
        """Après un versement imputé sur une échéance VTE (appelé par ENC à l'approbation finale).

        Échéance soldée : le dossier de retard passe à « solde » et ses promesses en attente sont tenues.
        Paiement partiel : une promesse en attente couverte par le montant est tenue, le dossier reste ouvert.
        """
        from app.modules.vte.models import Installment
        overdue_case = (await session.execute(
            select(OverdueCase).where(OverdueCase.installment_id == installment_id))).scalar_one_or_none()
        if overdue_case is None:
            return None
        installment = await session.get(Installment, installment_id)
        fully_paid = installment is not None and (installment.status == "paye" or installment.balance <= 0)

        promises = (await session.execute(
            select(PaymentPromise).where(PaymentPromise.case_id == overdue_case.id,
                                         PaymentPromise.statut == "en_attente"))).scalars().all()
        for promise in promises:
            if fully_paid or (promise.montant is not None and payment_amount >= promise.montant):
                promise.statut = "tenue"
        if fully_paid:
            overdue_case.statut = "solde"
        await session.flush()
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
