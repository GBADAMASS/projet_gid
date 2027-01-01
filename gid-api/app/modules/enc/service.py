"""Service métier pour le module ENC."""
from datetime import datetime, timedelta
from uuid import UUID
import httpx

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.audit import Actor, record, snapshot
from app.core.errors import NotFound, BusinessRule
from app.core.ids import uuid7, uuid7_str
from app.modules.enc.models import (CommercialQR, MobileMoneyTxn, Payment, PaymentProof, Receipt,
                                     ReconciliationLog)
from app.modules.enc.schemas import (CommercialQRCreate, CommercialQROut, MobileMoneyInitiate, MobileMoneyOut,
                                      PaymentCreate, PaymentOut, PaymentProofCreate, PaymentProofOut, ReceiptCreate,
                                      ReceiptOut)


# Client HTTP pour les appels inter-modules (VTE, CPT)
HTTP_CLIENT = httpx.AsyncClient(timeout=30.0)
VTE_API_BASE = "http://localhost:8000/api/v1/vte"
CPT_API_BASE = "http://localhost:8000/api/v1/cpt"


class PaymentService:
    """Service pour la gestion des versements."""

    @staticmethod
    async def create(session: AsyncSession, data: PaymentCreate, commercial_id: UUID,
                     actor: Actor | None = None) -> Payment:
        """Créer un nouveau paiement (statut 'declared'). Le commercial est l'utilisateur authentifié."""
        payment = Payment(
            id=uuid7(),
            client_id=str(data.client_id),
            sale_id=str(data.sale_id) if data.sale_id else None,
            installment_id=str(data.installment_id) if data.installment_id else None,
            amount=data.amount,
            mode=data.mode,
            status="declared",
            commercial_id=str(commercial_id),
            device_id=str(data.device_id) if data.device_id else None,
            gps_latitude=data.gps_latitude,
            gps_longitude=data.gps_longitude,
            country_code=data.country_code.upper(),
        )
        session.add(payment)

        # Audit de création (motif non requis)
        await record(session, actor or SYSTEM, "payment.create", "payment", payment.id,
                    after=snapshot(payment, ["id", "client_id", "amount", "mode", "commercial_id"]))

        return payment

    @staticmethod
    async def validate(session: AsyncSession, payment_id: UUID, reason: str | None = None, actor: Actor | None = None) -> Payment:
        """Valider un paiement (validation comptable, passe en pending_validation)."""
        payment = await session.get(Payment, str(payment_id))
        if not payment:
            raise NotFound("Paiement non trouvé.")
        if payment.status != "declared":
            raise BusinessRule("Seuls les paiements déclarés peuvent être validés.")

        before = snapshot(payment, ["id", "status", "amount", "mode", "client_id"])
        payment.status = "pending_validation"
        after = snapshot(payment, ["id", "status", "amount", "mode", "client_id"])

        # Audit obligatoire avec motif
        await record(session, actor or SYSTEM, "payment.validate", "payment", payment.id,
                    before=before, after=after, reason=reason, require_reason=True)

        return payment

    @staticmethod
    async def approve_final(session: AsyncSession, payment_id: UUID, reason: str | None = None, actor: Actor | None = None) -> Payment:
        """Approbation finale (superviseur) - génère numéro de reçu et notifie VTE/CPT."""
        payment = await session.get(Payment, str(payment_id))
        if not payment:
            raise NotFound("Paiement non trouvé.")
        if payment.status != "pending_validation":
            raise BusinessRule("Seuls les paiements en attente de validation peuvent être approuvés.")

        before = snapshot(payment, ["id", "status", "amount", "mode", "client_id"])
        payment.status = "validated"
        payment.receipt_number = f"REC-{uuid7_str()}"
        after = snapshot(payment, ["id", "status", "amount", "mode", "client_id", "receipt_number"])

        # Audit obligatoire avec motif
        await record(session, actor or SYSTEM, "payment.approve_final", "payment", payment.id,
                    before=before, after=after, reason=reason, require_reason=True)

        # Notifier le module VTE si un échéance est imputée
        if payment.installment_id:
            await PaymentService._notify_vte_payment(payment)

        # Notifier le module VTE pour le déclencheur de commission
        if payment.sale_id:
            await PaymentService._notify_vte_commission(payment)

        # Notifier le module CPT pour l'écriture comptable
        await PaymentService._notify_cpt_journal_entry(payment)

        return payment

    @staticmethod
    async def _notify_vte_payment(payment: Payment) -> None:
        """Notifie le module VTE qu'un versement a été validé."""
        if not payment.installment_id:
            return

        try:
            response = await HTTP_CLIENT.post(
                f"{VTE_API_BASE}/installments/{payment.installment_id}/payment",
                json={
                    "payment_id": payment.id,
                    "amount": payment.amount,
                    "payment_date": payment.updated_at.isoformat(),
                    "payment_mode": payment.mode,
                    "reference": payment.receipt_number,
                }
            )
            response.raise_for_status()
        except Exception as e:
            # Log l'erreur mais ne bloque pas la validation
            # TODO: Implémenter un système de retry ou de file d'attente
            pass

    @staticmethod
    async def _notify_vte_commission(payment: Payment) -> None:
        """Notifie le module VTE pour le déclencheur de commission."""
        try:
            response = await HTTP_CLIENT.post(
                f"{VTE_API_BASE}/sales/{payment.sale_id}/commission-trigger",
                json={
                    "payment_id": payment.id,
                    "amount": payment.amount,
                    "commercial_id": payment.commercial_id,
                    "trigger_date": payment.updated_at.isoformat(),
                }
            )
            response.raise_for_status()
        except Exception as e:
            # Log l'erreur mais ne bloque pas la validation
            # TODO: Implémenter un système de retry ou de file d'attente
            pass

    @staticmethod
    async def _notify_cpt_journal_entry(payment: Payment) -> None:
        """Notifie le module CPT pour générer l'écriture comptable."""
        try:
            response = await HTTP_CLIENT.post(
                f"{CPT_API_BASE}/journal-entries/payment",
                json={
                    "payment_id": payment.id,
                    "client_id": payment.client_id,
                    "amount": payment.amount,
                    "payment_mode": payment.mode,
                    "payment_date": payment.updated_at.isoformat(),
                    "commercial_id": payment.commercial_id,
                    "reference": payment.receipt_number,
                }
            )
            response.raise_for_status()
        except Exception as e:
            # Log l'erreur mais ne bloque pas la validation
            # TODO: Implémenter un système de retry ou de file d'attente
            pass

    @staticmethod
    async def reject(session: AsyncSession, payment_id: UUID, reason: str, actor: Actor | None = None) -> Payment:
        """Rejeter un paiement."""
        payment = await session.get(Payment, str(payment_id))
        if not payment:
            raise NotFound("Paiement non trouvé.")
        if payment.status != "declared":
            raise BusinessRule("Seuls les paiements déclarés peuvent être rejetés.")
        if not reason:
            raise BusinessRule("Le motif du rejet est obligatoire.")

        before = snapshot(payment, ["id", "status", "amount", "mode", "client_id"])
        payment.status = "rejected"
        payment.rejection_reason = reason
        after = snapshot(payment, ["id", "status", "amount", "mode", "client_id", "rejection_reason"])

        # Audit obligatoire avec motif
        await record(session, actor or SYSTEM, "payment.reject", "payment", payment.id,
                    before=before, after=after, reason=reason, require_reason=True)

        return payment

    @staticmethod
    async def get(session: AsyncSession, payment_id: UUID) -> Payment:
        """Récupérer un paiement par ID."""
        payment = await session.get(Payment, str(payment_id))
        if not payment:
            raise NotFound("Paiement non trouvé.")
        return payment

    @staticmethod
    async def list_by_client(session: AsyncSession, client_id: UUID) -> list[Payment]:
        """Lister les paiements d'un client."""
        stmt = select(Payment).where(Payment.client_id == str(client_id)).order_by(Payment.created_at.desc())
        result = await session.execute(stmt)
        return list(result.scalars())

    @staticmethod
    def to_out(payment: Payment) -> PaymentOut:
        """Convertir un modèle en schéma de sortie."""
        return PaymentOut.model_validate(payment)


class PaymentProofService:
    """Service pour la gestion des preuves de paiement."""

    @staticmethod
    async def create(session: AsyncSession, data: PaymentProofCreate) -> PaymentProof:
        """Créer une preuve de paiement (empreinte ou signature)."""
        proof = PaymentProof(
            id=uuid7(),
            payment_id=str(data.payment_id),
            proof_type=data.proof_type,
            encrypted_file=data.encrypted_file,
            hash=data.hash,
        )
        session.add(proof)
        return proof

    @staticmethod
    def to_out(proof: PaymentProof) -> PaymentProofOut:
        """Convertir un modèle en schéma de sortie."""
        return PaymentProofOut.model_validate(proof)


class MobileMoneyService:
    """Service pour la gestion des transactions Mobile Money."""

    @staticmethod
    async def create_transaction(session: AsyncSession, data: MobileMoneyInitiate) -> MobileMoneyTxn:
        """Créer une transaction Mobile Money."""
        txn = MobileMoneyTxn(
            id=uuid7(),
            payment_id=str(data.payment_id),
            operator=data.operator,
            reference=f"MM-{uuid7_str()}",
            amount=data.amount,
            status="pending",
        )
        session.add(txn)
        return txn

    @staticmethod
    async def reconcile(session: AsyncSession, txn_id: UUID, status: str, error_message: str | None = None) -> ReconciliationLog:
        """Rapprocher une transaction avec un paiement."""
        txn = await session.get(MobileMoneyTxn, str(txn_id))
        if not txn:
            raise NotFound("Transaction non trouvée.")

        txn.status = status

        log = ReconciliationLog(
            id=uuid7(),
            mobile_money_txn_id=str(txn_id),
            payment_id=txn.payment_id,
            status=status,
            error_message=error_message,
        )
        session.add(log)
        return log

    @staticmethod
    def to_out(txn: MobileMoneyTxn) -> MobileMoneyOut:
        """Convertir un modèle en schéma de sortie."""
        return MobileMoneyOut.model_validate(txn)


class ReceiptService:
    """Service pour la gestion des reçus."""

    @staticmethod
    async def create(session: AsyncSession, data: ReceiptCreate) -> Receipt:
        """Créer un reçu (physique ou électronique)."""
        receipt_number = f"RCP-{uuid7_str()}"
        qr_code = f"QR-{uuid7_str()}"
        receipt = Receipt(
            id=uuid7(),
            payment_id=str(data.payment_id),
            receipt_number=receipt_number,
            qr_code=qr_code,
            is_physical=data.is_physical,
            sent_via=data.sent_via,
            sent_at=datetime.now() if data.sent_via else None,
        )
        session.add(receipt)
        return receipt

    @staticmethod
    def to_out(receipt: Receipt) -> ReceiptOut:
        """Convertir un modèle en schéma de sortie."""
        return ReceiptOut.model_validate(receipt)


class CommercialQRService:
    """Service pour la gestion des QR de paiement commerciaux."""

    @staticmethod
    async def generate(session: AsyncSession, data: CommercialQRCreate) -> CommercialQR:
        """Générer un QR de paiement pour un commercial."""
        expires_at = None
        if data.expires_hours:
            expires_at = datetime.now() + timedelta(hours=data.expires_hours)

        qr = CommercialQR(
            id=uuid7(),
            commercial_id=str(data.commercial_id),
            qr_code=f"CQR-{uuid7_str()}",
            is_active=True,
            expires_at=expires_at,
        )
        session.add(qr)
        return qr

    @staticmethod
    async def deactivate(session: AsyncSession, qr_id: UUID) -> CommercialQR:
        """Désactiver un QR de paiement."""
        qr = await session.get(CommercialQR, str(qr_id))
        if not qr:
            raise NotFound("QR non trouvé.")
        qr.is_active = False
        return qr

    @staticmethod
    def to_out(qr: CommercialQR) -> CommercialQROut:
        """Convertir un modèle en schéma de sortie."""
        return CommercialQROut.model_validate(qr)
