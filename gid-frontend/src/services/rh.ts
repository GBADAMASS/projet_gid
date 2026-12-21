/* Module RH - Ressources humaines et paie - Service API */

import { api } from '@/lib/api';
import type {
  OrgUnit, Position, Employee, EmploymentContract, CareerEvent, Attendance,
  LeaveType, LeaveBalance, LeaveRequest, ExpenseClaim, RecruitmentCandidate,
  Appraisal, Training, PayStructure, CommissionRule, PayrollRun, Payslip
} from '@/types/rh';

export const orgUnitService = {
  list: () => api<OrgUnit[]>('/api/v1/rh/org-units'),
  get: (id: string) => api<OrgUnit>(`/api/v1/rh/org-units/${id}`),
  create: (data: { code: string; nom: string; parent_id?: string; responsable_id?: string; agency_id?: string }) =>
    api<OrgUnit>('/api/v1/rh/org-units', { method: 'POST', body: data }),
  update: (id: string, data: { nom?: string; parent_id?: string; responsable_id?: string }) =>
    api<OrgUnit>(`/api/v1/rh/org-units/${id}`, { method: 'PATCH', body: data }),
};

export const positionService = {
  list: () => api<Position[]>('/api/v1/rh/positions'),
  get: (id: string) => api<Position>(`/api/v1/rh/positions/${id}`),
  create: (data: { code: string; intitule: string; org_unit_id?: string; grade?: string }) =>
    api<Position>('/api/v1/rh/positions', { method: 'POST', body: data }),
  update: (id: string, data: { intitule?: string; org_unit_id?: string; grade?: string }) =>
    api<Position>(`/api/v1/rh/positions/${id}`, { method: 'PATCH', body: data }),
};

export const employeeService = {
  list: () => api<Employee[]>('/api/v1/rh/employees'),
  get: (id: string) => api<Employee>(`/api/v1/rh/employees/${id}`),
  create: (data: { matricule: string; nom: string; prenom: string; naissance: string; telephone: string; email: string; adresse?: string; date_embauche: string; org_unit_id?: string; position_id?: string; agency_id?: string; manager_id?: string }) =>
    api<Employee>('/api/v1/rh/employees', { method: 'POST', body: data }),
  update: (id: string, data: { nom?: string; prenom?: string; telephone?: string; email?: string; adresse?: string; statut?: string; org_unit_id?: string; position_id?: string; manager_id?: string }) =>
    api<Employee>(`/api/v1/rh/employees/${id}`, { method: 'PATCH', body: data }),
};

export const contractService = {
  get: (id: string) => api<EmploymentContract>(`/api/v1/rh/contracts/${id}`),
  listByEmployee: (employeeId: string) => api<EmploymentContract[]>(`/api/v1/rh/employees/${employeeId}/contracts`),
  create: (data: { employee_id: string; type: string; debut: string; fin?: string; salaire_base: number; devise?: string; pay_structure_id?: string }) =>
    api<EmploymentContract>('/api/v1/rh/contracts', { method: 'POST', body: data }),
  update: (id: string, data: { fin?: string; salaire_base?: number; statut?: string }) =>
    api<EmploymentContract>(`/api/v1/rh/contracts/${id}`, { method: 'PATCH', body: data }),
};

export const careerEventService = {
  get: (id: string) => api<CareerEvent>(`/api/v1/rh/career-events/${id}`),
  listByEmployee: (employeeId: string) => api<CareerEvent[]>(`/api/v1/rh/employees/${employeeId}/career-events`),
  create: (data: { employee_id: string; type: string; date: string; details: Record<string, any> }) =>
    api<CareerEvent>('/api/v1/rh/career-events', { method: 'POST', body: data }),
};

export const attendanceService = {
  get: (id: string) => api<Attendance>(`/api/v1/rh/attendance/${id}`),
  listByEmployee: (employeeId: string) => api<Attendance[]>(`/api/v1/rh/employees/${employeeId}/attendance`),
  create: (data: { employee_id: string; jour: string; source: string; work_day_id?: string; heures: number; statut: string }) =>
    api<Attendance>('/api/v1/rh/attendance', { method: 'POST', body: data }),
  update: (id: string, data: { heures?: number; statut?: string }) =>
    api<Attendance>(`/api/v1/rh/attendance/${id}`, { method: 'PATCH', body: data }),
};

export const leaveTypeService = {
  list: () => api<LeaveType[]>('/api/v1/rh/leave-types'),
  get: (id: string) => api<LeaveType>(`/api/v1/rh/leave-types/${id}`),
  create: (data: { code: string; libelle: string; payee: boolean; jours_par_an: number }) =>
    api<LeaveType>('/api/v1/rh/leave-types', { method: 'POST', body: data }),
  update: (id: string, data: { libelle?: string; payee?: boolean; jours_par_an?: number }) =>
    api<LeaveType>(`/api/v1/rh/leave-types/${id}`, { method: 'PATCH', body: data }),
};

export const leaveBalanceService = {
  get: (id: string) => api<LeaveBalance>(`/api/v1/rh/leave-balances/${id}`),
  listByEmployee: (employeeId: string) => api<LeaveBalance[]>(`/api/v1/rh/employees/${employeeId}/leave-balances`),
  create: (data: { employee_id: string; leave_type_id: string; annee: number; acquis: number; pris: number }) =>
    api<LeaveBalance>('/api/v1/rh/leave-balances', { method: 'POST', body: data }),
  update: (id: string, data: { acquis?: number; pris?: number }) =>
    api<LeaveBalance>(`/api/v1/rh/leave-balances/${id}`, { method: 'PATCH', body: data }),
};

export const leaveRequestService = {
  get: (id: string) => api<LeaveRequest>(`/api/v1/rh/leave-requests/${id}`),
  list: () => api<LeaveRequest[]>('/api/v1/rh/leave-requests'),
  listByEmployee: (employeeId: string) => api<LeaveRequest[]>(`/api/v1/rh/employees/${employeeId}/leave-requests`),
  create: (data: { employee_id: string; leave_type_id: string; debut: string; fin: string; jours: number }) =>
    api<LeaveRequest>('/api/v1/rh/leave-requests', { method: 'POST', body: data }),
  update: (id: string, data: { statut?: string; approuve_par?: string }) =>
    api<LeaveRequest>(`/api/v1/rh/leave-requests/${id}`, { method: 'PATCH', body: data }),
};

export const expenseClaimService = {
  get: (id: string) => api<ExpenseClaim>(`/api/v1/rh/expense-claims/${id}`),
  listByEmployee: (employeeId: string) => api<ExpenseClaim[]>(`/api/v1/rh/employees/${employeeId}/expense-claims`),
  create: (data: { employee_id: string; date: string; total: number }) =>
    api<ExpenseClaim>('/api/v1/rh/expense-claims', { method: 'POST', body: data }),
  update: (id: string, data: { statut?: string }) =>
    api<ExpenseClaim>(`/api/v1/rh/expense-claims/${id}`, { method: 'PATCH', body: data }),
};

export const recruitmentService = {
  list: () => api<RecruitmentCandidate[]>('/api/v1/rh/recruitment/candidates'),
  get: (id: string) => api<RecruitmentCandidate>(`/api/v1/rh/recruitment/candidates/${id}`),
  create: (data: { nom: string; email: string; telephone: string; position_id?: string }) =>
    api<RecruitmentCandidate>('/api/v1/rh/recruitment/candidates', { method: 'POST', body: data }),
  update: (id: string, data: { statut?: string; employee_id?: string }) =>
    api<RecruitmentCandidate>(`/api/v1/rh/recruitment/candidates/${id}`, { method: 'PATCH', body: data }),
};

export const appraisalService = {
  get: (id: string) => api<Appraisal>(`/api/v1/rh/appraisals/${id}`),
  listByEmployee: (employeeId: string) => api<Appraisal[]>(`/api/v1/rh/employees/${employeeId}/appraisals`),
  create: (data: { employee_id: string; periode: string; note: number; commentaire?: string; evaluateur_id?: string }) =>
    api<Appraisal>('/api/v1/rh/appraisals', { method: 'POST', body: data }),
  update: (id: string, data: { note?: number; commentaire?: string }) =>
    api<Appraisal>(`/api/v1/rh/appraisals/${id}`, { method: 'PATCH', body: data }),
};

export const trainingService = {
  list: () => api<Training[]>('/api/v1/rh/training'),
  get: (id: string) => api<Training>(`/api/v1/rh/training/${id}`),
  create: (data: { intitule: string; debut: string; fin: string; cout: number }) =>
    api<Training>('/api/v1/rh/training', { method: 'POST', body: data }),
  update: (id: string, data: { intitule?: string; debut?: string; fin?: string; cout?: number }) =>
    api<Training>(`/api/v1/rh/training/${id}`, { method: 'PATCH', body: data }),
};

export const payStructureService = {
  list: () => api<PayStructure[]>('/api/v1/rh/pay-structures'),
  get: (id: string) => api<PayStructure>(`/api/v1/rh/pay-structures/${id}`),
  create: (data: { code: string; nom: string; pays_code: string }) =>
    api<PayStructure>('/api/v1/rh/pay-structures', { method: 'POST', body: data }),
  update: (id: string, data: { nom?: string }) =>
    api<PayStructure>(`/api/v1/rh/pay-structures/${id}`, { method: 'PATCH', body: data }),
};

export const commissionRuleService = {
  list: () => api<CommissionRule[]>('/api/v1/rh/commission-rules'),
  get: (id: string) => api<CommissionRule>(`/api/v1/rh/commission-rules/${id}`),
  create: (data: { code: string; nom: string; base: string; taux_pct: number; plafond: number; valide_du: string; valide_au?: string }) =>
    api<CommissionRule>('/api/v1/rh/commission-rules', { method: 'POST', body: data }),
  update: (id: string, data: { nom?: string; taux_pct?: number; plafond?: number; valide_au?: string }) =>
    api<CommissionRule>(`/api/v1/rh/commission-rules/${id}`, { method: 'PATCH', body: data }),
};

export const payrollRunService = {
  list: () => api<PayrollRun[]>('/api/v1/rh/payroll-runs'),
  get: (id: string) => api<PayrollRun>(`/api/v1/rh/payroll-runs/${id}`),
  create: (data: { periode: string; rule_set_id?: string }) =>
    api<PayrollRun>('/api/v1/rh/payroll-runs', { method: 'POST', body: data }),
  update: (id: string, data: { statut?: string }) =>
    api<PayrollRun>(`/api/v1/rh/payroll-runs/${id}`, { method: 'PATCH', body: data }),
};

export const payslipService = {
  get: (id: string) => api<Payslip>(`/api/v1/rh/payslips/${id}`),
  listByRun: (runId: string) => api<Payslip[]>(`/api/v1/rh/payroll-runs/${runId}/payslips`),
  listByEmployee: (employeeId: string) => api<Payslip[]>(`/api/v1/rh/employees/${employeeId}/payslips`),
  create: (data: { run_id: string; employee_id: string; brut: number; net: number; cotisations_salariales: number; cotisations_patronales: number; impot: number }) =>
    api<Payslip>('/api/v1/rh/payslips', { method: 'POST', body: data }),
  update: (id: string, data: { statut?: string }) =>
    api<Payslip>(`/api/v1/rh/payslips/${id}`, { method: 'PATCH', body: data }),
};
