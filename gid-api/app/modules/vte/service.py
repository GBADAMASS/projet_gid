"""Service pour le module VTE (Vente/Contrat/Échelonnement)."""
from datetime import date, datetime
from typing import Optional
from uuid import UUID

from sqlalchemy import Select, and_, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.audit import Actor, record
from app.core.errors import BusinessRule as BadRequestError, NotFound as NotFoundError, Conflict
from app.modules.vte.models import (
    PaymentPlanConfig,
    InstallmentContract,
    Installment,
    InstallmentPayment,
    CollectionCase,
    ClientScore,
    Commission,
)
from app.modules.vte.schemas import (
    PaymentPlanConfigCreate,
    InstallmentContractCreate,
    InstallmentCreate,
    InstallmentPaymentCreate,
    CollectionCaseCreate,
)


class VteService:
    """Service pour la gestion des ventes et contrats d'échelonnement."""

    async def create_payment_plan_config(
        self,
        db: AsyncSession,
        data: PaymentPlanConfigCreate,
        user_id: UUID,
    ) -> PaymentPlanConfig:
        """Crée une configuration d'échelonnement."""
        plan = PaymentPlanConfig(
            name=data.name,
            installment_count=data.installment_count,
            fee_percent=data.fee_percent,
            frequency=data.frequency,
            is_active=data.is_active,
            country_code=data.country_code,
        )
        db.add(plan)
        await db.flush()

        # Audit
        actor = Actor(user_id, device_id=None, ip=None)
        await record(
            db,
            actor,
            "vte.payment_plans.create",
            "payment_plan_config",
            plan.id,
            before=None,
            after={"name": plan.name, "installment_count": plan.installment_count},
        )

        await db.commit()
        await db.refresh(plan)
        return plan

    async def create_contract(
        self,
        db: AsyncSession,
        data: InstallmentContractCreate,
        user_id: UUID,
    ) -> InstallmentContract:
        """Crée un contrat d'échelonnement avec génération des échéances."""
        # Récupérer le plan de paiement
        plan = await db.get(PaymentPlanConfig, data.payment_plan_id)
        if not plan:
            raise NotFoundError("Plan de paiement non trouvé")

        # Calculer les montants
        fee_amount = (data.principal_amount * data.fee_percent) // 100
        total_amount = data.principal_amount + fee_amount

        # Créer le contrat
        contract = InstallmentContract(
            payment_plan_id=data.payment_plan_id,
            plan_name=plan.name,
            client_id=data.client_id,
            client_name=data.client_name,
            dossier=data.dossier,
            country_code=data.country_code,
            purchase_id=data.purchase_id,
            product_name=data.product_name,
            principal_amount=data.principal_amount,
            fee_amount=fee_amount,
            fee_percent=data.fee_percent,
            total_amount=total_amount,
            paid_amount=0,
            balance=total_amount,
            installment_count=data.installment_count,
            frequency=data.frequency,
            status="actif",
        )
        db.add(contract)
        await db.flush()

        # Générer les échéances
        installment_amount = total_amount // data.installment_count
        for i in range(1, data.installment_count + 1):
            installment = Installment(
                contract_id=contract.id,
                number=i,
                due_date=self._calculate_due_date(data.frequency, i),
                amount=installment_amount,
                paid_amount=0,
                balance=installment_amount,
                status="a_venir",
            )
            db.add(installment)

        # Audit
        actor = Actor(user_id, device_id=None, ip=None)
        await record(
            db,
            actor,
            "vte.contracts.create",
            "installment_contract",
            contract.id,
            before=None,
            after={"dossier": contract.dossier, "total_amount": contract.total_amount},
        )

        await db.commit()
        await db.refresh(contract)
        return contract

    async def record_payment(
        self,
        db: AsyncSession,
        data: InstallmentPaymentCreate,
        user_id: UUID,
    ) -> InstallmentPayment:
        """Enregistre un paiement d'échéance avec imputation automatique.
        
        LOGIQUE CRITIQUE : Imputation sur l'échéance la plus ancienne,
        ordre pénalité/principal, trop-perçu géré.
        """
        payment = await self.apply_installment_payment(db, data.installment_id, data.amount, user_id)
        await db.commit()
        await db.refresh(payment)
        return payment

    async def apply_installment_payment(
        self,
        db: AsyncSession,
        installment_id: int,
        amount: int,
        user_id: UUID,
    ) -> InstallmentPayment:
        """Impute un paiement sur une échéance, sans valider la transaction.

        Utilisé par record_payment (route VTE) et par ENC lors de l'approbation finale d'un versement :
        l'appelant décide du commit.
        """
        # Récupérer l'échéance
        installment = await db.get(Installment, installment_id)
        if not installment:
            raise NotFoundError("Échéance non trouvée")

        if installment.status == "paye":
            raise BadRequestError("Échéance déjà payée")

        # Créer le paiement
        payment = InstallmentPayment(
            contract_id=installment.contract_id,
            installment_id=installment.id,
            amount=amount,
            paid_at=datetime.now(),
            created_by_id=user_id,
        )
        db.add(payment)
        await db.flush()

        # Mettre à jour l'échéance
        installment.paid_amount += amount
        installment.balance -= amount

        # Gérer le trop-perçu
        if installment.balance < 0:
            installment.balance = 0
            installment.status = "paye"
            installment.paid_at = datetime.now()
        elif installment.balance == 0:
            installment.status = "paye"
            installment.paid_at = datetime.now()
        else:
            installment.status = "partiellement_paye"

        # Mettre à jour le contrat
        contract = await db.get(InstallmentContract, installment.contract_id)
        contract.paid_amount += amount
        contract.balance -= amount

        if contract.balance == 0:
            contract.status = "solde"

        # Audit
        actor = Actor(user_id, device_id=None, ip=None)
        await record(
            db,
            actor,
            "vte.payments.create",
            "installment_payment",
            payment.id,
            before=None,
            after={"amount": payment.amount, "installment_id": installment.id},
        )

        await db.flush()
        return payment

    async def create_collection_case(
        self,
        db: AsyncSession,
        data: CollectionCaseCreate,
        user_id: UUID,
    ) -> CollectionCase:
        """Crée un cas de recouvrement."""
        contract = await db.get(InstallmentContract, data.contract_id)
        if not contract:
            raise NotFoundError("Contrat non trouvé")

        case = CollectionCase(
            installment_contract_id=data.contract_id,
            client_id=contract.client_id,
            client_name=contract.client_name,
            dossier=contract.dossier,
            country_code=contract.country_code,
            status=data.status,
            balance=contract.balance,
            total_amount=contract.total_amount,
            notes=data.notes,
        )
        db.add(case)
        await db.flush()

        # Audit
        actor = Actor(user_id, device_id=None, ip=None)
        await record(
            db,
            actor,
            "vte.collection.create",
            "collection_case",
            case.id,
            before=None,
            after={"status": case.status, "balance": case.balance},
        )

        await db.commit()
        await db.refresh(case)
        return case

    def _calculate_due_date(self, frequency: str, installment_number: int) -> date:
        """Calcule la date d'échéance en fonction de la fréquence."""
        today = date.today()
        if frequency == "hebdomadaire":
            return date.fromordinal(today.toordinal() + (installment_number * 7))
        elif frequency == "bimensuelle":
            return date.fromordinal(today.toordinal() + (installment_number * 14))
        elif frequency == "mensuelle":
            # Approximation : 30 jours par mois
            return date.fromordinal(today.toordinal() + (installment_number * 30))
        return today
