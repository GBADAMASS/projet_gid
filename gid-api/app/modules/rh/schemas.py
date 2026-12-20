"""Module RH — schémas Pydantic."""
from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import Field

from app.core.schemas import Schema


# === OrgUnit ===

class OrgUnitCreate(Schema):
    code: str = Field(..., max_length=50)
    nom: str = Field(..., max_length=200)
    parent_id: UUID | None = None
    responsable_id: UUID | None = None
    agency_id: UUID | None = None


class OrgUnitUpdate(Schema):
    nom: str | None = Field(None, max_length=200)
    parent_id: UUID | None = None
    responsable_id: UUID | None = None
    agency_id: UUID | None = None


class OrgUnitOut(Schema):
    id: UUID
    code: str
    nom: str
    parent_id: UUID | None
    responsable_id: UUID | None
    agency_id: UUID | None
    created_at: datetime
    updated_at: datetime


# === Position ===

class PositionCreate(Schema):
    code: str = Field(..., max_length=50)
    intitule: str = Field(..., max_length=200)
    org_unit_id: UUID | None = None
    grade: str | None = Field(None, max_length=50)


class PositionUpdate(Schema):
    intitule: str | None = Field(None, max_length=200)
    org_unit_id: UUID | None = None
    grade: str | None = Field(None, max_length=50)


class PositionOut(Schema):
    id: UUID
    code: str
    intitule: str
    org_unit_id: UUID | None
    grade: str | None
    created_at: datetime
    updated_at: datetime


# === Employee ===

class EmployeeCreate(Schema):
    matricule: str = Field(..., max_length=50)
    nom: str = Field(..., max_length=200)
    prenom: str = Field(..., max_length=200)
    naissance: date | None = None
    telephone: str | None = Field(None, max_length=50)
    email: str | None = Field(None, max_length=200)
    adresse: str | None = None
    date_embauche: date | None = None
    statut: str = Field(default="actif", max_length=20)
    org_unit_id: UUID | None = None
    position_id: UUID | None = None
    agency_id: UUID | None = None
    manager_id: UUID | None = None
    moyen_paiement: dict[str, Any] | None = None


class EmployeeUpdate(Schema):
    nom: str | None = Field(None, max_length=200)
    prenom: str | None = Field(None, max_length=200)
    telephone: str | None = Field(None, max_length=50)
    email: str | None = Field(None, max_length=200)
    adresse: str | None = None
    statut: str | None = Field(None, max_length=20)
    org_unit_id: UUID | None = None
    position_id: UUID | None = None
    agency_id: UUID | None = None
    manager_id: UUID | None = None
    moyen_paiement: dict[str, Any] | None = None
    reason: str | None = Field(None, min_length=3, description="Motif de la modification")


class EmployeeOut(Schema):
    id: UUID
    matricule: str
    nom: str
    prenom: str
    naissance: date | None
    telephone: str | None
    email: str | None
    adresse: str | None
    date_embauche: date | None
    statut: str
    org_unit_id: UUID | None
    position_id: UUID | None
    agency_id: UUID | None
    manager_id: UUID | None
    moyen_paiement: dict[str, Any] | None
    created_at: datetime
    updated_at: datetime


# === EmploymentContract ===

class EmploymentContractCreate(Schema):
    employee_id: UUID
    type: str = Field(..., max_length=20)
    debut: date
    fin: date | None = None
    salaire_base: int
    devise: str = Field(default="XOF", max_length=3)
    pay_structure_id: UUID | None = None
    statut: str = Field(default="actif", max_length=20)
    document: str | None = None


class EmploymentContractUpdate(Schema):
    fin: date | None = None
    salaire_base: int | None = None
    pay_structure_id: UUID | None = None
    statut: str | None = Field(None, max_length=20)
    document: str | None = None


class EmploymentContractOut(Schema):
    id: UUID
    employee_id: UUID
    type: str
    debut: date
    fin: date | None
    salaire_base: int
    devise: str
    pay_structure_id: UUID | None
    statut: str
    document: str | None
    created_at: datetime
    updated_at: datetime


# === CareerEvent ===

class CareerEventCreate(Schema):
    employee_id: UUID
    type: str = Field(..., max_length=20)
    date: date
    details: dict[str, Any] | None = None


class CareerEventOut(Schema):
    id: UUID
    employee_id: UUID
    type: str
    date: date
    details: dict[str, Any] | None
    created_at: datetime
    updated_at: datetime


# === Attendance ===

class AttendanceCreate(Schema):
    employee_id: UUID
    jour: date
    source: str = Field(..., max_length=20)
    work_day_id: UUID | None = None
    heures: float | None = None
    statut: str = Field(..., max_length=20)


class AttendanceUpdate(Schema):
    work_day_id: UUID | None = None
    heures: float | None = None
    statut: str | None = Field(None, max_length=20)


class AttendanceOut(Schema):
    id: UUID
    employee_id: UUID
    jour: date
    source: str
    work_day_id: UUID | None
    heures: float | None
    statut: str
    created_at: datetime
    updated_at: datetime


# === LeaveType ===

class LeaveTypeCreate(Schema):
    code: str = Field(..., max_length=50)
    libelle: str = Field(..., max_length=200)
    payee: bool = True
    jours_par_an: float | None = None


class LeaveTypeUpdate(Schema):
    libelle: str | None = Field(None, max_length=200)
    payee: bool | None = None
    jours_par_an: float | None = None


class LeaveTypeOut(Schema):
    id: UUID
    code: str
    libelle: str
    payee: bool
    jours_par_an: float | None
    created_at: datetime
    updated_at: datetime


# === LeaveBalance ===

class LeaveBalanceCreate(Schema):
    employee_id: UUID
    leave_type_id: UUID
    annee: int
    acquis: float = 0
    pris: float = 0


class LeaveBalanceUpdate(Schema):
    acquis: float | None = None
    pris: float | None = None


class LeaveBalanceOut(Schema):
    id: UUID
    employee_id: UUID
    leave_type_id: UUID
    annee: int
    acquis: float
    pris: float
    created_at: datetime
    updated_at: datetime


# === LeaveRequest ===

class LeaveRequestCreate(Schema):
    employee_id: UUID
    leave_type_id: UUID
    debut: date
    fin: date
    jours: float
    statut: str = Field(default="demande", max_length=20)
    approuve_par: UUID | None = None


class LeaveRequestUpdate(Schema):
    statut: str | None = Field(None, max_length=20)
    approuve_par: UUID | None = None


class LeaveRequestOut(Schema):
    id: UUID
    employee_id: UUID
    leave_type_id: UUID
    debut: date
    fin: date
    jours: float
    statut: str
    approuve_par: UUID | None
    created_at: datetime
    updated_at: datetime


# === ExpenseClaim ===

class ExpenseClaimCreate(Schema):
    employee_id: UUID
    date: date
    total: int | None = None
    statut: str = Field(default="brouillon", max_length=20)
    payslip_id: UUID | None = None


class ExpenseClaimUpdate(Schema):
    total: int | None = None
    statut: str | None = Field(None, max_length=20)
    payslip_id: UUID | None = None


class ExpenseClaimOut(Schema):
    id: UUID
    employee_id: UUID
    date: date
    total: int | None
    statut: str
    payslip_id: UUID | None
    created_at: datetime
    updated_at: datetime


# === ExpenseLine ===

class ExpenseLineCreate(Schema):
    claim_id: UUID
    nature: str = Field(..., max_length=200)
    montant: int
    justificatif: str | None = None


class ExpenseLineUpdate(Schema):
    nature: str | None = Field(None, max_length=200)
    montant: int | None = None
    justificatif: str | None = None


class ExpenseLineOut(Schema):
    id: UUID
    claim_id: UUID
    nature: str
    montant: int
    justificatif: str | None
    created_at: datetime
    updated_at: datetime


# === RecruitmentCandidate ===

class RecruitmentCandidateCreate(Schema):
    nom: str = Field(..., max_length=200)
    email: str | None = Field(None, max_length=200)
    telephone: str | None = Field(None, max_length=50)
    position_id: UUID | None = None
    statut: str = Field(default="recu", max_length=20)
    cv: str | None = None
    employee_id: UUID | None = None


class RecruitmentCandidateUpdate(Schema):
    nom: str | None = Field(None, max_length=200)
    email: str | None = Field(None, max_length=200)
    telephone: str | None = Field(None, max_length=50)
    position_id: UUID | None = None
    statut: str | None = Field(None, max_length=20)
    cv: str | None = None
    employee_id: UUID | None = None


class RecruitmentCandidateOut(Schema):
    id: UUID
    nom: str
    email: str | None
    telephone: str | None
    position_id: UUID | None
    statut: str
    cv: str | None
    employee_id: UUID | None
    created_at: datetime
    updated_at: datetime


# === RecruitmentStage ===

class RecruitmentStageCreate(Schema):
    candidate_id: UUID
    etape: str = Field(..., max_length=200)
    stage_date: date | None = None
    note: str | None = None


class RecruitmentStageOut(Schema):
    id: UUID
    candidate_id: UUID
    etape: str
    stage_date: date | None
    note: str | None
    created_at: datetime
    updated_at: datetime


# === Appraisal ===

class AppraisalCreate(Schema):
    employee_id: UUID
    periode: str = Field(..., max_length=50)
    note: float | None = None
    commentaire: str | None = None
    evaluateur_id: UUID | None = None


class AppraisalUpdate(Schema):
    note: float | None = None
    commentaire: str | None = None
    evaluateur_id: UUID | None = None


class AppraisalOut(Schema):
    id: UUID
    employee_id: UUID
    periode: str
    note: float | None
    commentaire: str | None
    evaluateur_id: UUID | None
    created_at: datetime
    updated_at: datetime


# === Training ===

class TrainingCreate(Schema):
    intitule: str = Field(..., max_length=200)
    debut: date | None = None
    fin: date | None = None
    cout: int | None = None


class TrainingUpdate(Schema):
    intitule: str | None = Field(None, max_length=200)
    debut: date | None = None
    fin: date | None = None
    cout: int | None = None


class TrainingOut(Schema):
    id: UUID
    intitule: str
    debut: date | None
    fin: date | None
    cout: int | None
    created_at: datetime
    updated_at: datetime


# === TrainingParticipant ===

class TrainingParticipantCreate(Schema):
    training_id: UUID
    employee_id: UUID


class TrainingParticipantOut(Schema):
    id: UUID
    training_id: UUID
    employee_id: UUID
    created_at: datetime
    updated_at: datetime


# === PayStructure ===

class PayStructureCreate(Schema):
    code: str = Field(..., max_length=50)
    nom: str = Field(..., max_length=200)
    pays_code: str = Field(..., max_length=50)


class PayStructureUpdate(Schema):
    nom: str | None = Field(None, max_length=200)
    pays_code: str | None = Field(None, max_length=50)


class PayStructureOut(Schema):
    id: UUID
    code: str
    nom: str
    pays_code: str
    created_at: datetime
    updated_at: datetime


# === PayStructureLine ===

class PayStructureLineCreate(Schema):
    structure_id: UUID
    code: str = Field(..., max_length=50)
    libelle: str = Field(..., max_length=200)
    type: str = Field(..., max_length=50)
    formule: str | None = None
    ordre: int = 0


class PayStructureLineUpdate(Schema):
    libelle: str | None = Field(None, max_length=200)
    type: str | None = Field(None, max_length=50)
    formule: str | None = None
    ordre: int | None = None


class PayStructureLineOut(Schema):
    id: UUID
    structure_id: UUID
    code: str
    libelle: str
    type: str
    formule: str | None
    ordre: int
    created_at: datetime
    updated_at: datetime


# === CommissionRule ===

class CommissionRuleCreate(Schema):
    code: str = Field(..., max_length=50)
    nom: str = Field(..., max_length=200)
    base: str = Field(..., max_length=50)
    taux_pct: float
    plafond: int | None = None
    valide_du: date
    valide_au: date | None = None


class CommissionRuleUpdate(Schema):
    nom: str | None = Field(None, max_length=200)
    taux_pct: float | None = None
    plafond: int | None = None
    valide_au: date | None = None


class CommissionRuleOut(Schema):
    id: UUID
    code: str
    nom: str
    base: str
    taux_pct: float
    plafond: int | None
    valide_du: date
    valide_au: date | None
    created_at: datetime
    updated_at: datetime


# === CommissionEntry ===

class CommissionEntryCreate(Schema):
    employee_id: UUID
    sale_id: UUID | None = None
    rule_id: UUID
    base_montant: int | None = None
    montant: int
    statut: str = Field(default="calculee", max_length=20)
    payslip_id: UUID | None = None


class CommissionEntryUpdate(Schema):
    statut: str | None = Field(None, max_length=20)
    payslip_id: UUID | None = None


class CommissionEntryOut(Schema):
    id: UUID
    employee_id: UUID
    sale_id: UUID | None
    rule_id: UUID
    base_montant: int | None
    montant: int
    statut: str
    payslip_id: UUID | None
    created_at: datetime
    updated_at: datetime


# === PayrollRuleSet ===

class PayrollRuleSetCreate(Schema):
    pays_code: str = Field(..., max_length=50)
    version: int
    valide_du: date
    valide_au: date | None = None
    source: str | None = Field(None, max_length=200)
    statut: str = Field(default="brouillon", max_length=20)


class PayrollRuleSetUpdate(Schema):
    valide_au: date | None = None
    source: str | None = Field(None, max_length=200)
    statut: str | None = Field(None, max_length=20)


class PayrollRuleSetOut(Schema):
    id: UUID
    pays_code: str
    version: int
    valide_du: date
    valide_au: date | None
    source: str | None
    statut: str
    created_at: datetime
    updated_at: datetime


# === PayrollRule ===

class PayrollRuleCreate(Schema):
    rule_set_id: UUID
    code: str = Field(..., max_length=50)
    libelle: str | None = Field(None, max_length=200)
    type: str = Field(..., max_length=20)
    parametres: dict[str, Any]


class PayrollRuleUpdate(Schema):
    libelle: str | None = Field(None, max_length=200)
    type: str | None = Field(None, max_length=20)
    parametres: dict[str, Any] | None = None


class PayrollRuleOut(Schema):
    id: UUID
    rule_set_id: UUID
    code: str
    libelle: str | None
    type: str
    parametres: dict[str, Any]
    created_at: datetime
    updated_at: datetime


# === PayrollRun ===

class PayrollRunCreate(Schema):
    periode: date
    rule_set_id: UUID
    statut: str = Field(default="calcul", max_length=20)
    valide_par: UUID | None = None
    valide_le: date | None = None


class PayrollRunUpdate(Schema):
    statut: str | None = Field(None, max_length=20)
    valide_par: UUID | None = None
    valide_le: date | None = None


class PayrollRunOut(Schema):
    id: UUID
    periode: date
    rule_set_id: UUID
    statut: str
    valide_par: UUID | None
    valide_le: date | None
    created_at: datetime
    updated_at: datetime


# === Payslip ===

class PayslipCreate(Schema):
    run_id: UUID
    employee_id: UUID
    brut: int | None = None
    net: int | None = None
    cotisations_salariales: int | None = None
    cotisations_patronales: int | None = None
    impot: int | None = None
    statut: str = Field(default="brouillon", max_length=20)
    rectifie_de_id: UUID | None = None
    fichier_pdf: str | None = None


class PayslipUpdate(Schema):
    brut: int | None = None
    net: int | None = None
    cotisations_salariales: int | None = None
    cotisations_patronales: int | None = None
    impot: int | None = None
    statut: str | None = Field(None, max_length=20)
    fichier_pdf: str | None = None


class PayslipOut(Schema):
    id: UUID
    run_id: UUID
    employee_id: UUID
    brut: int | None
    net: int | None
    cotisations_salariales: int | None
    cotisations_patronales: int | None
    impot: int | None
    statut: str
    rectifie_de_id: UUID | None
    fichier_pdf: str | None
    created_at: datetime
    updated_at: datetime


# === PayslipLine ===

class PayslipLineOut(Schema):
    id: UUID
    payslip_id: UUID
    code: str
    libelle: str | None
    type: str | None
    base: int | None
    taux: float | None
    montant: int
    ordre: int
    created_at: datetime
    updated_at: datetime


# === SalaryPaymentBatch ===

class SalaryPaymentBatchCreate(Schema):
    run_id: UUID
    batch_id: UUID | None = None
    statut: str = Field(default="prepare", max_length=20)
    total: int | None = None


class SalaryPaymentBatchUpdate(Schema):
    batch_id: UUID | None = None
    statut: str | None = Field(None, max_length=20)
    total: int | None = None


class SalaryPaymentBatchOut(Schema):
    id: UUID
    run_id: UUID
    batch_id: UUID | None
    statut: str
    total: int | None
    created_at: datetime
    updated_at: datetime


# === ContributionStatement ===

class ContributionStatementCreate(Schema):
    run_id: UUID
    organisme: str = Field(..., max_length=200)
    periode: date
    total: int | None = None
    fichier: str | None = None
    statut: str = Field(default="genere", max_length=20)


class ContributionStatementUpdate(Schema):
    total: int | None = None
    fichier: str | None = None
    statut: str | None = Field(None, max_length=20)


class ContributionStatementOut(Schema):
    id: UUID
    run_id: UUID
    organisme: str
    periode: date
    total: int | None
    fichier: str | None
    statut: str
    created_at: datetime
    updated_at: datetime
