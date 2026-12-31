"""Module RH — schémas Pydantic."""
import datetime as _dt
from datetime import date
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class Timestamped(BaseModel):
    """Champs d'horodatage communs (lecture depuis les modèles SQLAlchemy)."""
    model_config = ConfigDict(from_attributes=True)
    created_at: _dt.datetime | None = None
    updated_at: _dt.datetime | None = None


# === OrgUnit ===
class OrgUnitBase(BaseModel):
    code: str = Field(..., max_length=50)
    nom: str = Field(..., max_length=200)
    parent_id: UUID | None = None
    responsable_id: UUID | None = None
    agency_id: UUID | None = None


class OrgUnitCreate(OrgUnitBase):
    pass


class OrgUnitUpdate(BaseModel):
    nom: str | None = Field(None, max_length=200)
    parent_id: UUID | None = None
    responsable_id: UUID | None = None
    agency_id: UUID | None = None


class OrgUnit(OrgUnitBase, Timestamped):
    id: UUID


# === Position ===
class PositionBase(BaseModel):
    code: str = Field(..., max_length=50)
    intitule: str = Field(..., max_length=200)
    org_unit_id: UUID | None = None
    grade: str | None = Field(None, max_length=50)


class PositionCreate(PositionBase):
    pass


class PositionUpdate(BaseModel):
    intitule: str | None = Field(None, max_length=200)
    org_unit_id: UUID | None = None
    grade: str | None = Field(None, max_length=50)


class Position(PositionBase, Timestamped):
    id: UUID


# === Employee ===
class EmployeeBase(BaseModel):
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


class EmployeeCreate(EmployeeBase):
    pass


class EmployeeUpdate(BaseModel):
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


class Employee(EmployeeBase, Timestamped):
    id: UUID


# === EmploymentContract ===
class EmploymentContractBase(BaseModel):
    employee_id: UUID
    type: str = Field(..., max_length=20)
    debut: date
    fin: date | None = None
    salaire_base: int
    devise: str = Field(default="XOF", max_length=3)
    pay_structure_id: UUID | None = None
    statut: str = Field(default="actif", max_length=20)
    document: str | None = None


class EmploymentContractCreate(EmploymentContractBase):
    pass


class EmploymentContractUpdate(BaseModel):
    fin: date | None = None
    salaire_base: int | None = None
    pay_structure_id: UUID | None = None
    statut: str | None = Field(None, max_length=20)
    document: str | None = None


class EmploymentContract(EmploymentContractBase, Timestamped):
    id: UUID


# === CareerEvent ===
class CareerEventBase(BaseModel):
    employee_id: UUID
    type: str = Field(..., max_length=20)
    date: _dt.date
    details: dict[str, Any] | None = None


class CareerEventCreate(CareerEventBase):
    pass


class CareerEvent(CareerEventBase, Timestamped):
    id: UUID


# === Attendance ===
class AttendanceBase(BaseModel):
    employee_id: UUID
    jour: date
    source: str = Field(..., max_length=20)
    work_day_id: UUID | None = None
    heures: float | None = None
    statut: str = Field(..., max_length=20)


class AttendanceCreate(AttendanceBase):
    pass


class AttendanceUpdate(BaseModel):
    work_day_id: UUID | None = None
    heures: float | None = None
    statut: str | None = Field(None, max_length=20)


class Attendance(AttendanceBase, Timestamped):
    id: UUID


# === LeaveType ===
class LeaveTypeBase(BaseModel):
    code: str = Field(..., max_length=50)
    libelle: str = Field(..., max_length=200)
    payee: bool = True
    jours_par_an: float | None = None


class LeaveTypeCreate(LeaveTypeBase):
    pass


class LeaveTypeUpdate(BaseModel):
    libelle: str | None = Field(None, max_length=200)
    payee: bool | None = None
    jours_par_an: float | None = None


class LeaveType(LeaveTypeBase, Timestamped):
    id: UUID


# === LeaveBalance ===
class LeaveBalanceBase(BaseModel):
    employee_id: UUID
    leave_type_id: UUID
    annee: int
    acquis: float = 0
    pris: float = 0


class LeaveBalanceCreate(LeaveBalanceBase):
    pass


class LeaveBalanceUpdate(BaseModel):
    acquis: float | None = None
    pris: float | None = None


class LeaveBalance(LeaveBalanceBase, Timestamped):
    id: UUID


# === LeaveRequest ===
class LeaveRequestBase(BaseModel):
    employee_id: UUID
    leave_type_id: UUID
    debut: date
    fin: date
    jours: float
    statut: str = Field(default="demande", max_length=20)
    approuve_par: UUID | None = None


class LeaveRequestCreate(LeaveRequestBase):
    pass


class LeaveRequestUpdate(BaseModel):
    statut: str | None = Field(None, max_length=20)
    approuve_par: UUID | None = None


class LeaveRequest(LeaveRequestBase, Timestamped):
    id: UUID


# === ExpenseClaim ===
class ExpenseClaimBase(BaseModel):
    employee_id: UUID
    date: _dt.date
    total: int | None = None
    statut: str = Field(default="brouillon", max_length=20)
    payslip_id: UUID | None = None


class ExpenseClaimCreate(ExpenseClaimBase):
    pass


class ExpenseClaimUpdate(BaseModel):
    total: int | None = None
    statut: str | None = Field(None, max_length=20)
    payslip_id: UUID | None = None


class ExpenseClaim(ExpenseClaimBase, Timestamped):
    id: UUID


# === ExpenseLine ===
class ExpenseLineBase(BaseModel):
    claim_id: UUID
    nature: str = Field(..., max_length=200)
    montant: int
    justificatif: str | None = None


class ExpenseLineCreate(ExpenseLineBase):
    pass


class ExpenseLineUpdate(BaseModel):
    nature: str | None = Field(None, max_length=200)
    montant: int | None = None
    justificatif: str | None = None


class ExpenseLine(ExpenseLineBase, Timestamped):
    id: UUID


# === RecruitmentCandidate ===
class RecruitmentCandidateBase(BaseModel):
    nom: str = Field(..., max_length=200)
    email: str | None = Field(None, max_length=200)
    telephone: str | None = Field(None, max_length=50)
    position_id: UUID | None = None
    statut: str = Field(default="recu", max_length=20)
    cv: str | None = None
    employee_id: UUID | None = None


class RecruitmentCandidateCreate(RecruitmentCandidateBase):
    pass


class RecruitmentCandidateUpdate(BaseModel):
    nom: str | None = Field(None, max_length=200)
    email: str | None = Field(None, max_length=200)
    telephone: str | None = Field(None, max_length=50)
    position_id: UUID | None = None
    statut: str | None = Field(None, max_length=20)
    cv: str | None = None
    employee_id: UUID | None = None


class RecruitmentCandidate(RecruitmentCandidateBase, Timestamped):
    id: UUID


# === RecruitmentStage ===
class RecruitmentStageBase(BaseModel):
    candidate_id: UUID
    etape: str = Field(..., max_length=200)
    date: _dt.date | None = None
    note: str | None = None


class RecruitmentStageCreate(RecruitmentStageBase):
    pass


class RecruitmentStage(RecruitmentStageBase, Timestamped):
    id: UUID


# === Appraisal ===
class AppraisalBase(BaseModel):
    employee_id: UUID
    periode: str = Field(..., max_length=50)
    note: float | None = None
    commentaire: str | None = None
    evaluateur_id: UUID | None = None


class AppraisalCreate(AppraisalBase):
    pass


class AppraisalUpdate(BaseModel):
    note: float | None = None
    commentaire: str | None = None
    evaluateur_id: UUID | None = None


class Appraisal(AppraisalBase, Timestamped):
    id: UUID


# === Training ===
class TrainingBase(BaseModel):
    intitule: str = Field(..., max_length=200)
    debut: date | None = None
    fin: date | None = None
    cout: int | None = None


class TrainingCreate(TrainingBase):
    pass


class TrainingUpdate(BaseModel):
    intitule: str | None = Field(None, max_length=200)
    debut: date | None = None
    fin: date | None = None
    cout: int | None = None


class Training(TrainingBase, Timestamped):
    id: UUID


# === TrainingParticipant ===
class TrainingParticipantBase(BaseModel):
    training_id: UUID
    employee_id: UUID


class TrainingParticipantCreate(TrainingParticipantBase):
    pass


class TrainingParticipant(TrainingParticipantBase, Timestamped):
    id: UUID


# === PayStructure ===
class PayStructureBase(BaseModel):
    code: str = Field(..., max_length=50)
    nom: str = Field(..., max_length=200)
    pays_code: str = Field(..., max_length=50)


class PayStructureCreate(PayStructureBase):
    pass


class PayStructureUpdate(BaseModel):
    nom: str | None = Field(None, max_length=200)
    pays_code: str | None = Field(None, max_length=50)


class PayStructure(PayStructureBase, Timestamped):
    id: UUID


# === PayStructureLine ===
class PayStructureLineBase(BaseModel):
    structure_id: UUID
    code: str = Field(..., max_length=50)
    libelle: str = Field(..., max_length=200)
    type: str = Field(..., max_length=50)
    formule: str | None = None
    ordre: int = 0


class PayStructureLineCreate(PayStructureLineBase):
    pass


class PayStructureLineUpdate(BaseModel):
    libelle: str | None = Field(None, max_length=200)
    type: str | None = Field(None, max_length=50)
    formule: str | None = None
    ordre: int | None = None


class PayStructureLine(PayStructureLineBase, Timestamped):
    id: UUID


# === CommissionRule ===
class CommissionRuleBase(BaseModel):
    code: str = Field(..., max_length=50)
    nom: str = Field(..., max_length=200)
    base: str = Field(..., max_length=50)
    taux_pct: float
    plafond: int | None = None
    valide_du: date
    valide_au: date | None = None


class CommissionRuleCreate(CommissionRuleBase):
    pass


class CommissionRuleUpdate(BaseModel):
    nom: str | None = Field(None, max_length=200)
    taux_pct: float | None = None
    plafond: int | None = None
    valide_au: date | None = None


class CommissionRule(CommissionRuleBase, Timestamped):
    id: UUID


# === CommissionEntry ===
class CommissionEntryBase(BaseModel):
    employee_id: UUID
    sale_id: UUID | None = None
    rule_id: UUID
    base_montant: int | None = None
    montant: int
    statut: str = Field(default="calculee", max_length=20)
    payslip_id: UUID | None = None


class CommissionEntryCreate(CommissionEntryBase):
    pass


class CommissionEntryUpdate(BaseModel):
    statut: str | None = Field(None, max_length=20)
    payslip_id: UUID | None = None


class CommissionEntry(CommissionEntryBase, Timestamped):
    id: UUID


# === PayrollRuleSet ===
class PayrollRuleSetBase(BaseModel):
    pays_code: str = Field(..., max_length=50)
    version: int
    valide_du: date
    valide_au: date | None = None
    source: str | None = Field(None, max_length=200)
    statut: str = Field(default="brouillon", max_length=20)


class PayrollRuleSetCreate(PayrollRuleSetBase):
    pass


class PayrollRuleSetUpdate(BaseModel):
    valide_au: date | None = None
    source: str | None = Field(None, max_length=200)
    statut: str | None = Field(None, max_length=20)


class PayrollRuleSet(PayrollRuleSetBase, Timestamped):
    id: UUID


# === PayrollRule ===
class PayrollRuleBase(BaseModel):
    rule_set_id: UUID
    code: str = Field(..., max_length=50)
    libelle: str | None = Field(None, max_length=200)
    type: str = Field(..., max_length=20)
    parametres: dict[str, Any]


class PayrollRuleCreate(PayrollRuleBase):
    pass


class PayrollRuleUpdate(BaseModel):
    libelle: str | None = Field(None, max_length=200)
    type: str | None = Field(None, max_length=20)
    parametres: dict[str, Any] | None = None


class PayrollRule(PayrollRuleBase, Timestamped):
    id: UUID


# === PayrollRun ===
class PayrollRunBase(BaseModel):
    periode: date
    rule_set_id: UUID
    statut: str = Field(default="calcul", max_length=20)
    valide_par: UUID | None = None
    valide_le: date | None = None


class PayrollRunCreate(PayrollRunBase):
    pass


class PayrollRunUpdate(BaseModel):
    statut: str | None = Field(None, max_length=20)
    valide_par: UUID | None = None
    valide_le: date | None = None


class PayrollRun(PayrollRunBase, Timestamped):
    id: UUID


# === Payslip ===
class PayslipBase(BaseModel):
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


class PayslipCreate(PayslipBase):
    pass


class PayslipUpdate(BaseModel):
    brut: int | None = None
    net: int | None = None
    cotisations_salariales: int | None = None
    cotisations_patronales: int | None = None
    impot: int | None = None
    statut: str | None = Field(None, max_length=20)
    fichier_pdf: str | None = None


class Payslip(PayslipBase, Timestamped):
    id: UUID


# === PayslipLine ===
class PayslipLineBase(BaseModel):
    payslip_id: UUID
    code: str = Field(..., max_length=50)
    libelle: str | None = Field(None, max_length=200)
    type: str | None = Field(None, max_length=50)
    base: int | None = None
    taux: float | None = None
    montant: int
    ordre: int = 0


class PayslipLineCreate(PayslipLineBase):
    pass


class PayslipLineUpdate(BaseModel):
    libelle: str | None = Field(None, max_length=200)
    type: str | None = Field(None, max_length=50)
    base: int | None = None
    taux: float | None = None
    montant: int | None = None
    ordre: int | None = None


class PayslipLine(PayslipLineBase, Timestamped):
    id: UUID


# === SalaryPaymentBatch ===
class SalaryPaymentBatchBase(BaseModel):
    run_id: UUID
    batch_id: UUID | None = None
    statut: str = Field(default="prepare", max_length=20)
    total: int | None = None


class SalaryPaymentBatchCreate(SalaryPaymentBatchBase):
    pass


class SalaryPaymentBatchUpdate(BaseModel):
    batch_id: UUID | None = None
    statut: str | None = Field(None, max_length=20)
    total: int | None = None


class SalaryPaymentBatch(SalaryPaymentBatchBase, Timestamped):
    id: UUID


# === ContributionStatement ===
class ContributionStatementBase(BaseModel):
    run_id: UUID
    organisme: str = Field(..., max_length=200)
    periode: date
    total: int | None = None
    fichier: str | None = None
    statut: str = Field(default="genere", max_length=20)


class ContributionStatementCreate(ContributionStatementBase):
    pass


class ContributionStatementUpdate(BaseModel):
    total: int | None = None
    fichier: str | None = None
    statut: str | None = Field(None, max_length=20)


class ContributionStatement(ContributionStatementBase, Timestamped):
    id: UUID
