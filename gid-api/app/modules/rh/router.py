"""Module RH — routes API."""
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends

from app.core.deps import Ctx, require
from app.modules.rh import schemas as s
from app.modules.rh import service as svc

router = APIRouter(prefix="/rh", tags=["RH"])


# === OrgUnit ===
@router.post("/org-units", response_model=s.OrgUnit, status_code=201)
async def create_org_unit(data: s.OrgUnitCreate, ctx: Annotated[Ctx, Depends(require("rh.org_units", "create"))]):
    return await svc.OrgUnitService.create(ctx.session, **data.model_dump())


@router.get("/org-units", response_model=list[s.OrgUnit])
async def list_org_units(ctx: Annotated[Ctx, Depends(require("rh.org_units", "view"))]):
    return await svc.OrgUnitService.list(ctx.session)


@router.get("/org-units/{org_unit_id}", response_model=s.OrgUnit)
async def get_org_unit(org_unit_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.org_units", "view"))]):
    return await svc.OrgUnitService.get(ctx.session, org_unit_id)


@router.patch("/org-units/{org_unit_id}", response_model=s.OrgUnit)
async def update_org_unit(org_unit_id: UUID, data: s.OrgUnitUpdate, ctx: Annotated[Ctx, Depends(require("rh.org_units", "update"))]):
    return await svc.OrgUnitService.update(ctx.session, org_unit_id, **data.model_dump(exclude_unset=True))


@router.delete("/org-units/{org_unit_id}")
async def delete_org_unit(org_unit_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.org_units", "update"))]):
    return await svc.OrgUnitService.delete(ctx.session, org_unit_id)


# === Position ===
@router.post("/positions", response_model=s.Position, status_code=201)
async def create_position(data: s.PositionCreate, ctx: Annotated[Ctx, Depends(require("rh.positions", "create"))]):
    return await svc.PositionService.create(ctx.session, **data.model_dump())


@router.get("/positions", response_model=list[s.Position])
async def list_positions(ctx: Annotated[Ctx, Depends(require("rh.positions", "view"))]):
    return await svc.PositionService.list(ctx.session)


@router.get("/positions/{position_id}", response_model=s.Position)
async def get_position(position_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.positions", "view"))]):
    return await svc.PositionService.get(ctx.session, position_id)


@router.patch("/positions/{position_id}", response_model=s.Position)
async def update_position(position_id: UUID, data: s.PositionUpdate, ctx: Annotated[Ctx, Depends(require("rh.positions", "update"))]):
    return await svc.PositionService.update(ctx.session, position_id, **data.model_dump(exclude_unset=True))


@router.delete("/positions/{position_id}")
async def delete_position(position_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.positions", "update"))]):
    return await svc.PositionService.delete(ctx.session, position_id)


# === Employee ===
@router.post("/employees", response_model=s.Employee, status_code=201)
async def create_employee(data: s.EmployeeCreate, ctx: Annotated[Ctx, Depends(require("rh.employees", "create"))]):
    return await svc.EmployeeService.create(ctx.session, **data.model_dump())


@router.get("/employees", response_model=list[s.Employee])
async def list_employees(ctx: Annotated[Ctx, Depends(require("rh.employees", "view"))]):
    return await svc.EmployeeService.list(ctx.session)


@router.get("/employees/{employee_id}", response_model=s.Employee)
async def get_employee(employee_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.employees", "view"))]):
    return await svc.EmployeeService.get(ctx.session, employee_id)


@router.patch("/employees/{employee_id}", response_model=s.Employee)
async def update_employee(employee_id: UUID, data: s.EmployeeUpdate, ctx: Annotated[Ctx, Depends(require("rh.employees", "update"))]):
    actor = ctx.principal.actor
    reason = data.reason
    kwargs = data.model_dump(exclude_unset=True, exclude={'reason'})
    return await svc.EmployeeService.update(ctx.session, employee_id, reason=reason, actor=actor, **kwargs)


# === EmploymentContract ===
@router.post("/contracts", response_model=s.EmploymentContract, status_code=201)
async def create_contract(data: s.EmploymentContractCreate, ctx: Annotated[Ctx, Depends(require("rh.contracts", "create"))]):
    return await svc.EmploymentContractService.create(ctx.session, **data.model_dump())


@router.get("/contracts/{contract_id}", response_model=s.EmploymentContract)
async def get_contract(contract_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.contracts", "view"))]):
    return await svc.EmploymentContractService.get(ctx.session, contract_id)


@router.get("/employees/{employee_id}/contracts", response_model=list[s.EmploymentContract])
async def list_employee_contracts(employee_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.contracts", "view"))]):
    return await svc.EmploymentContractService.list_by_employee(ctx.session, employee_id)


@router.patch("/contracts/{contract_id}", response_model=s.EmploymentContract)
async def update_contract(contract_id: UUID, data: s.EmploymentContractUpdate, ctx: Annotated[Ctx, Depends(require("rh.contracts", "update"))]):
    return await svc.EmploymentContractService.update(ctx.session, contract_id, **data.model_dump(exclude_unset=True))


# === CareerEvent ===
@router.post("/career-events", response_model=s.CareerEvent, status_code=201)
async def create_career_event(data: s.CareerEventCreate, ctx: Annotated[Ctx, Depends(require("rh.career_events", "create"))]):
    return await svc.CareerEventService.create(ctx.session, **data.model_dump())


@router.get("/career-events/{event_id}", response_model=s.CareerEvent)
async def get_career_event(event_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.career_events", "view"))]):
    return await svc.CareerEventService.get(ctx.session, event_id)


@router.get("/employees/{employee_id}/career-events", response_model=list[s.CareerEvent])
async def list_employee_career_events(employee_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.career_events", "view"))]):
    return await svc.CareerEventService.list_by_employee(ctx.session, employee_id)


# === Attendance ===
@router.post("/attendance", response_model=s.Attendance, status_code=201)
async def create_attendance(data: s.AttendanceCreate, ctx: Annotated[Ctx, Depends(require("rh.attendance", "create"))]):
    return await svc.AttendanceService.create(ctx.session, **data.model_dump())


@router.get("/attendance/{attendance_id}", response_model=s.Attendance)
async def get_attendance(attendance_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.attendance", "view"))]):
    return await svc.AttendanceService.get(ctx.session, attendance_id)


@router.get("/employees/{employee_id}/attendance", response_model=list[s.Attendance])
async def list_employee_attendance(employee_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.attendance", "view"))]):
    return await svc.AttendanceService.list_by_employee(ctx.session, employee_id)


@router.patch("/attendance/{attendance_id}", response_model=s.Attendance)
async def update_attendance(attendance_id: UUID, data: s.AttendanceUpdate, ctx: Annotated[Ctx, Depends(require("rh.attendance", "update"))]):
    return await svc.AttendanceService.update(ctx.session, attendance_id, **data.model_dump(exclude_unset=True))


# === LeaveType ===
@router.post("/leave-types", response_model=s.LeaveType, status_code=201)
async def create_leave_type(data: s.LeaveTypeCreate, ctx: Annotated[Ctx, Depends(require("rh.leave_types", "create"))]):
    return await svc.LeaveTypeService.create(ctx.session, **data.model_dump())


@router.get("/leave-types", response_model=list[s.LeaveType])
async def list_leave_types(ctx: Annotated[Ctx, Depends(require("rh.leave_types", "view"))]):
    return await svc.LeaveTypeService.list(ctx.session)


@router.get("/leave-types/{leave_type_id}", response_model=s.LeaveType)
async def get_leave_type(leave_type_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.leave_types", "view"))]):
    return await svc.LeaveTypeService.get(ctx.session, leave_type_id)


@router.patch("/leave-types/{leave_type_id}", response_model=s.LeaveType)
async def update_leave_type(leave_type_id: UUID, data: s.LeaveTypeUpdate, ctx: Annotated[Ctx, Depends(require("rh.leave_types", "update"))]):
    return await svc.LeaveTypeService.update(ctx.session, leave_type_id, **data.model_dump(exclude_unset=True))


@router.delete("/leave-types/{leave_type_id}")
async def delete_leave_type(leave_type_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.leave_types", "update"))]):
    return await svc.LeaveTypeService.delete(ctx.session, leave_type_id)


# === LeaveBalance ===
@router.post("/leave-balances", response_model=s.LeaveBalance, status_code=201)
async def create_leave_balance(data: s.LeaveBalanceCreate, ctx: Annotated[Ctx, Depends(require("rh.leave_balances", "create"))]):
    return await svc.LeaveBalanceService.create(ctx.session, **data.model_dump())


@router.get("/leave-balances/{balance_id}", response_model=s.LeaveBalance)
async def get_leave_balance(balance_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.leave_balances", "view"))]):
    return await svc.LeaveBalanceService.get(ctx.session, balance_id)


@router.get("/employees/{employee_id}/leave-balances", response_model=list[s.LeaveBalance])
async def list_employee_leave_balances(employee_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.leave_balances", "view"))]):
    return await svc.LeaveBalanceService.list_by_employee(ctx.session, employee_id)


@router.patch("/leave-balances/{balance_id}", response_model=s.LeaveBalance)
async def update_leave_balance(balance_id: UUID, data: s.LeaveBalanceUpdate, ctx: Annotated[Ctx, Depends(require("rh.leave_balances", "update"))]):
    return await svc.LeaveBalanceService.update(ctx.session, balance_id, **data.model_dump(exclude_unset=True))


# === LeaveRequest ===
@router.post("/leave-requests", response_model=s.LeaveRequest, status_code=201)
async def create_leave_request(data: s.LeaveRequestCreate, ctx: Annotated[Ctx, Depends(require("rh.leave_requests", "create"))]):
    return await svc.LeaveRequestService.create(ctx.session, **data.model_dump())


@router.get("/leave-requests/{request_id}", response_model=s.LeaveRequest)
async def get_leave_request(request_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.leave_requests", "view"))]):
    return await svc.LeaveRequestService.get(ctx.session, request_id)


@router.get("/employees/{employee_id}/leave-requests", response_model=list[s.LeaveRequest])
async def list_employee_leave_requests(employee_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.leave_requests", "view"))]):
    return await svc.LeaveRequestService.list_by_employee(ctx.session, employee_id)


@router.patch("/leave-requests/{request_id}", response_model=s.LeaveRequest)
async def update_leave_request(request_id: UUID, data: s.LeaveRequestUpdate, ctx: Annotated[Ctx, Depends(require("rh.leave_requests", "update"))]):
    return await svc.LeaveRequestService.update(ctx.session, request_id, **data.model_dump(exclude_unset=True))


# === ExpenseClaim ===
@router.post("/expense-claims", response_model=s.ExpenseClaim, status_code=201)
async def create_expense_claim(data: s.ExpenseClaimCreate, ctx: Annotated[Ctx, Depends(require("rh.expense_claims", "create"))]):
    return await svc.ExpenseClaimService.create(ctx.session, **data.model_dump())


@router.get("/expense-claims/{claim_id}", response_model=s.ExpenseClaim)
async def get_expense_claim(claim_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.expense_claims", "view"))]):
    return await svc.ExpenseClaimService.get(ctx.session, claim_id)


@router.get("/employees/{employee_id}/expense-claims", response_model=list[s.ExpenseClaim])
async def list_employee_expense_claims(employee_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.expense_claims", "view"))]):
    return await svc.ExpenseClaimService.list_by_employee(ctx.session, employee_id)


@router.patch("/expense-claims/{claim_id}", response_model=s.ExpenseClaim)
async def update_expense_claim(claim_id: UUID, data: s.ExpenseClaimUpdate, ctx: Annotated[Ctx, Depends(require("rh.expense_claims", "update"))]):
    return await svc.ExpenseClaimService.update(ctx.session, claim_id, **data.model_dump(exclude_unset=True))


# === ExpenseLine ===
@router.post("/expense-lines", response_model=s.ExpenseLine, status_code=201)
async def create_expense_line(data: s.ExpenseLineCreate, ctx: Annotated[Ctx, Depends(require("rh.expense_claims", "create"))]):
    return await svc.ExpenseLineService.create(ctx.session, **data.model_dump())


@router.get("/expense-claims/{claim_id}/lines", response_model=list[s.ExpenseLine])
async def list_expense_lines(claim_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.expense_claims", "view"))]):
    return await svc.ExpenseLineService.list_by_claim(ctx.session, claim_id)


@router.patch("/expense-lines/{line_id}", response_model=s.ExpenseLine)
async def update_expense_line(line_id: UUID, data: s.ExpenseLineUpdate, ctx: Annotated[Ctx, Depends(require("rh.expense_claims", "update"))]):
    return await svc.ExpenseLineService.update(ctx.session, line_id, **data.model_dump(exclude_unset=True))


# === RecruitmentCandidate ===
@router.post("/recruitment/candidates", response_model=s.RecruitmentCandidate, status_code=201)
async def create_candidate(data: s.RecruitmentCandidateCreate, ctx: Annotated[Ctx, Depends(require("rh.recruitment", "create"))]):
    return await svc.RecruitmentCandidateService.create(ctx.session, **data.model_dump())


@router.get("/recruitment/candidates", response_model=list[s.RecruitmentCandidate])
async def list_candidates(ctx: Annotated[Ctx, Depends(require("rh.recruitment", "view"))]):
    return await svc.RecruitmentCandidateService.list(ctx.session)


@router.get("/recruitment/candidates/{candidate_id}", response_model=s.RecruitmentCandidate)
async def get_candidate(candidate_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.recruitment", "view"))]):
    return await svc.RecruitmentCandidateService.get(ctx.session, candidate_id)


@router.patch("/recruitment/candidates/{candidate_id}", response_model=s.RecruitmentCandidate)
async def update_candidate(candidate_id: UUID, data: s.RecruitmentCandidateUpdate, ctx: Annotated[Ctx, Depends(require("rh.recruitment", "update"))]):
    return await svc.RecruitmentCandidateService.update(ctx.session, candidate_id, **data.model_dump(exclude_unset=True))


# === RecruitmentStage ===
@router.post("/recruitment/stages", response_model=s.RecruitmentStage, status_code=201)
async def create_recruitment_stage(data: s.RecruitmentStageCreate, ctx: Annotated[Ctx, Depends(require("rh.recruitment", "create"))]):
    return await svc.RecruitmentStageService.create(ctx.session, **data.model_dump())


@router.get("/recruitment/candidates/{candidate_id}/stages", response_model=list[s.RecruitmentStage])
async def list_candidate_stages(candidate_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.recruitment", "view"))]):
    return await svc.RecruitmentStageService.list_by_candidate(ctx.session, candidate_id)


# === Appraisal ===
@router.post("/appraisals", response_model=s.Appraisal, status_code=201)
async def create_appraisal(data: s.AppraisalCreate, ctx: Annotated[Ctx, Depends(require("rh.appraisals", "create"))]):
    return await svc.AppraisalService.create(ctx.session, **data.model_dump())


@router.get("/appraisals/{appraisal_id}", response_model=s.Appraisal)
async def get_appraisal(appraisal_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.appraisals", "view"))]):
    return await svc.AppraisalService.get(ctx.session, appraisal_id)


@router.get("/employees/{employee_id}/appraisals", response_model=list[s.Appraisal])
async def list_employee_appraisals(employee_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.appraisals", "view"))]):
    return await svc.AppraisalService.list_by_employee(ctx.session, employee_id)


@router.patch("/appraisals/{appraisal_id}", response_model=s.Appraisal)
async def update_appraisal(appraisal_id: UUID, data: s.AppraisalUpdate, ctx: Annotated[Ctx, Depends(require("rh.appraisals", "update"))]):
    return await svc.AppraisalService.update(ctx.session, appraisal_id, **data.model_dump(exclude_unset=True))


# === Training ===
@router.post("/training", response_model=s.Training, status_code=201)
async def create_training(data: s.TrainingCreate, ctx: Annotated[Ctx, Depends(require("rh.training", "create"))]):
    return await svc.TrainingService.create(ctx.session, **data.model_dump())


@router.get("/training", response_model=list[s.Training])
async def list_training(ctx: Annotated[Ctx, Depends(require("rh.training", "view"))]):
    return await svc.TrainingService.list(ctx.session)


@router.get("/training/{training_id}", response_model=s.Training)
async def get_training(training_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.training", "view"))]):
    return await svc.TrainingService.get(ctx.session, training_id)


@router.patch("/training/{training_id}", response_model=s.Training)
async def update_training(training_id: UUID, data: s.TrainingUpdate, ctx: Annotated[Ctx, Depends(require("rh.training", "update"))]):
    return await svc.TrainingService.update(ctx.session, training_id, **data.model_dump(exclude_unset=True))


# === TrainingParticipant ===
@router.post("/training/participants", response_model=s.TrainingParticipant, status_code=201)
async def create_training_participant(data: s.TrainingParticipantCreate, ctx: Annotated[Ctx, Depends(require("rh.training", "create"))]):
    return await svc.TrainingParticipantService.create(ctx.session, **data.model_dump())


@router.get("/training/{training_id}/participants", response_model=list[s.TrainingParticipant])
async def list_training_participants(training_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.training", "view"))]):
    return await svc.TrainingParticipantService.list_by_training(ctx.session, training_id)


# === PayStructure ===
@router.post("/pay-structures", response_model=s.PayStructure, status_code=201)
async def create_pay_structure(data: s.PayStructureCreate, ctx: Annotated[Ctx, Depends(require("rh.pay_structures", "create"))]):
    return await svc.PayStructureService.create(ctx.session, **data.model_dump())


@router.get("/pay-structures", response_model=list[s.PayStructure])
async def list_pay_structures(ctx: Annotated[Ctx, Depends(require("rh.pay_structures", "view"))]):
    return await svc.PayStructureService.list(ctx.session)


@router.get("/pay-structures/{structure_id}", response_model=s.PayStructure)
async def get_pay_structure(structure_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.pay_structures", "view"))]):
    return await svc.PayStructureService.get(ctx.session, structure_id)


@router.patch("/pay-structures/{structure_id}", response_model=s.PayStructure)
async def update_pay_structure(structure_id: UUID, data: s.PayStructureUpdate, ctx: Annotated[Ctx, Depends(require("rh.pay_structures", "update"))]):
    return await svc.PayStructureService.update(ctx.session, structure_id, **data.model_dump(exclude_unset=True))


# === PayStructureLine ===
@router.post("/pay-structure-lines", response_model=s.PayStructureLine, status_code=201)
async def create_pay_structure_line(data: s.PayStructureLineCreate, ctx: Annotated[Ctx, Depends(require("rh.pay_structures", "create"))]):
    return await svc.PayStructureLineService.create(ctx.session, **data.model_dump())


@router.get("/pay-structures/{structure_id}/lines", response_model=list[s.PayStructureLine])
async def list_pay_structure_lines(structure_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.pay_structures", "view"))]):
    return await svc.PayStructureLineService.list_by_structure(ctx.session, structure_id)


@router.patch("/pay-structure-lines/{line_id}", response_model=s.PayStructureLine)
async def update_pay_structure_line(line_id: UUID, data: s.PayStructureLineUpdate, ctx: Annotated[Ctx, Depends(require("rh.pay_structures", "update"))]):
    return await svc.PayStructureLineService.update(ctx.session, line_id, **data.model_dump(exclude_unset=True))


# === CommissionRule ===
@router.post("/commission-rules", response_model=s.CommissionRule, status_code=201)
async def create_commission_rule(data: s.CommissionRuleCreate, ctx: Annotated[Ctx, Depends(require("rh.commission_rules", "create"))]):
    return await svc.CommissionRuleService.create(ctx.session, **data.model_dump())


@router.get("/commission-rules", response_model=list[s.CommissionRule])
async def list_commission_rules(ctx: Annotated[Ctx, Depends(require("rh.commission_rules", "view"))]):
    return await svc.CommissionRuleService.list(ctx.session)


@router.get("/commission-rules/{rule_id}", response_model=s.CommissionRule)
async def get_commission_rule(rule_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.commission_rules", "view"))]):
    return await svc.CommissionRuleService.get(ctx.session, rule_id)


@router.patch("/commission-rules/{rule_id}", response_model=s.CommissionRule)
async def update_commission_rule(rule_id: UUID, data: s.CommissionRuleUpdate, ctx: Annotated[Ctx, Depends(require("rh.commission_rules", "update"))]):
    return await svc.CommissionRuleService.update(ctx.session, rule_id, **data.model_dump(exclude_unset=True))


# === CommissionEntry ===
@router.post("/commission-entries", response_model=s.CommissionEntry, status_code=201)
async def create_commission_entry(data: s.CommissionEntryCreate, ctx: Annotated[Ctx, Depends(require("rh.commission_entries", "create"))]):
    return await svc.CommissionEntryService.create(ctx.session, **data.model_dump())


@router.get("/commission-entries/{entry_id}", response_model=s.CommissionEntry)
async def get_commission_entry(entry_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.commission_entries", "view"))]):
    return await svc.CommissionEntryService.get(ctx.session, entry_id)


@router.get("/employees/{employee_id}/commission-entries", response_model=list[s.CommissionEntry])
async def list_employee_commission_entries(employee_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.commission_entries", "view"))]):
    return await svc.CommissionEntryService.list_by_employee(ctx.session, employee_id)


@router.patch("/commission-entries/{entry_id}", response_model=s.CommissionEntry)
async def update_commission_entry(entry_id: UUID, data: s.CommissionEntryUpdate, ctx: Annotated[Ctx, Depends(require("rh.commission_entries", "update"))]):
    return await svc.CommissionEntryService.update(ctx.session, entry_id, **data.model_dump(exclude_unset=True))


# === PayrollRuleSet ===
@router.post("/payroll-rule-sets", response_model=s.PayrollRuleSet, status_code=201)
async def create_payroll_rule_set(data: s.PayrollRuleSetCreate, ctx: Annotated[Ctx, Depends(require("rh.payroll_rules", "create"))]):
    return await svc.PayrollRuleSetService.create(ctx.session, **data.model_dump())


@router.get("/payroll-rule-sets", response_model=list[s.PayrollRuleSet])
async def list_payroll_rule_sets(ctx: Annotated[Ctx, Depends(require("rh.payroll_rules", "view"))]):
    return await svc.PayrollRuleSetService.list(ctx.session)


@router.get("/payroll-rule-sets/{rule_set_id}", response_model=s.PayrollRuleSet)
async def get_payroll_rule_set(rule_set_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.payroll_rules", "view"))]):
    return await svc.PayrollRuleSetService.get(ctx.session, rule_set_id)


@router.patch("/payroll-rule-sets/{rule_set_id}", response_model=s.PayrollRuleSet)
async def update_payroll_rule_set(rule_set_id: UUID, data: s.PayrollRuleSetUpdate, ctx: Annotated[Ctx, Depends(require("rh.payroll_rules", "update"))]):
    return await svc.PayrollRuleSetService.update(ctx.session, rule_set_id, **data.model_dump(exclude_unset=True))


# === PayrollRule ===
@router.post("/payroll-rules", response_model=s.PayrollRule, status_code=201)
async def create_payroll_rule(data: s.PayrollRuleCreate, ctx: Annotated[Ctx, Depends(require("rh.payroll_rules", "create"))]):
    return await svc.PayrollRuleService.create(ctx.session, **data.model_dump())


@router.get("/payroll-rule-sets/{rule_set_id}/rules", response_model=list[s.PayrollRule])
async def list_payroll_rules(rule_set_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.payroll_rules", "view"))]):
    return await svc.PayrollRuleService.list_by_rule_set(ctx.session, rule_set_id)


@router.patch("/payroll-rules/{rule_id}", response_model=s.PayrollRule)
async def update_payroll_rule(rule_id: UUID, data: s.PayrollRuleUpdate, ctx: Annotated[Ctx, Depends(require("rh.payroll_rules", "update"))]):
    return await svc.PayrollRuleService.update(ctx.session, rule_id, **data.model_dump(exclude_unset=True))


# === PayrollRun ===
@router.post("/payroll-runs", response_model=s.PayrollRun, status_code=201)
async def create_payroll_run(data: s.PayrollRunCreate, ctx: Annotated[Ctx, Depends(require("rh.payroll", "create"))]):
    return await svc.PayrollRunService.create(ctx.session, **data.model_dump())


@router.get("/payroll-runs", response_model=list[s.PayrollRun])
async def list_payroll_runs(ctx: Annotated[Ctx, Depends(require("rh.payroll", "view"))]):
    return await svc.PayrollRunService.list(ctx.session)


@router.get("/payroll-runs/{run_id}", response_model=s.PayrollRun)
async def get_payroll_run(run_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.payroll", "view"))]):
    return await svc.PayrollRunService.get(ctx.session, run_id)


@router.patch("/payroll-runs/{run_id}", response_model=s.PayrollRun)
async def update_payroll_run(run_id: UUID, data: s.PayrollRunUpdate, ctx: Annotated[Ctx, Depends(require("rh.payroll", "update"))]):
    return await svc.PayrollRunService.update(ctx.session, run_id, **data.model_dump(exclude_unset=True))


# === Payslip ===
@router.post("/payslips", response_model=s.Payslip, status_code=201)
async def create_payslip(data: s.PayslipCreate, ctx: Annotated[Ctx, Depends(require("rh.payroll", "create"))]):
    return await svc.PayslipService.create(ctx.session, **data.model_dump())


@router.get("/payslips/{payslip_id}", response_model=s.Payslip)
async def get_payslip(payslip_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.payroll", "view"))]):
    return await svc.PayslipService.get(ctx.session, payslip_id)


@router.get("/payroll-runs/{run_id}/payslips", response_model=list[s.Payslip])
async def list_run_payslips(run_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.payroll", "view"))]):
    return await svc.PayslipService.list_by_run(ctx.session, run_id)


@router.get("/employees/{employee_id}/payslips", response_model=list[s.Payslip])
async def list_employee_payslips(employee_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.payroll", "view"))]):
    return await svc.PayslipService.list_by_employee(ctx.session, employee_id)


@router.patch("/payslips/{payslip_id}", response_model=s.Payslip)
async def update_payslip(payslip_id: UUID, data: s.PayslipUpdate, ctx: Annotated[Ctx, Depends(require("rh.payroll", "update"))]):
    return await svc.PayslipService.update(ctx.session, payslip_id, **data.model_dump(exclude_unset=True))


# === PayslipLine ===
@router.post("/payslip-lines", response_model=s.PayslipLine, status_code=201)
async def create_payslip_line(data: s.PayslipLineCreate, ctx: Annotated[Ctx, Depends(require("rh.payroll", "create"))]):
    return await svc.PayslipLineService.create(ctx.session, **data.model_dump())


@router.get("/payslips/{payslip_id}/lines", response_model=list[s.PayslipLine])
async def list_payslip_lines(payslip_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.payroll", "view"))]):
    return await svc.PayslipLineService.list_by_payslip(ctx.session, payslip_id)


@router.patch("/payslip-lines/{line_id}", response_model=s.PayslipLine)
async def update_payslip_line(line_id: UUID, data: s.PayslipLineUpdate, ctx: Annotated[Ctx, Depends(require("rh.payroll", "update"))]):
    return await svc.PayslipLineService.update(ctx.session, line_id, **data.model_dump(exclude_unset=True))


# === SalaryPaymentBatch ===
@router.post("/salary-payment-batches", response_model=s.SalaryPaymentBatch, status_code=201)
async def create_salary_payment_batch(data: s.SalaryPaymentBatchCreate, ctx: Annotated[Ctx, Depends(require("rh.payroll", "create"))]):
    return await svc.SalaryPaymentBatchService.create(ctx.session, **data.model_dump())


@router.get("/salary-payment-batches/{batch_id}", response_model=s.SalaryPaymentBatch)
async def get_salary_payment_batch(batch_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.payroll", "view"))]):
    return await svc.SalaryPaymentBatchService.get(ctx.session, batch_id)


@router.get("/payroll-runs/{run_id}/salary-payment-batches", response_model=list[s.SalaryPaymentBatch])
async def list_run_salary_payment_batches(run_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.payroll", "view"))]):
    return await svc.SalaryPaymentBatchService.list_by_run(ctx.session, run_id)


@router.patch("/salary-payment-batches/{batch_id}", response_model=s.SalaryPaymentBatch)
async def update_salary_payment_batch(batch_id: UUID, data: s.SalaryPaymentBatchUpdate, ctx: Annotated[Ctx, Depends(require("rh.payroll", "update"))]):
    return await svc.SalaryPaymentBatchService.update(ctx.session, batch_id, **data.model_dump(exclude_unset=True))


# === ContributionStatement ===
@router.post("/contribution-statements", response_model=s.ContributionStatement, status_code=201)
async def create_contribution_statement(data: s.ContributionStatementCreate, ctx: Annotated[Ctx, Depends(require("rh.payroll", "create"))]):
    return await svc.ContributionStatementService.create(ctx.session, **data.model_dump())


@router.get("/contribution-statements/{statement_id}", response_model=s.ContributionStatement)
async def get_contribution_statement(statement_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.payroll", "view"))]):
    return await svc.ContributionStatementService.get(ctx.session, statement_id)


@router.get("/payroll-runs/{run_id}/contribution-statements", response_model=list[s.ContributionStatement])
async def list_run_contribution_statements(run_id: UUID, ctx: Annotated[Ctx, Depends(require("rh.payroll", "view"))]):
    return await svc.ContributionStatementService.list_by_run(ctx.session, run_id)


@router.patch("/contribution-statements/{statement_id}", response_model=s.ContributionStatement)
async def update_contribution_statement(statement_id: UUID, data: s.ContributionStatementUpdate, ctx: Annotated[Ctx, Depends(require("rh.payroll", "update"))]):
    return await svc.ContributionStatementService.update(ctx.session, statement_id, **data.model_dump(exclude_unset=True))
