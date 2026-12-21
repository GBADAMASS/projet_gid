"""Module CPT - Intégrations avec les autres modules."""
from datetime import date
from uuid import UUID
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFound, BusinessRule
from app.core.ids import uuid7
from app.modules.cpt.models import Move, MoveLine, Account, Journal, Period
from app.modules.cpt.schemas import MoveCreate, MoveLineCreate


class IntegrationService:
    """Service d'intégration pour générer automatiquement des écritures comptables."""

    @staticmethod
    async def create_payment_move(
        db: AsyncSession,
        payment_id: UUID,
        amount: int,
        client_id: UUID,
        commercial_id: UUID,
        journal_id: UUID,
        period_id: UUID,
        compte_client_id: UUID,
        compte_caisse_id: UUID,
        country_code: str,
    ) -> Move:
        """
        Créer automatiquement une écriture comptable lors de la validation d'un paiement (ENC).
        
        Écriture de type :
        - Débit : Compte de caisse (argent reçu)
        - Crédit : Compte client (client paie sa dette)
        """
        # Récupérer la période pour la date comptable
        period = await db.get(Period, period_id)
        if not period:
            raise NotFound("Période non trouvée")

        # Créer l'écriture
        move = Move(
            id=uuid7(),
            numero=f"PMT-{payment_id}",
            journal_id=journal_id,
            period_id=period_id,
            date_comptable=date.today(),
            libelle=f"Paiement client {client_id} - {amount} FCFA",
            etat="valide",
            source_type="payment",
            evenement="validation",
            source_id=str(payment_id),
            devise="XOF",
        )
        db.add(move)
        await db.flush()

        # Ligne de débit (caisse)
        line_debit = MoveLine(
            id=uuid7(),
            move_id=move.id,
            account_id=compte_caisse_id,
            partner_id=client_id,
            debit=amount,
            credit=0,
            devise="XOF",
            montant_devise=amount,
            taux=1.0,
        )
        db.add(line_debit)

        # Ligne de crédit (client)
        line_credit = MoveLine(
            id=uuid7(),
            move_id=move.id,
            account_id=compte_client_id,
            partner_id=client_id,
            debit=0,
            credit=amount,
            devise="XOF",
            montant_devise=amount,
            taux=1.0,
        )
        db.add(line_credit)

        await db.commit()
        await db.refresh(move)
        return move

    @staticmethod
    async def create_payroll_move(
        db: AsyncSession,
        payroll_run_id: UUID,
        total_brut: int,
        total_net: int,
        cotisations_salariales: int,
        cotisations_patronales: int,
        impot: int,
        journal_id: UUID,
        period_id: UUID,
        compte_salaire_id: UUID,
        compte_cotisation_salariale_id: UUID,
        compte_cotisation_patronale_id: UUID,
        compte_impot_id: UUID,
        compte_banque_id: UUID,
    ) -> Move:
        """
        Créer automatiquement une écriture comptable lors de la validation d'une paie (RH).
        
        Écriture de type :
        - Débit : Compte de charges salariales (brut)
        - Crédit : Compte de cotisations salariales
        - Crédit : Compte d'impôts
        - Crédit : Compte de banque (net à payer)
        """
        # Récupérer la période pour la date comptable
        period = await db.get(Period, period_id)
        if not period:
            raise NotFound("Période non trouvée")

        # Créer l'écriture
        move = Move(
            id=uuid7(),
            numero=f"PAY-{payroll_run_id}",
            journal_id=journal_id,
            period_id=period_id,
            date_comptable=date.today(),
            libelle=f"Paie {payroll_run_id} - Brut: {total_brut} FCFA",
            etat="valide",
            source_type="payroll",
            evenement="validation",
            source_id=str(payroll_run_id),
            devise="XOF",
        )
        db.add(move)
        await db.flush()

        # Ligne de débit (charges salariales - brut)
        line_debit = MoveLine(
            id=uuid7(),
            move_id=move.id,
            account_id=compte_salaire_id,
            debit=total_brut,
            credit=0,
            devise="XOF",
            montant_devise=total_brut,
            taux=1.0,
        )
        db.add(line_debit)

        # Ligne de crédit (cotisations salariales)
        if cotisations_salariales > 0:
            line_cotis_sal = MoveLine(
                id=uuid7(),
                move_id=move.id,
                account_id=compte_cotisation_salariale_id,
                debit=0,
                credit=cotisations_salariales,
                devise="XOF",
                montant_devise=cotisations_salariales,
                taux=1.0,
            )
            db.add(line_cotis_sal)

        # Ligne de crédit (impôts)
        if impot > 0:
            line_impot = MoveLine(
                id=uuid7(),
                move_id=move.id,
                account_id=compte_impot_id,
                debit=0,
                credit=impot,
                devise="XOF",
                montant_devise=impot,
                taux=1.0,
            )
            db.add(line_impot)

        # Ligne de crédit (banque - net à payer)
        line_banque = MoveLine(
            id=uuid7(),
            move_id=move.id,
            account_id=compte_banque_id,
            debit=0,
            credit=total_net,
            devise="XOF",
            montant_devise=total_net,
            taux=1.0,
        )
        db.add(line_banque)

        # Ligne de crédit (cotisations patronales - charge patronale)
        if cotisations_patronales > 0:
            line_cotis_pat = MoveLine(
                id=uuid7(),
                move_id=move.id,
                account_id=compte_cotisation_patronale_id,
                debit=cotisations_patronales,
                credit=0,
                devise="XOF",
                montant_devise=cotisations_patronales,
                taux=1.0,
            )
            db.add(line_cotis_pat)

        await db.commit()
        await db.refresh(move)
        return move
