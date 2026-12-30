/** Types pour le module RH (Ressources humaines et paie) */

export interface Employee {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  position_id: string;
  org_unit_id: string;
  is_active: boolean;
  hire_date: string;
  created_at: string;
  updated_at: string;
}

export interface EmployeeCreate {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  position_id: string;
  org_unit_id: string;
  hire_date: string;
}

export interface OrgUnit {
  id: string;
  name: string;
  code: string;
  parent_id: string | null;
  manager_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Position {
  id: string;
  title: string;
  code: string;
  department: string;
  grade: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface EmploymentContract {
  id: string;
  employee_id: string;
  contract_type: 'permanent' | 'fixed_term' | 'internship';
  start_date: string;
  end_date: string | null;
  salary: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LeaveRequest {
  id: string;
  employee_id: string;
  leave_type_id: string;
  start_date: string;
  end_date: string;
  days: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  created_at: string;
  updated_at: string;
}

export interface LeaveRequestCreate {
  employee_id: string;
  leave_type_id: string;
  start_date: string;
  end_date: string;
  reason: string;
}

export interface LeaveType {
  id: string;
  name: string;
  code: string;
  days_per_year: number;
  is_paid: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LeaveBalance {
  id: string;
  employee_id: string;
  leave_type_id: string;
  total_days: number;
  used_days: number;
  remaining_days: number;
  year: number;
  created_at: string;
  updated_at: string;
}

export interface CareerEvent {
  id: string;
  employee_id: string;
  event_type: 'promotion' | 'transfer' | 'salary_change' | 'termination';
  description: string;
  event_date: string;
  created_at: string;
  updated_at: string;
}

export interface Attendance {
  id: string;
  employee_id: string;
  date: string;
  check_in: string | null;
  check_out: string | null;
  hours_worked: number;
  status: 'present' | 'absent' | 'late' | 'half_day';
  created_at: string;
  updated_at: string;
}

export interface Payslip {
  id: string;
  employee_id: string;
  payroll_run_id: string;
  period_start: string;
  period_end: string;
  gross_salary: number;
  net_salary: number;
  created_at: string;
  updated_at: string;
}

export interface PayrollRun {
  id: string;
  name: string;
  period_start: string;
  period_end: string;
  state: 'draft' | 'calculated' | 'validated' | 'paid';
  created_at: string;
  updated_at: string;
}

export interface CommissionEntry {
  id: string;
  employee_id: string;
  sale_id: string;
  amount: number;
  rate: number;
  calculated_at: string;
  is_paid: boolean;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}
