"""Module RH — routes API."""
from uuid import UUID

from fastapi import APIRouter, Depends

from app.core.deps import require
from app.core.deps import get_db
from app.modules.rh import schemas as s
from app.modules.rh import service as svc
from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/rh", tags=["RH"])


# === OrgUnit ===
@router.post("/org-units", response_model=s.OrgUnit)
async def create_org_unit(data: s.OrgUnitCreate, db: AsyncSession = Depends(get_db)):
    return await svc.OrgUnitService.create(db, **data.model_dump())


@router.get("/org-units", response_model=list[s.OrgUnit])
async def list_org_units(db: AsyncSession = Depends(get_db)):
    return await svc.OrgUnitService.list(db)


@router.get("/org-units/{org_unit_id}", response_model=s.OrgUnit)
async def get_org_unit(org_unit_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.OrgUnitService.get(db, org_unit_id)


@router.patch("/org-units/{org_unit_id}", response_model=s.OrgUnit)
async def update_org_unit(org_unit_id: UUID, data: s.OrgUnitUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.OrgUnitService.update(db, org_unit_id, **data.model_dump(exclude_unset=True))


@router.delete("/org-units/{org_unit_id}")
async def delete_org_unit(org_unit_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.OrgUnitService.delete(db, org_unit_id)


# === Position ===
@router.post("/positions", response_model=s.Position)
async def create_position(data: s.PositionCreate, db: AsyncSession = Depends(get_db)):
    return await svc.PositionService.create(db, **data.model_dump())


@router.get("/positions", response_model=list[s.Position])
async def list_positions(db: AsyncSession = Depends(get_db)):
    return await svc.PositionService.list(db)


@router.get("/positions/{position_id}", response_model=s.Position)
async def get_position(position_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.PositionService.get(db, position_id)


@router.patch("/positions/{position_id}", response_model=s.Position)
async def update_position(position_id: UUID, data: s.PositionUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.PositionService.update(db, position_id, **data.model_dump(exclude_unset=True))


@router.delete("/positions/{position_id}")
async def delete_position(position_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.PositionService.delete(db, position_id)


# === Employee ===
@router.post("/employees", response_model=s.Employee)
async def create_employee(data: s.EmployeeCreate, db: AsyncSession = Depends(get_db)):
    return await svc.EmployeeService.create(db, **data.model_dump())


@router.get("/employees", response_model=list[s.Employee])
async def list_employees(db: AsyncSession = Depends(get_db)):
    return await svc.EmployeeService.list(db)


@router.get("/employees/{employee_id}", response_model=s.Employee)
async def get_employee(employee_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.EmployeeService.get(db, employee_id)


@router.patch("/employees/{employee_id}", response_model=s.Employee)
async def update_employee(employee_id: UUID, data: s.EmployeeUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.EmployeeService.update(db, employee_id, **data.model_dump(exclude_unset=True))


# === EmploymentContract ===
@router.post("/contracts", response_model=s.EmploymentContract)
async def create_contract(data: s.EmploymentContractCreate, db: AsyncSession = Depends(get_db)):
    return await svc.EmploymentContractService.create(db, **data.model_dump())


@router.get("/contracts/{contract_id}", response_model=s.EmploymentContract)
async def get_contract(contract_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.EmploymentContractService.get(db, contract_id)


@router.get("/employees/{employee_id}/contracts", response_model=list[s.EmploymentContract])
async def list_employee_contracts(employee_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.EmploymentContractService.list_by_employee(db, employee_id)


@router.patch("/contracts/{contract_id}", response_model=s.EmploymentContract)
async def update_contract(contract_id: UUID, data: s.EmploymentContractUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.EmploymentContractService.update(db, contract_id, **data.model_dump(exclude_unset=True))


# === CareerEvent ===
@router.post("/career-events", response_model=s.CareerEvent)
async def create_career_event(data: s.CareerEventCreate, db: AsyncSession = Depends(get_db)):
    return await svc.CareerEventService.create(db, **data.model_dump())


@router.get("/career-events/{event_id}", response_model=s.CareerEvent)
async def get_career_event(event_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.CareerEventService.get(db, event_id)


@router.get("/employees/{employee_id}/career-events", response_model=list[s.CareerEvent])
async def list_employee_career_events(employee_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.CareerEventService.list_by_employee(db, employee_id)


# === Attendance ===
@router.post("/attendance", response_model=s.Attendance)
async def create_attendance(data: s.AttendanceCreate, db: AsyncSession = Depends(get_db)):
    return await svc.AttendanceService.create(db, **data.model_dump())


@router.get("/attendance/{attendance_id}", response_model=s.Attendance)
async def get_attendance(attendance_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.AttendanceService.get(db, attendance_id)


@router.get("/employees/{employee_id}/attendance", response_model=list[s.Attendance])
async def list_employee_attendance(employee_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.AttendanceService.list_by_employee(db, employee_id)


@router.patch("/attendance/{attendance_id}", response_model=s.Attendance)
async def update_attendance(attendance_id: UUID, data: s.AttendanceUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.AttendanceService.update(db, attendance_id, **data.model_dump(exclude_unset=True))


# === LeaveType ===
@router.post("/leave-types", response_model=s.LeaveType)
async def create_leave_type(data: s.LeaveTypeCreate, db: AsyncSession = Depends(get_db)):
    return await svc.LeaveTypeService.create(db, **data.model_dump())


@router.get("/leave-types", response_model=list[s.LeaveType])
async def list_leave_types(db: AsyncSession = Depends(get_db)):
    return await svc.LeaveTypeService.list(db)


@router.get("/leave-types/{leave_type_id}", response_model=s.LeaveType)
async def get_leave_type(leave_type_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.LeaveTypeService.get(db, leave_type_id)


@router.patch("/leave-types/{leave_type_id}", response_model=s.LeaveType)
async def update_leave_type(leave_type_id: UUID, data: s.LeaveTypeUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.LeaveTypeService.update(db, leave_type_id, **data.model_dump(exclude_unset=True))


@router.delete("/leave-types/{leave_type_id}")
async def delete_leave_type(leave_type_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.LeaveTypeService.delete(db, leave_type_id)


# === LeaveBalance ===
@router.post("/leave-balances", response_model=s.LeaveBalance)
async def create_leave_balance(data: s.LeaveBalanceCreate, db: AsyncSession = Depends(get_db)):
    return await svc.LeaveBalanceService.create(db, **data.model_dump())


@router.get("/leave-balances/{balance_id}", response_model=s.LeaveBalance)
async def get_leave_balance(balance_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.LeaveBalanceService.get(db, balance_id)


@router.get("/employees/{employee_id}/leave-balances", response_model=list[s.LeaveBalance])
async def list_employee_leave_balances(employee_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.LeaveBalanceService.list_by_employee(db, employee_id)


@router.patch("/leave-balances/{balance_id}", response_model=s.LeaveBalance)
async def update_leave_balance(balance_id: UUID, data: s.LeaveBalanceUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.LeaveBalanceService.update(db, balance_id, **data.model_dump(exclude_unset=True))


# === LeaveRequest ===
@router.post("/leave-requests", response_model=s.LeaveRequest)
async def create_leave_request(data: s.LeaveRequestCreate, db: AsyncSession = Depends(get_db)):
    return await svc.LeaveRequestService.create(db, **data.model_dump())


@router.get("/leave-requests/{request_id}", response_model=s.LeaveRequest)
async def get_leave_request(request_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.LeaveRequestService.get(db, request_id)


@router.get("/employees/{employee_id}/leave-requests", response_model=list[s.LeaveRequest])
async def list_employee_leave_requests(employee_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.LeaveRequestService.list_by_employee(db, employee_id)


@router.patch("/leave-requests/{request_id}", response_model=s.LeaveRequest)
async def update_leave_request(request_id: UUID, data: s.LeaveRequestUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.LeaveRequestService.update(db, request_id, **data.model_dump(exclude_unset=True))


# === ExpenseClaim ===
@router.post("/expense-claims", response_model=s.ExpenseClaim)
async def create_expense_claim(data: s.ExpenseClaimCreate, db: AsyncSession = Depends(get_db)):
    return await svc.ExpenseClaimService.create(db, **data.model_dump())


@router.get("/expense-claims/{claim_id}", response_model=s.ExpenseClaim)
async def get_expense_claim(claim_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.ExpenseClaimService.get(db, claim_id)


@router.get("/employees/{employee_id}/expense-claims", response_model=list[s.ExpenseClaim])
async def list_employee_expense_claims(employee_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.ExpenseClaimService.list_by_employee(db, employee_id)


@router.patch("/expense-claims/{claim_id}", response_model=s.ExpenseClaim)
async def update_expense_claim(claim_id: UUID, data: s.ExpenseClaimUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.ExpenseClaimService.update(db, claim_id, **data.model_dump(exclude_unset=True))


# === ExpenseLine ===
@router.post("/expense-lines", response_model=s.ExpenseLine)
async def create_expense_line(data: s.ExpenseLineCreate, db: AsyncSession = Depends(get_db)):
    return await svc.ExpenseLineService.create(db, **data.model_dump())


@router.get("/expense-claims/{claim_id}/lines", response_model=list[s.ExpenseLine])
async def list_expense_lines(claim_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.ExpenseLineService.list_by_claim(db, claim_id)


@router.patch("/expense-lines/{line_id}", response_model=s.ExpenseLine)
async def update_expense_line(line_id: UUID, data: s.ExpenseLineUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.ExpenseLineService.update(db, line_id, **data.model_dump(exclude_unset=True))


# === RecruitmentCandidate ===
@router.post("/recruitment/candidates", response_model=s.RecruitmentCandidate)
async def create_candidate(data: s.RecruitmentCandidateCreate, db: AsyncSession = Depends(get_db)):
    return await svc.RecruitmentCandidateService.create(db, **data.model_dump())


@router.get("/recruitment/candidates", response_model=list[s.RecruitmentCandidate])
async def list_candidates(db: AsyncSession = Depends(get_db)):
    return await svc.RecruitmentCandidateService.list(db)


@router.get("/recruitment/candidates/{candidate_id}", response_model=s.RecruitmentCandidate)
async def get_candidate(candidate_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.RecruitmentCandidateService.get(db, candidate_id)


@router.patch("/recruitment/candidates/{candidate_id}", response_model=s.RecruitmentCandidate)
async def update_candidate(candidate_id: UUID, data: s.RecruitmentCandidateUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.RecruitmentCandidateService.update(db, candidate_id, **data.model_dump(exclude_unset=True))


# === RecruitmentStage ===
@router.post("/recruitment/stages", response_model=s.RecruitmentStage)
async def create_recruitment_stage(data: s.RecruitmentStageCreate, db: AsyncSession = Depends(get_db)):
    return await svc.RecruitmentStageService.create(db, **data.model_dump())


@router.get("/recruitment/candidates/{candidate_id}/stages", response_model=list[s.RecruitmentStage])
async def list_candidate_stages(candidate_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.RecruitmentStageService.list_by_candidate(db, candidate_id)


# === Appraisal ===
@router.post("/appraisals", response_model=s.Appraisal)
async def create_appraisal(data: s.AppraisalCreate, db: AsyncSession = Depends(get_db)):
    return await svc.AppraisalService.create(db, **data.model_dump())


@router.get("/appraisals/{appraisal_id}", response_model=s.Appraisal)
async def get_appraisal(appraisal_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.AppraisalService.get(db, appraisal_id)


@router.get("/employees/{employee_id}/appraisals", response_model=list[s.Appraisal])
async def list_employee_appraisals(employee_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.AppraisalService.list_by_employee(db, employee_id)


@router.patch("/appraisals/{appraisal_id}", response_model=s.Appraisal)
async def update_appraisal(appraisal_id: UUID, data: s.AppraisalUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.AppraisalService.update(db, appraisal_id, **data.model_dump(exclude_unset=True))


# === Training ===
@router.post("/training", response_model=s.Training)
async def create_training(data: s.TrainingCreate, db: AsyncSession = Depends(get_db)):
    return await svc.TrainingService.create(db, **data.model_dump())


@router.get("/training", response_model=list[s.Training])
async def list_training(db: AsyncSession = Depends(get_db)):
    return await svc.TrainingService.list(db)


@router.get("/training/{training_id}", response_model=s.Training)
async def get_training(training_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.TrainingService.get(db, training_id)


@router.patch("/training/{training_id}", response_model=s.Training)
async def update_training(training_id: UUID, data: s.TrainingUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.TrainingService.update(db, training_id, **data.model_dump(exclude_unset=True))


# === TrainingParticipant ===
@router.post("/training/participants", response_model=s.TrainingParticipant)
async def create_training_participant(data: s.TrainingParticipantCreate, db: AsyncSession = Depends(get_db)):
    return await svc.TrainingParticipantService.create(db, **data.model_dump())


@router.get("/training/{training_id}/participants", response_model=list[s.TrainingParticipant])
async def list_training_participants(training_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.TrainingParticipantService.list_by_training(db, training_id)


# === PayStructure ===
@router.post("/pay-structures", response_model=s.PayStructure)
async def create_pay_structure(data: s.PayStructureCreate, db: AsyncSession = Depends(get_db)):
    return await svc.PayStructureService.create(db, **data.model_dump())


@router.get("/pay-structures", response_model=list[s.PayStructure])
async def list_pay_structures(db: AsyncSession = Depends(get_db)):
    return await svc.PayStructureService.list(db)


@router.get("/pay-structures/{structure_id}", response_model=s.PayStructure)
async def get_pay_structure(structure_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.PayStructureService.get(db, structure_id)


@router.patch("/pay-structures/{structure_id}", response_model=s.PayStructure)
async def update_pay_structure(structure_id: UUID, data: s.PayStructureUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.PayStructureService.update(db, structure_id, **data.model_dump(exclude_unset=True))


# === PayStructureLine ===
@router.post("/pay-structure-lines", response_model=s.PayStructureLine)
async def create_pay_structure_line(data: s.PayStructureLineCreate, db: AsyncSession = Depends(get_db)):
    return await svc.PayStructureLineService.create(db, **data.model_dump())


@router.get("/pay-structures/{structure_id}/lines", response_model=list[s.PayStructureLine])
async def list_pay_structure_lines(structure_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.PayStructureLineService.list_by_structure(db, structure_id)


@router.patch("/pay-structure-lines/{line_id}", response_model=s.PayStructureLine)
async def update_pay_structure_line(line_id: UUID, data: s.PayStructureLineUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.PayStructureLineService.update(db, line_id, **data.model_dump(exclude_unset=True))


# === CommissionRule ===
@router.post("/commission-rules", response_model=s.CommissionRule)
async def create_commission_rule(data: s.CommissionRuleCreate, db: AsyncSession = Depends(get_db)):
    return await svc.CommissionRuleService.create(db, **data.model_dump())


@router.get("/commission-rules", response_model=list[s.CommissionRule])
async def list_commission_rules(db: AsyncSession = Depends(get_db)):
    return await svc.CommissionRuleService.list(db)


@router.get("/commission-rules/{rule_id}", response_model=s.CommissionRule)
async def get_commission_rule(rule_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.CommissionRuleService.get(db, rule_id)


@router.patch("/commission-rules/{rule_id}", response_model=s.CommissionRule)
async def update_commission_rule(rule_id: UUID, data: s.CommissionRuleUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.CommissionRuleService.update(db, rule_id, **data.model_dump(exclude_unset=True))


# === CommissionEntry ===
@router.post("/commission-entries", response_model=s.CommissionEntry)
async def create_commission_entry(data: s.CommissionEntryCreate, db: AsyncSession = Depends(get_db)):
    return await svc.CommissionEntryService.create(db, **data.model_dump())


@router.get("/commission-entries/{entry_id}", response_model=s.CommissionEntry)
async def get_commission_entry(entry_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.CommissionEntryService.get(db, entry_id)


@router.get("/employees/{employee_id}/commission-entries", response_model=list[s.CommissionEntry])
async def list_employee_commission_entries(employee_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.CommissionEntryService.list_by_employee(db, employee_id)


@router.patch("/commission-entries/{entry_id}", response_model=s.CommissionEntry)
async def update_commission_entry(entry_id: UUID, data: s.CommissionEntryUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.CommissionEntryService.update(db, entry_id, **data.model_dump(exclude_unset=True))


# === PayrollRuleSet ===
@router.post("/payroll-rule-sets", response_model=s.PayrollRuleSet)
async def create_payroll_rule_set(data: s.PayrollRuleSetCreate, db: AsyncSession = Depends(get_db)):
    return await svc.PayrollRuleSetService.create(db, **data.model_dump())


@router.get("/payroll-rule-sets", response_model=list[s.PayrollRuleSet])
async def list_payroll_rule_sets(db: AsyncSession = Depends(get_db)):
    return await svc.PayrollRuleSetService.list(db)


@router.get("/payroll-rule-sets/{rule_set_id}", response_model=s.PayrollRuleSet)
async def get_payroll_rule_set(rule_set_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.PayrollRuleSetService.get(db, rule_set_id)


@router.patch("/payroll-rule-sets/{rule_set_id}", response_model=s.PayrollRuleSet)
async def update_payroll_rule_set(rule_set_id: UUID, data: s.PayrollRuleSetUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.PayrollRuleSetService.update(db, rule_set_id, **data.model_dump(exclude_unset=True))


# === PayrollRule ===
@router.post("/payroll-rules", response_model=s.PayrollRule)
async def create_payroll_rule(data: s.PayrollRuleCreate, db: AsyncSession = Depends(get_db)):
    return await svc.PayrollRuleService.create(db, **data.model_dump())


@router.get("/payroll-rule-sets/{rule_set_id}/rules", response_model=list[s.PayrollRule])
async def list_payroll_rules(rule_set_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.PayrollRuleService.list_by_rule_set(db, rule_set_id)


@router.patch("/payroll-rules/{rule_id}", response_model=s.PayrollRule)
async def update_payroll_rule(rule_id: UUID, data: s.PayrollRuleUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.PayrollRuleService.update(db, rule_id, **data.model_dump(exclude_unset=True))


# === PayrollRun ===
@router.post("/payroll-runs", response_model=s.PayrollRun)
async def create_payroll_run(data: s.PayrollRunCreate, db: AsyncSession = Depends(get_db)):
    return await svc.PayrollRunService.create(db, **data.model_dump())


@router.get("/payroll-runs", response_model=list[s.PayrollRun])
async def list_payroll_runs(db: AsyncSession = Depends(get_db)):
    return await svc.PayrollRunService.list(db)


@router.get("/payroll-runs/{run_id}", response_model=s.PayrollRun)
async def get_payroll_run(run_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.PayrollRunService.get(db, run_id)


@router.patch("/payroll-runs/{run_id}", response_model=s.PayrollRun)
async def update_payroll_run(run_id: UUID, data: s.PayrollRunUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.PayrollRunService.update(db, run_id, **data.model_dump(exclude_unset=True))


# === Payslip ===
@router.post("/payslips", response_model=s.Payslip)
async def create_payslip(data: s.PayslipCreate, db: AsyncSession = Depends(get_db)):
    return await svc.PayslipService.create(db, **data.model_dump())


@router.get("/payslips/{payslip_id}", response_model=s.Payslip)
async def get_payslip(payslip_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.PayslipService.get(db, payslip_id)


@router.get("/payroll-runs/{run_id}/payslips", response_model=list[s.Payslip])
async def list_run_payslips(run_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.PayslipService.list_by_run(db, run_id)


@router.get("/employees/{employee_id}/payslips", response_model=list[s.Payslip])
async def list_employee_payslips(employee_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.PayslipService.list_by_employee(db, employee_id)


@router.patch("/payslips/{payslip_id}", response_model=s.Payslip)
async def update_payslip(payslip_id: UUID, data: s.PayslipUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.PayslipService.update(db, payslip_id, **data.model_dump(exclude_unset=True))


# === PayslipLine ===
@router.post("/payslip-lines", response_model=s.PayslipLine)
async def create_payslip_line(data: s.PayslipLineCreate, db: AsyncSession = Depends(get_db)):
    return await svc.PayslipLineService.create(db, **data.model_dump())


@router.get("/payslips/{payslip_id}/lines", response_model=list[s.PayslipLine])
async def list_payslip_lines(payslip_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.PayslipLineService.list_by_payslip(db, payslip_id)


@router.patch("/payslip-lines/{line_id}", response_model=s.PayslipLine)
async def update_payslip_line(line_id: UUID, data: s.PayslipLineUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.PayslipLineService.update(db, line_id, **data.model_dump(exclude_unset=True))


# === SalaryPaymentBatch ===
@router.post("/salary-payment-batches", response_model=s.SalaryPaymentBatch)
async def create_salary_payment_batch(data: s.SalaryPaymentBatchCreate, db: AsyncSession = Depends(get_db)):
    return await svc.SalaryPaymentBatchService.create(db, **data.model_dump())


@router.get("/salary-payment-batches/{batch_id}", response_model=s.SalaryPaymentBatch)
async def get_salary_payment_batch(batch_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.SalaryPaymentBatchService.get(db, batch_id)


@router.get("/payroll-runs/{run_id}/salary-payment-batches", response_model=list[s.SalaryPaymentBatch])
async def list_run_salary_payment_batches(run_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.SalaryPaymentBatchService.list_by_run(db, run_id)


@router.patch("/salary-payment-batches/{batch_id}", response_model=s.SalaryPaymentBatch)
async def update_salary_payment_batch(batch_id: UUID, data: s.SalaryPaymentBatchUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.SalaryPaymentBatchService.update(db, batch_id, **data.model_dump(exclude_unset=True))


# === ContributionStatement ===
@router.post("/contribution-statements", response_model=s.ContributionStatement)
async def create_contribution_statement(data: s.ContributionStatementCreate, db: AsyncSession = Depends(get_db)):
    return await svc.ContributionStatementService.create(db, **data.model_dump())


@router.get("/contribution-statements/{statement_id}", response_model=s.ContributionStatement)
async def get_contribution_statement(statement_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.ContributionStatementService.get(db, statement_id)


@router.get("/payroll-runs/{run_id}/contribution-statements", response_model=list[s.ContributionStatement])
async def list_run_contribution_statements(run_id: UUID, db: AsyncSession = Depends(get_db)):
    return await svc.ContributionStatementService.list_by_run(db, run_id)


@router.patch("/contribution-statements/{statement_id}", response_model=s.ContributionStatement)
async def update_contribution_statement(statement_id: UUID, data: s.ContributionStatementUpdate, db: AsyncSession = Depends(get_db)):
    return await svc.ContributionStatementService.update(db, statement_id, **data.model_dump(exclude_unset=True))
