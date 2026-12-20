"""Module RH — routes API."""
from uuid import UUID

from fastapi import APIRouter, Depends

from app.core import audit
from app.core.deps import Ctx, CurrentCtx, require
from app.modules.rh import schemas as s
from app.modules.rh import service as svc

router = APIRouter(prefix="/rh", tags=["RH"])


# === OrgUnit ===
@router.post("/org-units", response_model=s.OrgUnitOut)
async def create_org_unit(data: s.OrgUnitCreate, ctx: Ctx = Depends(require("rh.org_units", "create"))):
    return await svc.OrgUnitService.create(ctx.session, **data.model_dump())


@router.get("/org-units", response_model=list[s.OrgUnitOut])
async def list_org_units(ctx: Ctx = Depends(require("rh.org_units", "view"))):
    return await svc.OrgUnitService.list(ctx.session)


@router.get("/org-units/{org_unit_id}", response_model=s.OrgUnitOut)
async def get_org_unit(org_unit_id: UUID, ctx: Ctx = Depends(require("rh.org_units", "view"))):
    return await svc.OrgUnitService.get(ctx.session, org_unit_id)


@router.patch("/org-units/{org_unit_id}", response_model=s.OrgUnitOut)
async def update_org_unit(org_unit_id: UUID, data: s.OrgUnitUpdate, ctx: Ctx = Depends(require("rh.org_units", "update"))):
    return await svc.OrgUnitService.update(ctx.session, org_unit_id, **data.model_dump(exclude_unset=True))


@router.delete("/org-units/{org_unit_id}")
async def delete_org_unit(org_unit_id: UUID, ctx: Ctx = Depends(require("rh.org_units", "delete"))):
    return await svc.OrgUnitService.delete(ctx.session, org_unit_id)


# === Position ===
@router.post("/positions", response_model=s.PositionOut)
async def create_position(data: s.PositionCreate, ctx: Ctx = Depends(require("rh.positions", "create"))):
    return await svc.PositionService.create(ctx.session, **data.model_dump())


@router.get("/positions", response_model=list[s.PositionOut])
async def list_positions(ctx: Ctx = Depends(require("rh.positions", "view"))):
    return await svc.PositionService.list(ctx.session)


@router.get("/positions/{position_id}", response_model=s.PositionOut)
async def get_position(position_id: UUID, ctx: Ctx = Depends(require("rh.positions", "view"))):
    return await svc.PositionService.get(ctx.session, position_id)


@router.patch("/positions/{position_id}", response_model=s.PositionOut)
async def update_position(position_id: UUID, data: s.PositionUpdate, ctx: Ctx = Depends(require("rh.positions", "update"))):
    return await svc.PositionService.update(ctx.session, position_id, **data.model_dump(exclude_unset=True))


@router.delete("/positions/{position_id}")
async def delete_position(position_id: UUID, ctx: Ctx = Depends(require("rh.positions", "delete"))):
    return await svc.PositionService.delete(ctx.session, position_id)


# === Employee ===
@router.post("/employees", response_model=s.EmployeeOut)
async def create_employee(data: s.EmployeeCreate, ctx: Ctx = Depends(require("rh.employees", "create"))):
    return await svc.EmployeeService.create(ctx.session, **data.model_dump())


@router.get("/employees", response_model=list[s.EmployeeOut])
async def list_employees(ctx: Ctx = Depends(require("rh.employees", "view"))):
    return await svc.EmployeeService.list(ctx.session)


@router.get("/employees/{employee_id}", response_model=s.EmployeeOut)
async def get_employee(employee_id: UUID, ctx: Ctx = Depends(require("rh.employees", "view"))):
    return await svc.EmployeeService.get(ctx.session, employee_id)


@router.patch("/employees/{employee_id}", response_model=s.EmployeeOut)
async def update_employee(employee_id: UUID, data: s.EmployeeUpdate, ctx: CurrentCtx = Depends(require("rh.employees", "update"))):
    before = await svc.EmployeeService.get(ctx.session, employee_id)
    result = await svc.EmployeeService.update(ctx.session, employee_id, **data.model_dump(exclude_unset=True))
    await audit.record(
        ctx.session,
        actor=audit.Actor(user_id=ctx.principal.user_id, label=ctx.principal.full_name),
        action="employee.update",
        object_type="employee",
        object_id=employee_id,
        before=audit.snapshot(before, ["id", "matricule", "nom", "prenom", "statut"]),
        after=audit.snapshot(result, ["id", "matricule", "nom", "prenom", "statut"]),
        reason=data.reason if hasattr(data, "reason") else None,
    )
    return result


# === EmploymentContract ===
@router.post("/contracts", response_model=s.EmploymentContractOut)
async def create_contract(data: s.EmploymentContractCreate, ctx: Ctx = Depends(require("rh.contracts", "create"))):
    return await svc.EmploymentContractService.create(ctx.session, **data.model_dump())


@router.get("/contracts/{contract_id}", response_model=s.EmploymentContractOut)
async def get_contract(contract_id: UUID, ctx: Ctx = Depends(require("rh.contracts", "view"))):
    return await svc.EmploymentContractService.get(ctx.session, contract_id)


@router.get("/employees/{employee_id}/contracts", response_model=list[s.EmploymentContractOut])
async def list_employee_contracts(employee_id: UUID, ctx: Ctx = Depends(require("rh.contracts", "view"))):
    return await svc.EmploymentContractService.list_by_employee(ctx.session, employee_id)


@router.patch("/contracts/{contract_id}", response_model=s.EmploymentContractOut)
async def update_contract(contract_id: UUID, data: s.EmploymentContractUpdate, ctx: Ctx = Depends(require("rh.contracts", "update"))):
    return await svc.EmploymentContractService.update(ctx.session, contract_id, **data.model_dump(exclude_unset=True))


# === CareerEvent ===
@router.post("/career-events", response_model=s.CareerEventOut)
async def create_career_event(data: s.CareerEventCreate, ctx: Ctx = Depends(require("rh.career_events", "create"))):
    return await svc.CareerEventService.create(ctx.session, **data.model_dump())


@router.get("/career-events/{event_id}", response_model=s.CareerEventOut)
async def get_career_event(event_id: UUID, ctx: Ctx = Depends(require("rh.career_events", "view"))):
    return await svc.CareerEventService.get(ctx.session, event_id)


@router.get("/employees/{employee_id}/career-events", response_model=list[s.CareerEventOut])
async def list_employee_career_events(employee_id: UUID, ctx: Ctx = Depends(require("rh.career_events", "view"))):
    return await svc.CareerEventService.list_by_employee(ctx.session, employee_id)


# === Attendance ===
@router.post("/attendance", response_model=s.AttendanceOut)
async def create_attendance(data: s.AttendanceCreate, ctx: Ctx = Depends(require("rh.attendance", "create"))):
    return await svc.AttendanceService.create(ctx.session, **data.model_dump())


@router.get("/attendance/{attendance_id}", response_model=s.AttendanceOut)
async def get_attendance(attendance_id: UUID, ctx: Ctx = Depends(require("rh.attendance", "view"))):
    return await svc.AttendanceService.get(ctx.session, attendance_id)


@router.get("/employees/{employee_id}/attendance", response_model=list[s.AttendanceOut])
async def list_employee_attendance(employee_id: UUID, ctx: Ctx = Depends(require("rh.attendance", "view"))):
    return await svc.AttendanceService.list_by_employee(ctx.session, employee_id)


@router.patch("/attendance/{attendance_id}", response_model=s.AttendanceOut)
async def update_attendance(attendance_id: UUID, data: s.AttendanceUpdate, ctx: Ctx = Depends(require("rh.attendance", "update"))):
    return await svc.AttendanceService.update(ctx.session, attendance_id, **data.model_dump(exclude_unset=True))


# === LeaveType ===
@router.post("/leave-types", response_model=s.LeaveTypeOut)
async def create_leave_type(data: s.LeaveTypeCreate, ctx: Ctx = Depends(require("rh.leave_types", "create"))):
    return await svc.LeaveTypeService.create(ctx.session, **data.model_dump())


@router.get("/leave-types", response_model=list[s.LeaveTypeOut])
async def list_leave_types(ctx: Ctx = Depends(require("rh.leave_types", "view"))):
    return await svc.LeaveTypeService.list(ctx.session)


@router.get("/leave-types/{leave_type_id}", response_model=s.LeaveTypeOut)
async def get_leave_type(leave_type_id: UUID, ctx: Ctx = Depends(require("rh.leave_types", "view"))):
    return await svc.LeaveTypeService.get(ctx.session, leave_type_id)


@router.patch("/leave-types/{leave_type_id}", response_model=s.LeaveTypeOut)
async def update_leave_type(leave_type_id: UUID, data: s.LeaveTypeUpdate, ctx: Ctx = Depends(require("rh.leave_types", "update"))):
    return await svc.LeaveTypeService.update(ctx.session, leave_type_id, **data.model_dump(exclude_unset=True))


@router.delete("/leave-types/{leave_type_id}")
async def delete_leave_type(leave_type_id: UUID, ctx: Ctx = Depends(require("rh.leave_types", "delete"))):
    return await svc.LeaveTypeService.delete(ctx.session, leave_type_id)


# === LeaveBalance ===
@router.post("/leave-balances", response_model=s.LeaveBalanceOut)
async def create_leave_balance(data: s.LeaveBalanceCreate, ctx: Ctx = Depends(require("rh.leave_balances", "create"))):
    return await svc.LeaveBalanceService.create(ctx.session, **data.model_dump())


@router.get("/leave-balances/{balance_id}", response_model=s.LeaveBalanceOut)
async def get_leave_balance(balance_id: UUID, ctx: Ctx = Depends(require("rh.leave_balances", "view"))):
    return await svc.LeaveBalanceService.get(ctx.session, balance_id)


@router.get("/employees/{employee_id}/leave-balances", response_model=list[s.LeaveBalanceOut])
async def list_employee_leave_balances(employee_id: UUID, ctx: Ctx = Depends(require("rh.leave_balances", "view"))):
    return await svc.LeaveBalanceService.list_by_employee(ctx.session, employee_id)


@router.patch("/leave-balances/{balance_id}", response_model=s.LeaveBalanceOut)
async def update_leave_balance(balance_id: UUID, data: s.LeaveBalanceUpdate, ctx: Ctx = Depends(require("rh.leave_balances", "update"))):
    return await svc.LeaveBalanceService.update(ctx.session, balance_id, **data.model_dump(exclude_unset=True))


# === LeaveRequest ===
@router.post("/leave-requests", response_model=s.LeaveRequestOut)
async def create_leave_request(data: s.LeaveRequestCreate, ctx: Ctx = Depends(require("rh.leave_requests", "create"))):
    return await svc.LeaveRequestService.create(ctx.session, **data.model_dump())


@router.get("/leave-requests/{request_id}", response_model=s.LeaveRequestOut)
async def get_leave_request(request_id: UUID, ctx: Ctx = Depends(require("rh.leave_requests", "view"))):
    return await svc.LeaveRequestService.get(ctx.session, request_id)


@router.get("/employees/{employee_id}/leave-requests", response_model=list[s.LeaveRequestOut])
async def list_employee_leave_requests(employee_id: UUID, ctx: Ctx = Depends(require("rh.leave_requests", "view"))):
    return await svc.LeaveRequestService.list_by_employee(ctx.session, employee_id)


@router.patch("/leave-requests/{request_id}", response_model=s.LeaveRequestOut)
async def update_leave_request(request_id: UUID, data: s.LeaveRequestUpdate, ctx: Ctx = Depends(require("rh.leave_requests", "update"))):
    return await svc.LeaveRequestService.update(ctx.session, request_id, **data.model_dump(exclude_unset=True))


# === ExpenseClaim ===
@router.post("/expense-claims", response_model=s.ExpenseClaimOut)
async def create_expense_claim(data: s.ExpenseClaimCreate, ctx: Ctx = Depends(require("rh.expense_claims", "create"))):
    return await svc.ExpenseClaimService.create(ctx.session, **data.model_dump())


@router.get("/expense-claims/{claim_id}", response_model=s.ExpenseClaimOut)
async def get_expense_claim(claim_id: UUID, ctx: Ctx = Depends(require("rh.expense_claims", "view"))):
    return await svc.ExpenseClaimService.get(ctx.session, claim_id)


@router.get("/employees/{employee_id}/expense-claims", response_model=list[s.ExpenseClaimOut])
async def list_employee_expense_claims(employee_id: UUID, ctx: Ctx = Depends(require("rh.expense_claims", "view"))):
    return await svc.ExpenseClaimService.list_by_employee(ctx.session, employee_id)


@router.patch("/expense-claims/{claim_id}", response_model=s.ExpenseClaimOut)
async def update_expense_claim(claim_id: UUID, data: s.ExpenseClaimUpdate, ctx: Ctx = Depends(require("rh.expense_claims", "update"))):
    return await svc.ExpenseClaimService.update(ctx.session, claim_id, **data.model_dump(exclude_unset=True))


# === ExpenseLine ===
@router.post("/expense-lines", response_model=s.ExpenseLineOut)
async def create_expense_line(data: s.ExpenseLineCreate, ctx: Ctx = Depends(require("rh.expense_claims", "create"))):
    return await svc.ExpenseLineService.create(ctx.session, **data.model_dump())


@router.get("/expense-claims/{claim_id}/lines", response_model=list[s.ExpenseLineOut])
async def list_expense_lines(claim_id: UUID, ctx: Ctx = Depends(require("rh.expense_claims", "view"))):
    return await svc.ExpenseLineService.list_by_claim(ctx.session, claim_id)


@router.patch("/expense-lines/{line_id}", response_model=s.ExpenseLineOut)
async def update_expense_line(line_id: UUID, data: s.ExpenseLineUpdate, ctx: Ctx = Depends(require("rh.expense_claims", "update"))):
    return await svc.ExpenseLineService.update(ctx.session, line_id, **data.model_dump(exclude_unset=True))


# === RecruitmentCandidate ===
@router.post("/recruitment/candidates", response_model=s.RecruitmentCandidateOut)
async def create_candidate(data: s.RecruitmentCandidateCreate, ctx: Ctx = Depends(require("rh.recruitment", "create"))):
    return await svc.RecruitmentCandidateService.create(ctx.session, **data.model_dump())


@router.get("/recruitment/candidates", response_model=list[s.RecruitmentCandidateOut])
async def list_candidates(ctx: Ctx = Depends(require("rh.recruitment", "view"))):
    return await svc.RecruitmentCandidateService.list(ctx.session)


@router.get("/recruitment/candidates/{candidate_id}", response_model=s.RecruitmentCandidateOut)
async def get_candidate(candidate_id: UUID, ctx: Ctx = Depends(require("rh.recruitment", "view"))):
    return await svc.RecruitmentCandidateService.get(ctx.session, candidate_id)


@router.patch("/recruitment/candidates/{candidate_id}", response_model=s.RecruitmentCandidateOut)
async def update_candidate(candidate_id: UUID, data: s.RecruitmentCandidateUpdate, ctx: Ctx = Depends(require("rh.recruitment", "update"))):
    return await svc.RecruitmentCandidateService.update(ctx.session, candidate_id, **data.model_dump(exclude_unset=True))


# === RecruitmentStage ===
@router.post("/recruitment/stages", response_model=s.RecruitmentStageOut)
async def create_recruitment_stage(data: s.RecruitmentStageCreate, ctx: Ctx = Depends(require("rh.recruitment", "create"))):
    return await svc.RecruitmentStageService.create(ctx.session, **data.model_dump())


@router.get("/recruitment/candidates/{candidate_id}/stages", response_model=list[s.RecruitmentStageOut])
async def list_candidate_stages(candidate_id: UUID, ctx: Ctx = Depends(require("rh.recruitment", "view"))):
    return await svc.RecruitmentStageService.list_by_candidate(ctx.session, candidate_id)


# === Appraisal ===
@router.post("/appraisals", response_model=s.AppraisalOut)
async def create_appraisal(data: s.AppraisalCreate, ctx: Ctx = Depends(require("rh.appraisals", "create"))):
    return await svc.AppraisalService.create(ctx.session, **data.model_dump())


@router.get("/appraisals/{appraisal_id}", response_model=s.AppraisalOut)
async def get_appraisal(appraisal_id: UUID, ctx: Ctx = Depends(require("rh.appraisals", "view"))):
    return await svc.AppraisalService.get(ctx.session, appraisal_id)


@router.get("/employees/{employee_id}/appraisals", response_model=list[s.AppraisalOut])
async def list_employee_appraisals(employee_id: UUID, ctx: Ctx = Depends(require("rh.appraisals", "view"))):
    return await svc.AppraisalService.list_by_employee(ctx.session, employee_id)


@router.patch("/appraisals/{appraisal_id}", response_model=s.AppraisalOut)
async def update_appraisal(appraisal_id: UUID, data: s.AppraisalUpdate, ctx: Ctx = Depends(require("rh.appraisals", "update"))):
    return await svc.AppraisalService.update(ctx.session, appraisal_id, **data.model_dump(exclude_unset=True))


# === Training ===
@router.post("/training", response_model=s.TrainingOut)
async def create_training(data: s.TrainingCreate, ctx: Ctx = Depends(require("rh.training", "create"))):
    return await svc.TrainingService.create(ctx.session, **data.model_dump())


@router.get("/training", response_model=list[s.TrainingOut])
async def list_training(ctx: Ctx = Depends(require("rh.training", "view"))):
    return await svc.TrainingService.list(ctx.session)


@router.get("/training/{training_id}", response_model=s.TrainingOut)
async def get_training(training_id: UUID, ctx: Ctx = Depends(require("rh.training", "view"))):
    return await svc.TrainingService.get(ctx.session, training_id)


@router.patch("/training/{training_id}", response_model=s.TrainingOut)
async def update_training(training_id: UUID, data: s.TrainingUpdate, ctx: Ctx = Depends(require("rh.training", "update"))):
    return await svc.TrainingService.update(ctx.session, training_id, **data.model_dump(exclude_unset=True))


# === TrainingParticipant ===
@router.post("/training/participants", response_model=s.TrainingParticipantOut)
async def create_training_participant(data: s.TrainingParticipantCreate, ctx: Ctx = Depends(require("rh.training", "create"))):
    return await svc.TrainingParticipantService.create(ctx.session, **data.model_dump())


@router.get("/training/{training_id}/participants", response_model=list[s.TrainingParticipantOut])
async def list_training_participants(training_id: UUID, ctx: Ctx = Depends(require("rh.training", "view"))):
    return await svc.TrainingParticipantService.list_by_training(ctx.session, training_id)


# === PayStructure ===
@router.post("/pay-structures", response_model=s.PayStructureOut)
async def create_pay_structure(data: s.PayStructureCreate, ctx: Ctx = Depends(require("rh.pay_structures", "create"))):
    return await svc.PayStructureService.create(ctx.session, **data.model_dump())


@router.get("/pay-structures", response_model=list[s.PayStructureOut])
async def list_pay_structures(ctx: Ctx = Depends(require("rh.pay_structures", "view"))):
    return await svc.PayStructureService.list(ctx.session)


@router.get("/pay-structures/{structure_id}", response_model=s.PayStructureOut)
async def get_pay_structure(structure_id: UUID, ctx: Ctx = Depends(require("rh.pay_structures", "view"))):
    return await svc.PayStructureService.get(ctx.session, structure_id)


@router.patch("/pay-structures/{structure_id}", response_model=s.PayStructureOut)
async def update_pay_structure(structure_id: UUID, data: s.PayStructureUpdate, ctx: Ctx = Depends(require("rh.pay_structures", "update"))):
    return await svc.PayStructureService.update(ctx.session, structure_id, **data.model_dump(exclude_unset=True))


# === PayStructureLine ===
@router.post("/pay-structure-lines", response_model=s.PayStructureLineOut)
async def create_pay_structure_line(data: s.PayStructureLineCreate, ctx: Ctx = Depends(require("rh.pay_structures", "create"))):
    return await svc.PayStructureLineService.create(ctx.session, **data.model_dump())


@router.get("/pay-structures/{structure_id}/lines", response_model=list[s.PayStructureLineOut])
async def list_pay_structure_lines(structure_id: UUID, ctx: Ctx = Depends(require("rh.pay_structures", "view"))):
    return await svc.PayStructureLineService.list_by_structure(ctx.session, structure_id)


@router.patch("/pay-structure-lines/{line_id}", response_model=s.PayStructureLineOut)
async def update_pay_structure_line(line_id: UUID, data: s.PayStructureLineUpdate, ctx: Ctx = Depends(require("rh.pay_structures", "update"))):
    return await svc.PayStructureLineService.update(ctx.session, line_id, **data.model_dump(exclude_unset=True))


# === CommissionRule ===
@router.post("/commission-rules", response_model=s.CommissionRuleOut)
async def create_commission_rule(data: s.CommissionRuleCreate, ctx: Ctx = Depends(require("rh.commission_rules", "create"))):
    return await svc.CommissionRuleService.create(ctx.session, **data.model_dump())


@router.get("/commission-rules", response_model=list[s.CommissionRuleOut])
async def list_commission_rules(ctx: Ctx = Depends(require("rh.commission_rules", "view"))):
    return await svc.CommissionRuleService.list(ctx.session)


@router.get("/commission-rules/{rule_id}", response_model=s.CommissionRuleOut)
async def get_commission_rule(rule_id: UUID, ctx: Ctx = Depends(require("rh.commission_rules", "view"))):
    return await svc.CommissionRuleService.get(ctx.session, rule_id)


@router.patch("/commission-rules/{rule_id}", response_model=s.CommissionRuleOut)
async def update_commission_rule(rule_id: UUID, data: s.CommissionRuleUpdate, ctx: Ctx = Depends(require("rh.commission_rules", "update"))):
    return await svc.CommissionRuleService.update(ctx.session, rule_id, **data.model_dump(exclude_unset=True))


# === CommissionEntry ===
@router.post("/commission-entries", response_model=s.CommissionEntryOut)
async def create_commission_entry(data: s.CommissionEntryCreate, ctx: Ctx = Depends(require("rh.commission_entries", "create"))):
    return await svc.CommissionEntryService.create(ctx.session, **data.model_dump())


@router.get("/commission-entries/{entry_id}", response_model=s.CommissionEntryOut)
async def get_commission_entry(entry_id: UUID, ctx: Ctx = Depends(require("rh.commission_entries", "view"))):
    return await svc.CommissionEntryService.get(ctx.session, entry_id)


@router.get("/employees/{employee_id}/commission-entries", response_model=list[s.CommissionEntryOut])
async def list_employee_commission_entries(employee_id: UUID, ctx: Ctx = Depends(require("rh.commission_entries", "view"))):
    return await svc.CommissionEntryService.list_by_employee(ctx.session, employee_id)


@router.patch("/commission-entries/{entry_id}", response_model=s.CommissionEntryOut)
async def update_commission_entry(entry_id: UUID, data: s.CommissionEntryUpdate, ctx: Ctx = Depends(require("rh.commission_entries", "update"))):
    return await svc.CommissionEntryService.update(ctx.session, entry_id, **data.model_dump(exclude_unset=True))


# === PayrollRuleSet ===
@router.post("/payroll-rule-sets", response_model=s.PayrollRuleSetOut)
async def create_payroll_rule_set(data: s.PayrollRuleSetCreate, ctx: Ctx = Depends(require("rh.payroll_rule_sets", "create"))):
    return await svc.PayrollRuleSetService.create(ctx.session, **data.model_dump())


@router.get("/payroll-rule-sets", response_model=list[s.PayrollRuleSetOut])
async def list_payroll_rule_sets(ctx: Ctx = Depends(require("rh.payroll_rule_sets", "view"))):
    return await svc.PayrollRuleSetService.list(ctx.session)


@router.get("/payroll-rule-sets/{rule_set_id}", response_model=s.PayrollRuleSetOut)
async def get_payroll_rule_set(rule_set_id: UUID, ctx: Ctx = Depends(require("rh.payroll_rule_sets", "view"))):
    return await svc.PayrollRuleSetService.get(ctx.session, rule_set_id)


@router.patch("/payroll-rule-sets/{rule_set_id}", response_model=s.PayrollRuleSetOut)
async def update_payroll_rule_set(rule_set_id: UUID, data: s.PayrollRuleSetUpdate, ctx: Ctx = Depends(require("rh.payroll_rule_sets", "update"))):
    return await svc.PayrollRuleSetService.update(ctx.session, rule_set_id, **data.model_dump(exclude_unset=True))


# === PayrollRule ===
@router.post("/payroll-rules", response_model=s.PayrollRuleOut)
async def create_payroll_rule(data: s.PayrollRuleCreate, ctx: Ctx = Depends(require("rh.payroll_rules", "create"))):
    return await svc.PayrollRuleService.create(ctx.session, **data.model_dump())


@router.get("/payroll-rule-sets/{rule_set_id}/rules", response_model=list[s.PayrollRuleOut])
async def list_payroll_rules(rule_set_id: UUID, ctx: Ctx = Depends(require("rh.payroll_rules", "view"))):
    return await svc.PayrollRuleService.list_by_rule_set(ctx.session, rule_set_id)


@router.get("/payroll-rules/{rule_id}", response_model=s.PayrollRuleOut)
async def get_payroll_rule(rule_id: UUID, ctx: Ctx = Depends(require("rh.payroll_rules", "view"))):
    return await svc.PayrollRuleService.get(ctx.session, rule_id)


@router.patch("/payroll-rules/{rule_id}", response_model=s.PayrollRuleOut)
async def update_payroll_rule(rule_id: UUID, data: s.PayrollRuleUpdate, ctx: Ctx = Depends(require("rh.payroll_rules", "update"))):
    return await svc.PayrollRuleService.update(ctx.session, rule_id, **data.model_dump(exclude_unset=True))


# === PayrollRun ===
@router.post("/payroll-runs", response_model=s.PayrollRunOut)
async def create_payroll_run(data: s.PayrollRunCreate, ctx: Ctx = Depends(require("rh.payroll_runs", "create"))):
    return await svc.PayrollRunService.create(ctx.session, **data.model_dump())


@router.get("/payroll-runs", response_model=list[s.PayrollRunOut])
async def list_payroll_runs(ctx: Ctx = Depends(require("rh.payroll_runs", "view"))):
    return await svc.PayrollRunService.list(ctx.session)


@router.get("/payroll-runs/{run_id}", response_model=s.PayrollRunOut)
async def get_payroll_run(run_id: UUID, ctx: Ctx = Depends(require("rh.payroll_runs", "view"))):
    return await svc.PayrollRunService.get(ctx.session, run_id)


@router.patch("/payroll-runs/{run_id}", response_model=s.PayrollRunOut)
async def update_payroll_run(run_id: UUID, data: s.PayrollRunUpdate, ctx: Ctx = Depends(require("rh.payroll_runs", "update"))):
    return await svc.PayrollRunService.update(ctx.session, run_id, **data.model_dump(exclude_unset=True))


# === Payslip ===
@router.get("/payroll-runs/{run_id}/payslips", response_model=list[s.PayslipOut])
async def list_payslips(run_id: UUID, ctx: Ctx = Depends(require("rh.payslips", "view"))):
    return await svc.PayslipService.list_by_run(ctx.session, run_id)


@router.get("/payslips/{payslip_id}", response_model=s.PayslipOut)
async def get_payslip(payslip_id: UUID, ctx: Ctx = Depends(require("rh.payslips", "view"))):
    return await svc.PayslipService.get(ctx.session, payslip_id)


@router.get("/employees/{employee_id}/payslips", response_model=list[s.PayslipOut])
async def list_employee_payslips(employee_id: UUID, ctx: Ctx = Depends(require("rh.payslips", "view"))):
    return await svc.PayslipService.list_by_employee(ctx.session, employee_id)


@router.patch("/payslips/{payslip_id}", response_model=s.PayslipOut)
async def update_payslip(payslip_id: UUID, data: s.PayslipUpdate, ctx: Ctx = Depends(require("rh.payslips", "update"))):
    return await svc.PayslipService.update(ctx.session, payslip_id, **data.model_dump(exclude_unset=True))


# === PayslipLine ===
@router.get("/payslips/{payslip_id}/lines", response_model=list[s.PayslipLineOut])
async def list_payslip_lines(payslip_id: UUID, ctx: Ctx = Depends(require("rh.payslips", "view"))):
    return await svc.PayslipLineService.list_by_payslip(ctx.session, payslip_id)


# === SalaryPaymentBatch ===
@router.post("/salary-payment-batches", response_model=s.SalaryPaymentBatchOut)
async def create_salary_payment_batch(data: s.SalaryPaymentBatchCreate, ctx: Ctx = Depends(require("rh.salary_payment_batches", "create"))):
    return await svc.SalaryPaymentBatchService.create(ctx.session, **data.model_dump())


@router.get("/salary-payment-batches/{batch_id}", response_model=s.SalaryPaymentBatchOut)
async def get_salary_payment_batch(batch_id: UUID, ctx: Ctx = Depends(require("rh.salary_payment_batches", "view"))):
    return await svc.SalaryPaymentBatchService.get(ctx.session, batch_id)


@router.patch("/salary-payment-batches/{batch_id}", response_model=s.SalaryPaymentBatchOut)
async def update_salary_payment_batch(batch_id: UUID, data: s.SalaryPaymentBatchUpdate, ctx: Ctx = Depends(require("rh.salary_payment_batches", "update"))):
    return await svc.SalaryPaymentBatchService.update(ctx.session, batch_id, **data.model_dump(exclude_unset=True))


# === ContributionStatement ===
@router.post("/contribution-statements", response_model=s.ContributionStatementOut)
async def create_contribution_statement(data: s.ContributionStatementCreate, ctx: Ctx = Depends(require("rh.contribution_statements", "create"))):
    return await svc.ContributionStatementService.create(ctx.session, **data.model_dump())


@router.get("/contribution-statements/{statement_id}", response_model=s.ContributionStatementOut)
async def get_contribution_statement(statement_id: UUID, ctx: Ctx = Depends(require("rh.contribution_statements", "view"))):
    return await svc.ContributionStatementService.get(ctx.session, statement_id)


@router.get("/payroll-runs/{run_id}/contribution-statements", response_model=list[s.ContributionStatementOut])
async def list_contribution_statements(run_id: UUID, ctx: Ctx = Depends(require("rh.contribution_statements", "view"))):
    return await svc.ContributionStatementService.list_by_run(ctx.session, run_id)


@router.patch("/contribution-statements/{statement_id}", response_model=s.ContributionStatementOut)
async def update_contribution_statement(statement_id: UUID, data: s.ContributionStatementUpdate, ctx: Ctx = Depends(require("rh.contribution_statements", "update"))):
    return await svc.ContributionStatementService.update(ctx.session, statement_id, **data.model_dump(exclude_unset=True))
