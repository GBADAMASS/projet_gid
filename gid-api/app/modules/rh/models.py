"""Module 14 · Ressources humaines et paie — tables de la base PAYS."""
from datetime import date
from typing import Any
from uuid import UUID

from sqlalchemy import (BigInteger, Boolean, CheckConstraint, Column, Date, Integer, Numeric, String,
                        Table, Text, UniqueConstraint, func, Enum as SQLEnum)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import CountryBase, Timestamps, UUIDPk

CONTRACT_TYPES = ("cdi", "cdd", "stage", "prestation")
EMPLOYEE_STATUSES = ("actif", "conge", "suspendu", "sorti")
CONTRACT_STATUSES = ("actif", "termine")
CAREER_EVENT_TYPES = ("embauche", "promotion", "mutation", "augmentation", "sortie")
ATTENDANCE_SOURCES = ("pointage", "manuel")
ATTENDANCE_STATUSES = ("present", "absent", "retard", "conge")
LEAVE_STATUSES = ("demande", "approuve", "refuse", "annule")
EXPENSE_STATUSES = ("brouillon", "soumise", "approuvee", "payee", "refusee")
CANDIDATE_STATUSES = ("recu", "entretien", "offre", "embauche", "refuse")
COMMISSION_BASES = ("vente_soldee", "encaissement", "recensement")
COMMISSION_STATUSES = ("calculee", "validee", "payee", "annulee")
PAYROLL_STATUSES = ("calcul", "controle", "valide", "paye")
PAYROLL_RULE_STATUSES = ("brouillon", "actif", "archive")
PAYROLL_RULE_TYPES = ("taux", "bareme", "plafond", "forfait")
PAYSLIP_STATUSES = ("brouillon", "valide", "rectifie")
PAYMENT_BATCH_STATUSES = ("prepare", "paye")
CONTRIBUTION_STATUSES = ("genere", "transmis")
PAY_STRUCTURE_LINE_TYPES = ("gain", "retenue", "cotisation_salariale", "cotisation_patronale", "impot")


class OrgUnit(UUIDPk, Timestamps, CountryBase):
    """Unités organisationnelles."""
    __tablename__ = "org_unit"

    code: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    nom: Mapped[str] = mapped_column(String(200), nullable=False)
    parent_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Unité parent")
    responsable_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Responsable")
    agency_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Agence")


class Position(UUIDPk, Timestamps, CountryBase):
    """Postes."""
    __tablename__ = "position"

    code: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    intitule: Mapped[str] = mapped_column(String(200), nullable=False)
    org_unit_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Unité organisationnelle")
    grade: Mapped[str | None] = mapped_column(String(50), nullable=True)


class Employee(UUIDPk, Timestamps, CountryBase):
    """Employés."""
    __tablename__ = "employee"
    __table_args__ = (
        CheckConstraint(f"statut IN {EMPLOYEE_STATUSES}", name="employee_status"),
    )

    matricule: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    nom: Mapped[str] = mapped_column(String(200), nullable=False)
    prenom: Mapped[str] = mapped_column(String(200), nullable=False)
    naissance: Mapped[date | None] = mapped_column(Date, nullable=True)
    telephone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    email: Mapped[str | None] = mapped_column(String(200), nullable=True)
    adresse: Mapped[str | None] = mapped_column(Text, nullable=True)
    date_embauche: Mapped[date | None] = mapped_column(Date, nullable=True)
    statut: Mapped[str] = mapped_column(String(20), default="actif", nullable=False)
    org_unit_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Unité organisationnelle")
    position_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Poste")
    agency_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Agence")
    manager_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Manager")
    moyen_paiement: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True, doc="Moyen de paiement")
    numero_cotisation: Mapped[bytes | None] = mapped_column(nullable=True, doc="Numéro de cotisation chiffré")


class EmploymentContract(UUIDPk, Timestamps, CountryBase):
    """Contrats de travail."""
    __tablename__ = "employment_contract"
    __table_args__ = (
        CheckConstraint(f"type IN {CONTRACT_TYPES}", name="contract_type"),
        CheckConstraint(f"statut IN {CONTRACT_STATUSES}", name="contract_status"),
    )

    employee_id: Mapped[UUID] = mapped_column(nullable=False, doc="Employé")
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    debut: Mapped[date] = mapped_column(Date, nullable=False)
    fin: Mapped[date | None] = mapped_column(Date, nullable=True)
    salaire_base: Mapped[int] = mapped_column(BigInteger, nullable=False, doc="Salaire base en FCFA")
    devise: Mapped[str] = mapped_column(String(3), default="XOF", nullable=False)
    pay_structure_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Structure de paie")
    statut: Mapped[str] = mapped_column(String(20), default="actif", nullable=False)
    document: Mapped[str | None] = mapped_column(Text, nullable=True, doc="Document du contrat")


class CareerEvent(UUIDPk, Timestamps, CountryBase):
    """Événements de carrière."""
    __tablename__ = "career_event"
    __table_args__ = (
        CheckConstraint(f"type IN {CAREER_EVENT_TYPES}", name="career_event_type"),
    )

    employee_id: Mapped[UUID] = mapped_column(nullable=False, doc="Employé")
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    details: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True, doc="Détails de l'événement")


class Attendance(UUIDPk, Timestamps, CountryBase):
    """Pointage."""
    __tablename__ = "attendance"
    __table_args__ = (
        CheckConstraint(f"source IN {ATTENDANCE_SOURCES}", name="attendance_source"),
        CheckConstraint(f"statut IN {ATTENDANCE_STATUSES}", name="attendance_status"),
        UniqueConstraint("employee_id", "jour", name="attendance_unique"),
    )

    employee_id: Mapped[UUID] = mapped_column(nullable=False, doc="Employé")
    jour: Mapped[date] = mapped_column(Date, nullable=False)
    source: Mapped[str] = mapped_column(String(20), nullable=False)
    work_day_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Jour de travail")
    heures: Mapped[float | None] = mapped_column(Numeric(18, 4), nullable=True, doc="Heures travaillées")
    statut: Mapped[str] = mapped_column(String(20), nullable=False)


class LeaveType(UUIDPk, Timestamps, CountryBase):
    """Types de congé."""
    __tablename__ = "leave_type"

    code: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    libelle: Mapped[str] = mapped_column(String(200), nullable=False)
    payee: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, doc="Congé payé ou non")
    jours_par_an: Mapped[float | None] = mapped_column(Numeric(18, 4), nullable=True, doc="Jours par an")


class LeaveBalance(UUIDPk, Timestamps, CountryBase):
    """Soldes de congé."""
    __tablename__ = "leave_balance"
    __table_args__ = (
        UniqueConstraint("employee_id", "leave_type_id", "annee", name="leave_balance_unique"),
    )

    employee_id: Mapped[UUID] = mapped_column(nullable=False, doc="Employé")
    leave_type_id: Mapped[UUID] = mapped_column(nullable=False, doc="Type de congé")
    annee: Mapped[int] = mapped_column(Integer, nullable=False, doc="Année")
    acquis: Mapped[float] = mapped_column(Numeric(18, 4), default=0, nullable=False, doc="Jours acquis")
    pris: Mapped[float] = mapped_column(Numeric(18, 4), default=0, nullable=False, doc="Jours pris")


class LeaveRequest(UUIDPk, Timestamps, CountryBase):
    """Demandes de congé."""
    __tablename__ = "leave_request"
    __table_args__ = (
        CheckConstraint(f"statut IN {LEAVE_STATUSES}", name="leave_status"),
    )

    employee_id: Mapped[UUID] = mapped_column(nullable=False, doc="Employé")
    leave_type_id: Mapped[UUID] = mapped_column(nullable=False, doc="Type de congé")
    debut: Mapped[date] = mapped_column(Date, nullable=False)
    fin: Mapped[date] = mapped_column(Date, nullable=False)
    jours: Mapped[float] = mapped_column(Numeric(18, 4), nullable=False, doc="Nombre de jours")
    statut: Mapped[str] = mapped_column(String(20), default="demande", nullable=False)
    approuve_par: Mapped[UUID | None] = mapped_column(nullable=True, doc="Approuvé par")


class ExpenseClaim(UUIDPk, Timestamps, CountryBase):
    """Notes de frais."""
    __tablename__ = "expense_claim"
    __table_args__ = (
        CheckConstraint(f"statut IN {EXPENSE_STATUSES}", name="expense_status"),
    )

    employee_id: Mapped[UUID] = mapped_column(nullable=False, doc="Employé")
    date: Mapped[date] = mapped_column(Date, nullable=False)
    total: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Total en FCFA")
    statut: Mapped[str] = mapped_column(String(20), default="brouillon", nullable=False)
    payslip_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Bulletin de paie concerné")


class ExpenseLine(UUIDPk, Timestamps, CountryBase):
    """Lignes de note de frais."""
    __tablename__ = "expense_line"

    claim_id: Mapped[UUID] = mapped_column(nullable=False, doc="Note de frais")
    nature: Mapped[str] = mapped_column(String(200), nullable=False, doc="Nature de la dépense")
    montant: Mapped[int] = mapped_column(BigInteger, nullable=False, doc="Montant en FCFA")
    justificatif: Mapped[str | None] = mapped_column(Text, nullable=True, doc="Justificatif")


class RecruitmentCandidate(UUIDPk, Timestamps, CountryBase):
    """Candidats."""
    __tablename__ = "recruitment_candidate"
    __table_args__ = (
        CheckConstraint(f"statut IN {CANDIDATE_STATUSES}", name="candidate_status"),
    )

    nom: Mapped[str] = mapped_column(String(200), nullable=False)
    email: Mapped[str | None] = mapped_column(String(200), nullable=True)
    telephone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    position_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Poste visé")
    statut: Mapped[str] = mapped_column(String(20), default="recu", nullable=False)
    cv: Mapped[str | None] = mapped_column(Text, nullable=True, doc="CV du candidat")
    employee_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Employé créé si embauché")


class RecruitmentStage(UUIDPk, Timestamps, CountryBase):
    """Étapes de recrutement."""
    __tablename__ = "recruitment_stage"

    candidate_id: Mapped[UUID] = mapped_column(nullable=False, doc="Candidat")
    etape: Mapped[str] = mapped_column(String(200), nullable=False, doc="Étape du recrutement")
    date: Mapped[date | None] = mapped_column(Date, nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True, doc="Note de l'étape")


class Appraisal(UUIDPk, Timestamps, CountryBase):
    """Évaluations."""
    __tablename__ = "appraisal"

    employee_id: Mapped[UUID] = mapped_column(nullable=False, doc="Employé")
    periode: Mapped[str] = mapped_column(String(50), nullable=False, doc="Période d'évaluation")
    note: Mapped[float | None] = mapped_column(Numeric(18, 4), nullable=True, doc="Note")
    commentaire: Mapped[str | None] = mapped_column(Text, nullable=True, doc="Commentaire")
    evaluateur_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Évaluateur")


class Training(UUIDPk, Timestamps, CountryBase):
    """Formations."""
    __tablename__ = "training"

    intitule: Mapped[str] = mapped_column(String(200), nullable=False)
    debut: Mapped[date | None] = mapped_column(Date, nullable=True)
    fin: Mapped[date | None] = mapped_column(Date, nullable=True)
    cout: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Coût en FCFA")


class TrainingParticipant(UUIDPk, Timestamps, CountryBase):
    """Participants formation."""
    __tablename__ = "training_participant"
    __table_args__ = (
        UniqueConstraint("training_id", "employee_id", name="training_participant_unique"),
    )

    training_id: Mapped[UUID] = mapped_column(nullable=False, doc="Formation")
    employee_id: Mapped[UUID] = mapped_column(nullable=False, doc="Employé participant")


class PayStructure(UUIDPk, Timestamps, CountryBase):
    """Structures de paie."""
    __tablename__ = "pay_structure"

    code: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    nom: Mapped[str] = mapped_column(String(200), nullable=False)
    pays_code: Mapped[str] = mapped_column(String(50), nullable=False, doc="Code pays")


class PayStructureLine(UUIDPk, Timestamps, CountryBase):
    """Lignes de structure de paie."""
    __tablename__ = "pay_structure_line"
    __table_args__ = (
        CheckConstraint(f"type IN {PAY_STRUCTURE_LINE_TYPES}", name="pay_structure_line_type"),
        UniqueConstraint("structure_id", "code", name="pay_structure_line_unique"),
    )

    structure_id: Mapped[UUID] = mapped_column(nullable=False, doc="Structure de paie")
    code: Mapped[str] = mapped_column(String(50), nullable=False)
    libelle: Mapped[str] = mapped_column(String(200), nullable=False)
    type: Mapped[str] = mapped_column(String(50), nullable=False)
    formule: Mapped[str | None] = mapped_column(Text, nullable=True, doc="Formule de calcul")
    ordre: Mapped[int] = mapped_column(Integer, default=0, nullable=False, doc="Ordre d'affichage")


class CommissionRule(UUIDPk, Timestamps, CountryBase):
    """Règles de commission."""
    __tablename__ = "commission_rule"
    __table_args__ = (
        CheckConstraint(f"base IN {COMMISSION_BASES}", name="commission_base"),
    )

    code: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    nom: Mapped[str] = mapped_column(String(200), nullable=False)
    base: Mapped[str] = mapped_column(String(50), nullable=False)
    taux_pct: Mapped[float] = mapped_column(Numeric(18, 4), nullable=False, doc="Taux en pourcentage")
    plafond: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Plafond en FCFA")
    valide_du: Mapped[date] = mapped_column(Date, nullable=False, doc="Date de début de validité")
    valide_au: Mapped[date | None] = mapped_column(Date, nullable=True, doc="Date de fin de validité")


class CommissionEntry(UUIDPk, Timestamps, CountryBase):
    """Entrées de commission."""
    __tablename__ = "commission_entry"
    __table_args__ = (
        CheckConstraint(f"statut IN {COMMISSION_STATUSES}", name="commission_status"),
    )

    employee_id: Mapped[UUID] = mapped_column(nullable=False, doc="Employé")
    sale_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Vente concernée")
    rule_id: Mapped[UUID] = mapped_column(nullable=False, doc="Règle de commission")
    base_montant: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Montant de base")
    montant: Mapped[int] = mapped_column(BigInteger, nullable=False, doc="Montant de commission en FCFA")
    statut: Mapped[str] = mapped_column(String(20), default="calculee", nullable=False)
    payslip_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Bulletin de paie concerné")


class PayrollRuleSet(UUIDPk, Timestamps, CountryBase):
    """Ensembles de règles de paie."""
    __tablename__ = "payroll_rule_set"
    __table_args__ = (
        CheckConstraint(f"statut IN {PAYROLL_RULE_STATUSES}", name="payroll_rule_set_status"),
        UniqueConstraint("pays_code", "version", name="payroll_rule_set_unique"),
    )

    pays_code: Mapped[str] = mapped_column(String(50), nullable=False, doc="Code pays")
    version: Mapped[int] = mapped_column(Integer, nullable=False, doc="Version")
    valide_du: Mapped[date] = mapped_column(Date, nullable=False, doc="Date de début de validité")
    valide_au: Mapped[date | None] = mapped_column(Date, nullable=True, doc="Date de fin de validité")
    source: Mapped[str | None] = mapped_column(String(200), nullable=True, doc="Source des règles")
    statut: Mapped[str] = mapped_column(String(20), default="brouillon", nullable=False)


class PayrollRule(UUIDPk, Timestamps, CountryBase):
    """Règles de paie."""
    __tablename__ = "payroll_rule"
    __table_args__ = (
        CheckConstraint(f"type IN {PAYROLL_RULE_TYPES}", name="payroll_rule_type"),
        UniqueConstraint("rule_set_id", "code", name="payroll_rule_unique"),
    )

    rule_set_id: Mapped[UUID] = mapped_column(nullable=False, doc="Ensemble de règles")
    code: Mapped[str] = mapped_column(String(50), nullable=False)
    libelle: Mapped[str | None] = mapped_column(String(200), nullable=True)
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    parametres: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, doc="Paramètres de la règle")


class PayrollRun(UUIDPk, Timestamps, CountryBase):
    """Exécutions de paie."""
    __tablename__ = "payroll_run"
    __table_args__ = (
        CheckConstraint(f"statut IN {PAYROLL_STATUSES}", name="payroll_status"),
        UniqueConstraint("periode", name="payroll_run_unique"),
    )

    periode: Mapped[date] = mapped_column(Date, nullable=False, unique=True, doc="Période de paie")
    rule_set_id: Mapped[UUID] = mapped_column(nullable=False, doc="Ensemble de règles utilisé")
    statut: Mapped[str] = mapped_column(String(20), default="calcul", nullable=False)
    valide_par: Mapped[UUID | None] = mapped_column(nullable=True, doc="Validé par")
    valide_le: Mapped[date | None] = mapped_column(Date, nullable=True, doc="Date de validation")


class Payslip(UUIDPk, Timestamps, CountryBase):
    """Bulletins de paie."""
    __tablename__ = "payslip"
    __table_args__ = (
        CheckConstraint(f"statut IN {PAYSLIP_STATUSES}", name="payslip_status"),
    )

    run_id: Mapped[UUID] = mapped_column(nullable=False, doc="Exécution de paie")
    employee_id: Mapped[UUID] = mapped_column(nullable=False, doc="Employé")
    brut: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Salaire brut en FCFA")
    net: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Salaire net en FCFA")
    cotisations_salariales: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Cotisations salariales")
    cotisations_patronales: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Cotisations patronales")
    impot: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Impôts")
    statut: Mapped[str] = mapped_column(String(20), default="brouillon", nullable=False)
    rectifie_de_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="ID du bulletin rectifié")
    fichier_pdf: Mapped[str | None] = mapped_column(Text, nullable=True, doc="Fichier PDF du bulletin")


class PayslipLine(UUIDPk, Timestamps, CountryBase):
    """Lignes de bulletin."""
    __tablename__ = "payslip_line"

    payslip_id: Mapped[UUID] = mapped_column(nullable=False, doc="Bulletin de paie")
    code: Mapped[str] = mapped_column(String(50), nullable=False)
    libelle: Mapped[str | None] = mapped_column(String(200), nullable=True)
    type: Mapped[str | None] = mapped_column(String(50), nullable=True)
    base: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Base de calcul")
    taux: Mapped[float | None] = mapped_column(Numeric(18, 4), nullable=True, doc="Taux")
    montant: Mapped[int] = mapped_column(BigInteger, nullable=False, doc="Montant en FCFA")
    ordre: Mapped[int] = mapped_column(Integer, default=0, nullable=False, doc="Ordre d'affichage")


class SalaryPaymentBatch(UUIDPk, Timestamps, CountryBase):
    """Lots de paiement salaire."""
    __tablename__ = "salary_payment_batch"
    __table_args__ = (
        CheckConstraint(f"statut IN {PAYMENT_BATCH_STATUSES}", name="salary_payment_status"),
    )

    run_id: Mapped[UUID] = mapped_column(nullable=False, doc="Exécution de paie")
    batch_id: Mapped[UUID | None] = mapped_column(nullable=True, doc="Lot de paiement CPT")
    statut: Mapped[str] = mapped_column(String(20), default="prepare", nullable=False)
    total: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Total en FCFA")


class ContributionStatement(UUIDPk, Timestamps, CountryBase):
    """Déclarations sociales."""
    __tablename__ = "contribution_statement"
    __table_args__ = (
        CheckConstraint(f"statut IN {CONTRIBUTION_STATUSES}", name="contribution_status"),
    )

    run_id: Mapped[UUID] = mapped_column(nullable=False, doc="Exécution de paie")
    organisme: Mapped[str] = mapped_column(String(200), nullable=False, doc="Organisme social")
    periode: Mapped[date] = mapped_column(Date, nullable=False, doc="Période")
    total: Mapped[int | None] = mapped_column(BigInteger, nullable=True, doc="Total en FCFA")
    fichier: Mapped[str | None] = mapped_column(Text, nullable=True, doc="Fichier de déclaration")
    statut: Mapped[str] = mapped_column(String(20), default="genere", nullable=False)
