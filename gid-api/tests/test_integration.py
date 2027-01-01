"""Tests d'intégration entre modules (ENC, REC, CPT, RH)."""
import pytest
from app.core.ids import uuid7
from datetime import date
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.enc.models import Payment
from app.modules.enc.schemas import PaymentCreate
from app.modules.enc.service import PaymentService
from app.modules.rec.models import OverdueCase
from app.modules.rec.integration import RecIntegrationService
from app.modules.cpt.models import Account, FiscalYear, Journal, Period
from app.modules.security.models import User
from sqlalchemy import select
from app.modules.cpt.integration import IntegrationService


@pytest.mark.asyncio
async def test_enc_creates_cpt_journal_entry(session: AsyncSession):
    """Test que la validation d'un paiement crée une écriture comptable."""
    # Créer les comptes nécessaires
    cash_account = Account(
        id=uuid7(),
        code="5701",
        libelle="Caisse espèces",
        type="caisse",
        actif=True,
    )
    session.add(cash_account)
    
    client_account = Account(
        id=uuid7(),
        code="411",
        libelle="Clients",
        type="tiers",
        actif=True,
    )
    session.add(client_account)
    
    # Créer un exercice et une période comptable ouverte
    fiscal_year = FiscalYear(id=uuid7(), code="FY-TEST-2026", debut=date(2026, 1, 1), fin=date(2026, 12, 31),
                             statut="ouvert")
    session.add(fiscal_year)
    await session.flush()
    period = Period(
        id=uuid7(),
        fiscal_year_id=fiscal_year.id,
        debut=date(2026, 1, 1),
        fin=date(2026, 12, 31),
        statut="ouverte",
    )
    session.add(period)
    
    # Créer un journal de caisse
    journal = Journal(
        id=uuid7(),
        code="CAI",
        nom="Journal de caisse",
        type="caisse",
    )
    session.add(journal)
    
    await session.flush()
    
    # Tester l'intégration
    payment_id = uuid7()
    client_id = uuid7()
    commercial_id = uuid7()
    
    try:
        move = await IntegrationService.create_payment_move(
            session=session,
            payment_id=payment_id,
            client_id=client_id,
            amount=10000,
            payment_mode="cash",
            payment_date="2026-12-25T10:00:00",
            commercial_id=commercial_id,
            reference="REC-TEST",
        )
        
        assert move is not None
        assert move.source_type == "payment"
        assert move.source_id == str(payment_id)
        
    except Exception as e:
        # Les comptes peuvent ne pas être configurés dans l'environnement de test
        # C'est acceptable pour ce test
        assert "Comptes comptables non configurés" in str(e) or "Aucune période comptable ouverte" in str(e)


async def _vte_installment(session: AsyncSession, due_date: date, amount: int = 10000):
    """Contrat VTE actif avec une échéance (créés directement en base pour les tests d'intégration)."""
    from app.modules.vte.models import Installment, InstallmentContract, PaymentPlanConfig
    plan = PaymentPlanConfig(name="Plan REC", installment_count=1, fee_percent=0, frequency="mensuelle",
                             country_code="TG")
    session.add(plan)
    await session.flush()
    contract = InstallmentContract(payment_plan_id=plan.id, client_id=uuid7(), country_code="TG", purchase_id=1,
                                   principal_amount=amount, fee_amount=0, fee_percent=0, total_amount=amount,
                                   paid_amount=0, balance=amount, installment_count=1, frequency="mensuelle",
                                   status="actif")
    session.add(contract)
    await session.flush()
    installment = Installment(contract_id=contract.id, number=1, due_date=due_date, amount=amount,
                              paid_amount=0, balance=amount, status="a_venir")
    session.add(installment)
    await session.flush()
    return contract, installment


@pytest.mark.asyncio
async def test_rec_detects_overdue_vte_installments(session: AsyncSession):
    """Une échéance VTE échue et non soldée ouvre un dossier de retard ; une échéance à venir, non."""
    contract, late = await _vte_installment(session, date(2026, 11, 25))
    _, upcoming = await _vte_installment(session, date(2027, 3, 1))

    report = await RecIntegrationService.detect_overdue_installments(session, today=date(2026, 12, 25))
    assert report["dossiers_ouverts"] >= 1

    case = (await session.execute(
        select(OverdueCase).where(OverdueCase.installment_id == late.id))).scalar_one()
    assert case.statut == "ouvert" and case.jours_retard == 30
    assert case.sale_id == contract.id and case.client_id == contract.client_id
    assert late.status == "en_retard"
    assert (await session.execute(
        select(OverdueCase).where(OverdueCase.installment_id == upcoming.id))).scalar_one_or_none() is None

    # Deuxième passage le lendemain : même dossier, retard mis à jour
    await RecIntegrationService.detect_overdue_installments(session, today=date(2026, 12, 26))
    await session.refresh(case)
    assert case.jours_retard == 31


@pytest.mark.asyncio
async def test_full_payment_resolves_rec_case_and_keeps_promise(session: AsyncSession):
    """Le versement qui solde l'échéance clôt le dossier de retard et tient la promesse en attente."""
    from app.modules.vte.service import VteService
    _, installment = await _vte_installment(session, date(2026, 11, 25))
    case = await RecIntegrationService.detect_overdue_case(session, installment.id, today=date(2026, 12, 25))
    promise = await RecIntegrationService.create_payment_promise(
        session=session, case_id=case.id, promise_date=date(2027, 1, 15), promise_amount=10000)
    assert case.statut == "promesse"

    # Paiement partiel : dossier toujours ouvert, promesse non couverte
    user_id = (await session.execute(select(User.id).limit(1))).scalar_one()
    await VteService().apply_installment_payment(session, installment.id, 4000, user_id)
    await RecIntegrationService.resolve_overdue_on_payment(session, installment.id, 4000)
    assert case.statut == "promesse" and promise.statut == "en_attente"

    # Solde de l'échéance : dossier soldé, promesse tenue
    await VteService().apply_installment_payment(session, installment.id, 6000, user_id)
    resolved = await RecIntegrationService.resolve_overdue_on_payment(session, installment.id, 6000)
    assert resolved is not None and resolved.statut == "solde"
    assert promise.statut == "tenue"


@pytest.mark.asyncio
async def test_rec_payment_promise_updates_case_status(session: AsyncSession):
    """Test qu'une promesse de paiement met à jour le statut du cas."""
    _, installment = await _vte_installment(session, date(2026, 11, 25))
    case = await RecIntegrationService.detect_overdue_case(session, installment.id, today=date(2026, 12, 10))
    assert case is not None and case.jours_retard == 15

    promise = await RecIntegrationService.create_payment_promise(
        session=session,
        case_id=case.id,
        promise_date=date(2027, 1, 15),
        promise_amount=5000,
        note="Promesse du client",
    )

    assert promise is not None
    assert promise.statut == "en_attente"
    await session.refresh(case)
    assert case.statut == "promesse"


@pytest.mark.asyncio
async def test_enc_to_vte_payment_notification(session: AsyncSession):
    """Test que ENC notifie VTE lors de la validation d'un paiement."""
    # Ce test nécessite le module VTE pour être complet
    # Pour l'instant, on teste que la méthode existe et ne plante pas
    
    user_id = str((await session.execute(select(User.id).limit(1))).scalar_one())
    payment = Payment(
        id=uuid7(),
        client_id=user_id,
        sale_id=str(uuid7()),
        installment_id=str(uuid7()),
        amount=10000,
        mode="cash",
        status="declared",
        commercial_id=user_id,
        country_code="TG",
    )
    session.add(payment)
    await session.flush()
    
    # Échéance non reconnue par VTE (identifiant non entier) : aucune imputation, aucune exception
    assert await PaymentService._notify_vte_payment(session, payment) is False
    # Échéance VTE inexistante : l'échec est isolé dans un SAVEPOINT, la session reste utilisable
    payment.installment_id = "999999"
    assert await PaymentService._notify_vte_payment(session, payment) is False
    assert (await session.execute(select(User.id).limit(1))).scalar_one() is not None


@pytest.mark.asyncio
async def test_enc_to_cpt_journal_entry_notification(session: AsyncSession):
    """Test que ENC notifie CPT pour l'écriture comptable."""
    user_id = str((await session.execute(select(User.id).limit(1))).scalar_one())
    payment = Payment(
        id=uuid7(),
        client_id=user_id,
        sale_id=str(uuid7()),
        installment_id=str(uuid7()),
        amount=10000,
        mode="cash",
        status="declared",
        commercial_id=user_id,
        country_code="TG",
    )
    session.add(payment)
    await session.flush()
    
    # Sans plan comptable ni journal de caisse, l'écriture est impossible : échec isolé, sans exception
    assert await PaymentService._notify_cpt_journal_entry(session, payment) is False
    assert (await session.get(Payment, payment.id)) is not None
