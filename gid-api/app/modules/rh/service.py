"""Module RH — services métier."""
from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.audit import Actor, record, snapshot, SYSTEM
from app.modules.rh import models as m


# === OrgUnit ===
class OrgUnitService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.OrgUnit:
        obj = m.OrgUnit(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, org_unit_id: UUID) -> m.OrgUnit | None:
        result = await db.execute(select(m.OrgUnit).where(m.OrgUnit.id == org_unit_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list(db: AsyncSession, limit: int = 100) -> Sequence[m.OrgUnit]:
        result = await db.execute(select(m.OrgUnit).limit(limit))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, org_unit_id: UUID, **kwargs) -> m.OrgUnit | None:
        obj = await OrgUnitService.get(db, org_unit_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj

    @staticmethod
    async def delete(db: AsyncSession, org_unit_id: UUID) -> bool:
        obj = await OrgUnitService.get(db, org_unit_id)
        if obj:
            await db.delete(obj)
            await db.commit()
            return True
        return False


# === Position ===
class PositionService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.Position:
        obj = m.Position(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, position_id: UUID) -> m.Position | None:
        result = await db.execute(select(m.Position).where(m.Position.id == position_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list(db: AsyncSession, limit: int = 100) -> Sequence[m.Position]:
        result = await db.execute(select(m.Position).limit(limit))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, position_id: UUID, **kwargs) -> m.Position | None:
        obj = await PositionService.get(db, position_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj

    @staticmethod
    async def delete(db: AsyncSession, position_id: UUID) -> bool:
        obj = await PositionService.get(db, position_id)
        if obj:
            await db.delete(obj)
            await db.commit()
            return True
        return False


# === Employee ===
class EmployeeService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.Employee:
        obj = m.Employee(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, employee_id: UUID) -> m.Employee | None:
        result = await db.execute(select(m.Employee).where(m.Employee.id == employee_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list(db: AsyncSession, limit: int = 100) -> Sequence[m.Employee]:
        result = await db.execute(select(m.Employee).limit(limit))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, employee_id: UUID, reason: str | None = None, actor: Actor | None = None, **kwargs) -> m.Employee | None:
        obj = await EmployeeService.get(db, employee_id)
        if obj:
            before = snapshot(obj, ["id", "first_name", "last_name", "salary", "status"])
            for key, value in kwargs.items():
                setattr(obj, key, value)
            after = snapshot(obj, ["id", "first_name", "last_name", "salary", "status"])

            # Audit avec motif optionnel
            await record(db, actor or SYSTEM, "employee.update", "employee", employee_id,
                        before=before, after=after, reason=reason)

            await db.commit()
            await db.refresh(obj)
        return obj


# === EmploymentContract ===
class EmploymentContractService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.EmploymentContract:
        obj = m.EmploymentContract(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, contract_id: UUID) -> m.EmploymentContract | None:
        result = await db.execute(select(m.EmploymentContract).where(m.EmploymentContract.id == contract_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list_by_employee(db: AsyncSession, employee_id: UUID) -> Sequence[m.EmploymentContract]:
        result = await db.execute(select(m.EmploymentContract).where(m.EmploymentContract.employee_id == employee_id))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, contract_id: UUID, **kwargs) -> m.EmploymentContract | None:
        obj = await EmploymentContractService.get(db, contract_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === CareerEvent ===
class CareerEventService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.CareerEvent:
        obj = m.CareerEvent(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, event_id: UUID) -> m.CareerEvent | None:
        result = await db.execute(select(m.CareerEvent).where(m.CareerEvent.id == event_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list_by_employee(db: AsyncSession, employee_id: UUID) -> Sequence[m.CareerEvent]:
        result = await db.execute(select(m.CareerEvent).where(m.CareerEvent.employee_id == employee_id))
        return result.scalars().all()


# === Attendance ===
class AttendanceService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.Attendance:
        obj = m.Attendance(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, attendance_id: UUID) -> m.Attendance | None:
        result = await db.execute(select(m.Attendance).where(m.Attendance.id == attendance_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list_by_employee(db: AsyncSession, employee_id: UUID, limit: int = 100) -> Sequence[m.Attendance]:
        result = await db.execute(select(m.Attendance).where(m.Attendance.employee_id == employee_id).limit(limit))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, attendance_id: UUID, **kwargs) -> m.Attendance | None:
        obj = await AttendanceService.get(db, attendance_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === LeaveType ===
class LeaveTypeService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.LeaveType:
        obj = m.LeaveType(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, leave_type_id: UUID) -> m.LeaveType | None:
        result = await db.execute(select(m.LeaveType).where(m.LeaveType.id == leave_type_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list(db: AsyncSession, limit: int = 100) -> Sequence[m.LeaveType]:
        result = await db.execute(select(m.LeaveType).limit(limit))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, leave_type_id: UUID, **kwargs) -> m.LeaveType | None:
        obj = await LeaveTypeService.get(db, leave_type_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj

    @staticmethod
    async def delete(db: AsyncSession, leave_type_id: UUID) -> bool:
        obj = await LeaveTypeService.get(db, leave_type_id)
        if obj:
            await db.delete(obj)
            await db.commit()
            return True
        return False


# === LeaveBalance ===
class LeaveBalanceService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.LeaveBalance:
        obj = m.LeaveBalance(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, balance_id: UUID) -> m.LeaveBalance | None:
        result = await db.execute(select(m.LeaveBalance).where(m.LeaveBalance.id == balance_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list_by_employee(db: AsyncSession, employee_id: UUID) -> Sequence[m.LeaveBalance]:
        result = await db.execute(select(m.LeaveBalance).where(m.LeaveBalance.employee_id == employee_id))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, balance_id: UUID, **kwargs) -> m.LeaveBalance | None:
        obj = await LeaveBalanceService.get(db, balance_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === LeaveRequest ===
class LeaveRequestService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.LeaveRequest:
        obj = m.LeaveRequest(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, request_id: UUID) -> m.LeaveRequest | None:
        result = await db.execute(select(m.LeaveRequest).where(m.LeaveRequest.id == request_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list_by_employee(db: AsyncSession, employee_id: UUID) -> Sequence[m.LeaveRequest]:
        result = await db.execute(select(m.LeaveRequest).where(m.LeaveRequest.employee_id == employee_id))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, request_id: UUID, **kwargs) -> m.LeaveRequest | None:
        obj = await LeaveRequestService.get(db, request_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === ExpenseClaim ===
class ExpenseClaimService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.ExpenseClaim:
        obj = m.ExpenseClaim(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, claim_id: UUID) -> m.ExpenseClaim | None:
        result = await db.execute(select(m.ExpenseClaim).where(m.ExpenseClaim.id == claim_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list_by_employee(db: AsyncSession, employee_id: UUID) -> Sequence[m.ExpenseClaim]:
        result = await db.execute(select(m.ExpenseClaim).where(m.ExpenseClaim.employee_id == employee_id))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, claim_id: UUID, **kwargs) -> m.ExpenseClaim | None:
        obj = await ExpenseClaimService.get(db, claim_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === ExpenseLine ===
class ExpenseLineService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.ExpenseLine:
        obj = m.ExpenseLine(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def list_by_claim(db: AsyncSession, claim_id: UUID) -> Sequence[m.ExpenseLine]:
        result = await db.execute(select(m.ExpenseLine).where(m.ExpenseLine.claim_id == claim_id))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, line_id: UUID, **kwargs) -> m.ExpenseLine | None:
        result = await db.execute(select(m.ExpenseLine).where(m.ExpenseLine.id == line_id))
        obj = result.scalar_one_or_none()
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === RecruitmentCandidate ===
class RecruitmentCandidateService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.RecruitmentCandidate:
        obj = m.RecruitmentCandidate(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, candidate_id: UUID) -> m.RecruitmentCandidate | None:
        result = await db.execute(select(m.RecruitmentCandidate).where(m.RecruitmentCandidate.id == candidate_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list(db: AsyncSession, limit: int = 100) -> Sequence[m.RecruitmentCandidate]:
        result = await db.execute(select(m.RecruitmentCandidate).limit(limit))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, candidate_id: UUID, **kwargs) -> m.RecruitmentCandidate | None:
        obj = await RecruitmentCandidateService.get(db, candidate_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === RecruitmentStage ===
class RecruitmentStageService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.RecruitmentStage:
        obj = m.RecruitmentStage(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def list_by_candidate(db: AsyncSession, candidate_id: UUID) -> Sequence[m.RecruitmentStage]:
        result = await db.execute(select(m.RecruitmentStage).where(m.RecruitmentStage.candidate_id == candidate_id))
        return result.scalars().all()


# === Appraisal ===
class AppraisalService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.Appraisal:
        obj = m.Appraisal(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, appraisal_id: UUID) -> m.Appraisal | None:
        result = await db.execute(select(m.Appraisal).where(m.Appraisal.id == appraisal_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list_by_employee(db: AsyncSession, employee_id: UUID) -> Sequence[m.Appraisal]:
        result = await db.execute(select(m.Appraisal).where(m.Appraisal.employee_id == employee_id))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, appraisal_id: UUID, **kwargs) -> m.Appraisal | None:
        obj = await AppraisalService.get(db, appraisal_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === Training ===
class TrainingService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.Training:
        obj = m.Training(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, training_id: UUID) -> m.Training | None:
        result = await db.execute(select(m.Training).where(m.Training.id == training_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list(db: AsyncSession, limit: int = 100) -> Sequence[m.Training]:
        result = await db.execute(select(m.Training).limit(limit))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, training_id: UUID, **kwargs) -> m.Training | None:
        obj = await TrainingService.get(db, training_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === TrainingParticipant ===
class TrainingParticipantService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.TrainingParticipant:
        obj = m.TrainingParticipant(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def list_by_training(db: AsyncSession, training_id: UUID) -> Sequence[m.TrainingParticipant]:
        result = await db.execute(select(m.TrainingParticipant).where(m.TrainingParticipant.training_id == training_id))
        return result.scalars().all()


# === PayStructure ===
class PayStructureService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.PayStructure:
        obj = m.PayStructure(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, structure_id: UUID) -> m.PayStructure | None:
        result = await db.execute(select(m.PayStructure).where(m.PayStructure.id == structure_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list(db: AsyncSession, limit: int = 100) -> Sequence[m.PayStructure]:
        result = await db.execute(select(m.PayStructure).limit(limit))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, structure_id: UUID, **kwargs) -> m.PayStructure | None:
        obj = await PayStructureService.get(db, structure_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === PayStructureLine ===
class PayStructureLineService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.PayStructureLine:
        obj = m.PayStructureLine(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def list_by_structure(db: AsyncSession, structure_id: UUID) -> Sequence[m.PayStructureLine]:
        result = await db.execute(select(m.PayStructureLine).where(m.PayStructureLine.structure_id == structure_id))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, line_id: UUID, **kwargs) -> m.PayStructureLine | None:
        result = await db.execute(select(m.PayStructureLine).where(m.PayStructureLine.id == line_id))
        obj = result.scalar_one_or_none()
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === CommissionRule ===
class CommissionRuleService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.CommissionRule:
        obj = m.CommissionRule(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, rule_id: UUID) -> m.CommissionRule | None:
        result = await db.execute(select(m.CommissionRule).where(m.CommissionRule.id == rule_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list(db: AsyncSession, limit: int = 100) -> Sequence[m.CommissionRule]:
        result = await db.execute(select(m.CommissionRule).limit(limit))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, rule_id: UUID, **kwargs) -> m.CommissionRule | None:
        obj = await CommissionRuleService.get(db, rule_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === CommissionEntry ===
class CommissionEntryService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.CommissionEntry:
        obj = m.CommissionEntry(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, entry_id: UUID) -> m.CommissionEntry | None:
        result = await db.execute(select(m.CommissionEntry).where(m.CommissionEntry.id == entry_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list_by_employee(db: AsyncSession, employee_id: UUID) -> Sequence[m.CommissionEntry]:
        result = await db.execute(select(m.CommissionEntry).where(m.CommissionEntry.employee_id == employee_id))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, entry_id: UUID, **kwargs) -> m.CommissionEntry | None:
        obj = await CommissionEntryService.get(db, entry_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === PayrollRuleSet ===
class PayrollRuleSetService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.PayrollRuleSet:
        obj = m.PayrollRuleSet(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, rule_set_id: UUID) -> m.PayrollRuleSet | None:
        result = await db.execute(select(m.PayrollRuleSet).where(m.PayrollRuleSet.id == rule_set_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list(db: AsyncSession, limit: int = 100) -> Sequence[m.PayrollRuleSet]:
        result = await db.execute(select(m.PayrollRuleSet).limit(limit))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, rule_set_id: UUID, **kwargs) -> m.PayrollRuleSet | None:
        obj = await PayrollRuleSetService.get(db, rule_set_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === PayrollRule ===
class PayrollRuleService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.PayrollRule:
        obj = m.PayrollRule(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def list_by_rule_set(db: AsyncSession, rule_set_id: UUID) -> Sequence[m.PayrollRule]:
        result = await db.execute(select(m.PayrollRule).where(m.PayrollRule.rule_set_id == rule_set_id))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, rule_id: UUID, **kwargs) -> m.PayrollRule | None:
        result = await db.execute(select(m.PayrollRule).where(m.PayrollRule.id == rule_id))
        obj = result.scalar_one_or_none()
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === PayrollRun ===
class PayrollRunService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.PayrollRun:
        obj = m.PayrollRun(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, run_id: UUID) -> m.PayrollRun | None:
        result = await db.execute(select(m.PayrollRun).where(m.PayrollRun.id == run_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list(db: AsyncSession, limit: int = 100) -> Sequence[m.PayrollRun]:
        result = await db.execute(select(m.PayrollRun).limit(limit))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, run_id: UUID, **kwargs) -> m.PayrollRun | None:
        obj = await PayrollRunService.get(db, run_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === Payslip ===
class PayslipService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.Payslip:
        obj = m.Payslip(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, payslip_id: UUID) -> m.Payslip | None:
        result = await db.execute(select(m.Payslip).where(m.Payslip.id == payslip_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list_by_run(db: AsyncSession, run_id: UUID) -> Sequence[m.Payslip]:
        result = await db.execute(select(m.Payslip).where(m.Payslip.run_id == run_id))
        return result.scalars().all()

    @staticmethod
    async def list_by_employee(db: AsyncSession, employee_id: UUID) -> Sequence[m.Payslip]:
        result = await db.execute(select(m.Payslip).where(m.Payslip.employee_id == employee_id))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, payslip_id: UUID, **kwargs) -> m.Payslip | None:
        obj = await PayslipService.get(db, payslip_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === PayslipLine ===
class PayslipLineService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.PayslipLine:
        obj = m.PayslipLine(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def list_by_payslip(db: AsyncSession, payslip_id: UUID) -> Sequence[m.PayslipLine]:
        result = await db.execute(select(m.PayslipLine).where(m.PayslipLine.payslip_id == payslip_id))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, line_id: UUID, **kwargs) -> m.PayslipLine | None:
        result = await db.execute(select(m.PayslipLine).where(m.PayslipLine.id == line_id))
        obj = result.scalar_one_or_none()
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === SalaryPaymentBatch ===
class SalaryPaymentBatchService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.SalaryPaymentBatch:
        obj = m.SalaryPaymentBatch(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, batch_id: UUID) -> m.SalaryPaymentBatch | None:
        result = await db.execute(select(m.SalaryPaymentBatch).where(m.SalaryPaymentBatch.id == batch_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list_by_run(db: AsyncSession, run_id: UUID) -> Sequence[m.SalaryPaymentBatch]:
        result = await db.execute(select(m.SalaryPaymentBatch).where(m.SalaryPaymentBatch.run_id == run_id))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, batch_id: UUID, **kwargs) -> m.SalaryPaymentBatch | None:
        obj = await SalaryPaymentBatchService.get(db, batch_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj


# === ContributionStatement ===
class ContributionStatementService:
    @staticmethod
    async def create(db: AsyncSession, **kwargs) -> m.ContributionStatement:
        obj = m.ContributionStatement(**kwargs)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj

    @staticmethod
    async def get(db: AsyncSession, statement_id: UUID) -> m.ContributionStatement | None:
        result = await db.execute(select(m.ContributionStatement).where(m.ContributionStatement.id == statement_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def list_by_run(db: AsyncSession, run_id: UUID) -> Sequence[m.ContributionStatement]:
        result = await db.execute(select(m.ContributionStatement).where(m.ContributionStatement.run_id == run_id))
        return result.scalars().all()

    @staticmethod
    async def update(db: AsyncSession, statement_id: UUID, **kwargs) -> m.ContributionStatement | None:
        obj = await ContributionStatementService.get(db, statement_id)
        if obj:
            for key, value in kwargs.items():
                setattr(obj, key, value)
            await db.commit()
            await db.refresh(obj)
        return obj
