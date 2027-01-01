"""Service d'intégration pour le module CPT."""
import datetime as _dt
from uuid import UUID
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.ids import uuid7
from app.modules.cpt.models import Account, Move, MoveLine, Period, Journal
from app.modules.cpt.schemas import MoveCreate, MoveLineCreate


class IntegrationService:
    """Service pour les intégrations inter-modules (ENC, RH → CPT)."""

    @staticmethod
    async def create_payment_move(
        session: AsyncSession,
        payment_id: UUID,
        client_id: UUID,
        amount: int,
        payment_mode: str,
        payment_date: str,
        commercial_id: UUID,
        reference: str
    ) -> Move:
        """
        Crée automatiquement une écriture comptable lors de la validation d'un paiement (ENC).
        
        Écriture :
        - Débit : Compte de caisse (selon mode de paiement)
        - Crédit : Compte client (411)
        """
        # Récupérer ou créer le compte client
        # Pour l'instant, on utilise un compte par défaut
        # TODO: Récupérer le compte client depuis la table partner
        
        # Compte de caisse par défaut selon le mode
        cash_account_map = {
            "cash": "5701",  # Caisse espèces
            "mobile_money": "5721",  # Caisse Mobile Money
            "qr": "5722",  # Caisse QR
            "virement": "5121",  # Banque
        }
        cash_account_code = cash_account_map.get(payment_mode, "5701")
        
        # Récupérer les comptes
        stmt_cash = await session.execute(
            select(Account).where(Account.code == cash_account_code)
        )
        cash_account = stmt_cash.scalar_one_or_none()
        
        stmt_client = await session.execute(
            select(Account).where(Account.code == "411")
        )
        client_account = stmt_client.scalar_one_or_none()
        
        if not cash_account or not client_account:
            # TODO: Créer les comptes par défaut s'ils n'existent pas
            raise Exception("Comptes comptables non configurés")
        
        # Récupérer la période comptable ouverte
        stmt_period = await session.execute(
            select(Period).where(Period.statut == "ouverte").order_by(Period.debut.desc())
        )
        period = stmt_period.scalar_one_or_none()
        
        if not period:
            raise Exception("Aucune période comptable ouverte")
        
        # Récupérer le journal de caisse
        stmt_journal = await session.execute(
            select(Journal).where(Journal.type == "caisse")
        )
        journal = stmt_journal.scalar_one_or_none()
        
        if not journal:
            raise Exception("Journal de caisse non configuré")
        
        # Créer l'écriture comptable
        move = Move(
            id=uuid7(),
            numero=f"PAI-{payment_id}",
            journal_id=str(journal.id),
            period_id=str(period.id),
            date_comptable=_dt.date.fromisoformat(payment_date[:10]),  # Extraire la date YYYY-MM-DD
            libelle=f"Paiement client {reference}",
            etat="valide",
            source_type="payment",
            evenement="payment_validated",
            source_id=str(payment_id),
            devise="XOF",
        )
        session.add(move)
        await session.flush()
        
        # Ligne de débit (caisse)
        line_debit = MoveLine(
            id=uuid7(),
            move_id=str(move.id),
            account_id=str(cash_account.id),
            debit=amount,
            credit=0,
            devise="XOF",
        )
        session.add(line_debit)
        
        # Ligne de crédit (client)
        line_credit = MoveLine(
            id=uuid7(),
            move_id=str(move.id),
            account_id=str(client_account.id),
            partner_id=str(client_id),
            debit=0,
            credit=amount,
            devise="XOF",
        )
        session.add(line_credit)
        
        return move

    @staticmethod
    async def create_payroll_move(
        session: AsyncSession,
        payroll_run_id: UUID,
        total_brut: int,
        total_net: int,
        cotisations_salariales: int,
        cotisations_patronales: int,
        impots: int
    ) -> Move:
        """
        Crée automatiquement une écriture comptable lors de la validation d'une paie (RH).
        
        Écriture :
        - Débit : Charges salariales (brut), Cotisations patronales
        - Crédit : Cotisations salariales, Impôts, Banque (net)
        """
        # Récupérer les comptes de paie par défaut
        # TODO: Récupérer depuis la configuration centrale
        
        stmt_salaries = await session.execute(
            select(Account).where(Account.code == "641")
        )
        salaries_account = stmt_salaries.scalar_one_or_none()
        
        stmt_cotis_pat = await session.execute(
            select(Account).where(Account.code == "645")
        )
        cotis_pat_account = stmt_cotis_pat.scalar_one_or_none()
        
        stmt_cotis_sal = await session.execute(
            select(Account).where(Account.code == "431")
        )
        cotis_sal_account = stmt_cotis_sal.scalar_one_or_none()
        
        stmt_impots = await session.execute(
            select(Account).where(Account.code == "442")
        )
        impots_account = stmt_impots.scalar_one_or_none()
        
        stmt_bank = await session.execute(
            select(Account).where(Account.code == "5121")
        )
        bank_account = stmt_bank.scalar_one_or_none()
        
        if not all([salaries_account, cotis_pat_account, cotis_sal_account, impots_account, bank_account]):
            raise Exception("Comptes de paie non configurés")
        
        # Récupérer la période comptable ouverte
        stmt_period = await session.execute(
            select(Period).where(Period.statut == "ouverte").order_by(Period.debut.desc())
        )
        period = stmt_period.scalar_one_or_none()
        
        if not period:
            raise Exception("Aucune période comptable ouverte")
        
        # Récupérer le journal de paie
        stmt_journal = await session.execute(
            select(Journal).where(Journal.type == "paie")
        )
        journal = stmt_journal.scalar_one_or_none()
        
        if not journal:
            raise Exception("Journal de paie non configuré")
        
        # Créer l'écriture comptable
        move = Move(
            id=uuid7(),
            numero=f"PAIE-{payroll_run_id}",
            journal_id=str(journal.id),
            period_id=str(period.id),
            date_comptable=period.debut,
            libelle=f"Paie - Run {payroll_run_id}",
            etat="valide",
            source_type="payroll_run",
            evenement="payroll_validated",
            source_id=str(payroll_run_id),
            devise="XOF",
        )
        session.add(move)
        await session.flush()
        
        # Ligne de débit : Salaires bruts
        line_salaries = MoveLine(
            id=uuid7(),
            move_id=str(move.id),
            account_id=str(salaries_account.id),
            debit=total_brut,
            credit=0,
            devise="XOF",
        )
        session.add(line_salaries)
        
        # Ligne de débit : Cotisations patronales
        line_cotis_pat = MoveLine(
            id=uuid7(),
            move_id=str(move.id),
            account_id=str(cotis_pat_account.id),
            debit=cotisations_patronales,
            credit=0,
            devise="XOF",
        )
        session.add(line_cotis_pat)
        
        # Ligne de crédit : Cotisations salariales
        line_cotis_sal = MoveLine(
            id=uuid7(),
            move_id=str(move.id),
            account_id=str(cotis_sal_account.id),
            debit=0,
            credit=cotisations_salariales,
            devise="XOF",
        )
        session.add(line_cotis_sal)
        
        # Ligne de crédit : Impôts
        line_impots = MoveLine(
            id=uuid7(),
            move_id=str(move.id),
            account_id=str(impots_account.id),
            debit=0,
            credit=impots,
            devise="XOF",
        )
        session.add(line_impots)
        
        # Ligne de crédit : Banque (net à payer)
        line_bank = MoveLine(
            id=uuid7(),
            move_id=str(move.id),
            account_id=str(bank_account.id),
            debit=0,
            credit=total_net,
            devise="XOF",
        )
        session.add(line_bank)
        
        return move
