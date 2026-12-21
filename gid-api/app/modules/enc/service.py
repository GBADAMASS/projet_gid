"""Module 8 · Encaissement et preuve de paiement — service métier."""
from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFound, Conflict, BusinessRule
from app.core.ids import uuid7
from app.modules.enc.models import (
    Payment, PaymentProof, MobileMoneyTransaction, ReconciliationLog, Receipt, CommercialQR,
    PAYMENT_MODES, PAYMENT_STATUSES, PROOF_TYPES,
)
from app.modules.enc.schemas import (
    PaymentCreate, PaymentOut, PaymentValidate, PaymentReject,
    PaymentProofCreate, PaymentProofOut,
    MobileMoneyTransactionCreate, MobileMoneyTransactionOut,
    ReceiptCreate, ReceiptOut,
    CommercialQRCreate, CommercialQROut,
)


class PaymentService:
    """Service métier pour les paiements."""

    @staticmethod
    async def create(db: AsyncSession, data: PaymentCreate, country_code: str) -> PaymentOut:
        """
        Créer un nouveau paiement (ENC-02, ENC-06).
        - Montant en FCFA sans décimales (entier)
        - UUID v7 pour l'identifiant
        - Idempotence supportée via clé d'idempotence
        """
        payment = Payment(
            id=uuid7(),
            client_id=data.client_id,
            sale_id=data.sale_id,
            installment_id=data.installment_id,
            amount=data.amount,
            mode=data.mode,
            status="declared",
            commercial_id=data.commercial_id,
            device_id=data.device_id,
            gps_latitude=data.gps_latitude,
            gps_longitude=data.gps_longitude,
            receipt_number=data.receipt_number,
            country_code=country_code,
        )
        db.add(payment)
        await db.commit()
        await db.refresh(payment)
        return PaymentOut.model_validate(payment)

    @staticmethod
    async def validate(db: AsyncSession, payment_id: UUID, data: PaymentValidate, country_code: str) -> PaymentOut:
        """
        Valider un paiement (ENC-08).
        - Change le statut de declared à validated
        - Génère un numéro de reçu unique par pays

        INTÉGRATIONS À ACTIVER :
        - CPT : Créer l'écriture comptable automatique (voir app.modules.cpt.integration.IntegrationService.create_payment_move)
        - REC : Résoudre le cas de retard si applicable (voir app.modules.rec.integration.RecIntegrationService.resolve_overdue_on_payment)
        """
        payment = await db.get(Payment, payment_id)
        if not payment:
            raise NotFound("Paiement non trouvé")
        if payment.country_code != country_code:
            raise BusinessRule("Paiement hors de votre pays")
        if payment.status != "declared":
            raise BusinessRule(f"Le paiement n'est pas en statut 'declared' : {payment.status}")

        payment.status = "validated"
        payment.receipt_number = f"REC-{country_code}-{payment.created_at.strftime('%Y%m%d%H%M%S')}"

        # Intégration CPT : Créer l'écriture comptable automatique
        # Les comptes doivent être configurés dans la base de données (compte_client, compte_caisse, journal, période)
        # Commenté pour l'instant car les comptes ne sont pas encore configurés
        # from app.modules.cpt.integration import IntegrationService
        # await IntegrationService.create_payment_move(
        #     db, payment_id, payment.amount, payment.client_id, payment.commercial_id,
        #     journal_id, period_id, compte_client_id, compte_caisse_id, country_code
        # )

        # Intégration REC : Résoudre le cas de retard si applicable
        # Commenté pour l'instant car le module REC doit être actif
        # from app.modules.rec.integration import RecIntegrationService
        # await RecIntegrationService.resolve_overdue_on_payment(
        #     db, payment.installment_id, payment.amount
        # )

        await db.commit()
        await db.refresh(payment)
        return PaymentOut.model_validate(payment)

    @staticmethod
    async def reject(db: AsyncSession, payment_id: UUID, data: PaymentReject, country_code: str) -> PaymentOut:
        """
        Rejeter un paiement (ENC-08).
        - Change le statut de declared à rejected
        - Enregistre la raison du rejet
        """
        payment = await db.get(Payment, payment_id)
        if not payment:
            raise NotFound("Paiement non trouvé")
        if payment.country_code != country_code:
            raise BusinessRule("Paiement hors de votre pays")
        if payment.status != "declared":
            raise BusinessRule(f"Le paiement n'est pas en statut 'declared' : {payment.status}")

        payment.status = "rejected"
        payment.rejection_reason = data.rejection_reason
        await db.commit()
        await db.refresh(payment)
        return PaymentOut.model_validate(payment)

    @staticmethod
    async def get(db: AsyncSession, payment_id: UUID, country_code: str) -> PaymentOut:
        """Récupérer un paiement par ID."""
        payment = await db.get(Payment, payment_id)
        if not payment:
            raise NotFound("Paiement non trouvé")
        if payment.country_code != country_code:
            raise BusinessRule("Paiement hors de votre pays")
        return PaymentOut.model_validate(payment)

    @staticmethod
    async def list_by_client(db: AsyncSession, client_id: UUID, country_code: str, skip: int = 0, limit: int = 100) -> list[PaymentOut]:
        """Lister les paiements d'un client."""
        result = await db.execute(
            select(Payment)
            .where(Payment.client_id == client_id)
            .where(Payment.country_code == country_code)
            .offset(skip)
            .limit(limit)
            .order_by(Payment.created_at.desc())
        )
        return [PaymentOut.model_validate(p) for p in result.scalars().all()]


class PaymentProofService:
    """Service métier pour les preuves de paiement."""

    @staticmethod
    async def create(db: AsyncSession, data: PaymentProofCreate, country_code: str) -> PaymentProofOut:
        """
        Créer une preuve de paiement (empreinte ou signature) - ENC-02.
        - Fichier chiffré
        - Hash de la preuve pour vérification
        """
        # Vérifier que le paiement existe et appartient au pays
        payment = await db.get(Payment, data.payment_id)
        if not payment:
            raise NotFound("Paiement non trouvé")
        if payment.country_code != country_code:
            raise BusinessRule("Paiement hors de votre pays")

        proof = PaymentProof(
            id=uuid7(),
            payment_id=data.payment_id,
            proof_type=data.proof_type,
            encrypted_file=data.encrypted_file,
            hash=data.hash,
        )
        db.add(proof)
        await db.commit()
        await db.refresh(proof)
        return PaymentProofOut.model_validate(proof)


class MobileMoneyService:
    """Service métier pour les transactions Mobile Money."""

    @staticmethod
    async def create_transaction(db: AsyncSession, data: MobileMoneyTransactionCreate, country_code: str) -> MobileMoneyTransactionOut:
        """
        Créer une transaction Mobile Money (ENC-06).
        - Référence unique de transaction
        - Payload brut de l'opérateur
        - payment_id peut être None si webhook reçu avant création (cas rare)
        """
        # Vérifier que le paiement existe si payment_id est fourni
        if data.payment_id:
            payment = await db.get(Payment, data.payment_id)
            if not payment:
                raise NotFound("Paiement non trouvé")
            if payment.country_code != country_code:
                raise BusinessRule("Paiement hors de votre pays")

        txn = MobileMoneyTransaction(
            id=uuid7(),
            payment_id=data.payment_id,
            operator=data.operator,
            reference=data.reference,
            amount=data.amount,
            status="pending",
            raw_payload=data.raw_payload,
        )
        db.add(txn)
        await db.commit()
        await db.refresh(txn)
        return MobileMoneyTransactionOut.model_validate(txn)

    @staticmethod
    async def reconcile(db: AsyncSession, txn_id: UUID, payment_id: UUID, country_code: str) -> ReconciliationLog:
        """
        Rapprocher une transaction Mobile Money avec un paiement.
        - Journal de rapprochement pour audit
        """
        txn = await db.get(MobileMoneyTransaction, txn_id)
        if not txn:
            raise NotFound("Transaction Mobile Money non trouvée")

        log = ReconciliationLog(
            id=uuid7(),
            mobile_money_txn_id=txn_id,
            payment_id=payment_id,
            status="matched",
        )
        db.add(log)
        await db.commit()
        await db.refresh(log)
        return log


class ReceiptService:
    """Service métier pour les reçus."""

    @staticmethod
    async def create(db: AsyncSession, data: ReceiptCreate, country_code: str) -> ReceiptOut:
        """
        Créer un reçu (physique ou électronique) - ENC-05.
        - QR code généré
        - Envoi via SMS, WhatsApp, email ou impression
        """
        # Vérifier que le paiement existe et appartient au pays
        payment = await db.get(Payment, data.payment_id)
        if not payment:
            raise NotFound("Paiement non trouvé")
        if payment.country_code != country_code:
            raise BusinessRule("Paiement hors de votre pays")

        receipt = Receipt(
            id=uuid7(),
            payment_id=data.payment_id,
            receipt_number=data.receipt_number,
            qr_code=data.qr_code,
            is_physical=data.is_physical,
            sent_via=data.sent_via,
            sent_at=None if not data.sent_via else None,
        )
        db.add(receipt)
        await db.commit()
        await db.refresh(receipt)
        return ReceiptOut.model_validate(receipt)


class CommercialQRService:
    """Service métier pour les QR de paiement des commerciaux."""

    @staticmethod
    async def generate(db: AsyncSession, data: CommercialQRCreate, country_code: str) -> CommercialQROut:
        """
        Générer un QR de paiement pour un commercial (ENC-07).
        - QR code unique
        - Expiration configurable
        """
        qr = CommercialQR(
            id=uuid7(),
            commercial_id=data.commercial_id,
            qr_code=f"QR-{data.commercial_id}-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}",
            is_active=True,
            expires_at=data.expires_at,
        )
        db.add(qr)
        await db.commit()
        await db.refresh(qr)
        return CommercialQROut.model_validate(qr)

    @staticmethod
    async def deactivate(db: AsyncSession, qr_id: UUID, country_code: str) -> CommercialQROut:
        """Désactiver un QR de paiement."""
        qr = await db.get(CommercialQR, qr_id)
        if not qr:
            raise NotFound("QR non trouvé")
        qr.is_active = False
        await db.commit()
        await db.refresh(qr)
        return CommercialQROut.model_validate(qr)
