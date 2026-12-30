/** Services API pour le module RH (Ressources humaines et paie) */
import { api } from '@/lib/api';
import type {
  Employee,
  EmployeeCreate,
  OrgUnit,
  Position,
  LeaveRequest,
  LeaveRequestCreate,
  LeaveType,
  LeaveBalance,
  CareerEvent,
  Attendance,
  Payslip,
  PayrollRun,
  CommissionEntry,
} from '@/types/rh';

export class EmployeeService {
  static async create(data: EmployeeCreate): Promise<Employee> {
    return api('/rh/employees', { method: 'POST', body: data });
  }

  static async list(): Promise<Employee[]> {
    return api('/rh/employees');
  }

  static async get(id: string): Promise<Employee> {
    return api(`/rh/employees/${id}`);
  }

  static async update(id: string, data: Partial<EmployeeCreate>): Promise<Employee> {
    return api(`/rh/employees/${id}`, { method: 'PATCH', body: data });
  }
}

export class OrgUnitService {
  static async list(): Promise<OrgUnit[]> {
    return api('/rh/org-units');
  }

  static async get(id: string): Promise<OrgUnit> {
    return api(`/rh/org-units/${id}`);
  }
}

export class PositionService {
  static async list(): Promise<Position[]> {
    return api('/rh/positions');
  }

  static async get(id: string): Promise<Position> {
    return api(`/rh/positions/${id}`);
  }
}

export class LeaveRequestService {
  static async create(data: LeaveRequestCreate): Promise<LeaveRequest> {
    return api('/rh/leave-requests', { method: 'POST', body: data });
  }

  static async list(employeeId?: string): Promise<LeaveRequest[]> {
    const url = employeeId ? `/rh/leave-requests?employee_id=${employeeId}` : '/rh/leave-requests';
    return api(url);
  }

  static async get(id: string): Promise<LeaveRequest> {
    return api(`/rh/leave-requests/${id}`);
  }

  static async approve(id: string): Promise<LeaveRequest> {
    return api(`/rh/leave-requests/${id}/approve`, { method: 'POST' });
  }

  static async reject(id: string, reason: string): Promise<LeaveRequest> {
    return api(`/rh/leave-requests/${id}/reject`, { method: 'POST', body: { reason } });
  }
}

export class LeaveTypeService {
  static async list(): Promise<LeaveType[]> {
    return api('/rh/leave-types');
  }

  static async get(id: string): Promise<LeaveType> {
    return api(`/rh/leave-types/${id}`);
  }
}

export class LeaveBalanceService {
  static async list(employeeId: string): Promise<LeaveBalance[]> {
    return api(`/rh/leave-balances?employee_id=${employeeId}`);
  }
}

export class CareerEventService {
  static async list(employeeId: string): Promise<CareerEvent[]> {
    return api(`/rh/career-events?employee_id=${employeeId}`);
  }

  static async create(employeeId: string, eventType: string, description: string, eventDate: string): Promise<CareerEvent> {
    return api('/rh/career-events', { method: 'POST', body: {
      employee_id: employeeId,
      event_type: eventType,
      description,
      event_date: eventDate,
    }});
  }
}

export class AttendanceService {
  static async list(employeeId?: string, date?: string): Promise<Attendance[]> {
    const params = new URLSearchParams();
    if (employeeId) params.append('employee_id', employeeId);
    if (date) params.append('date', date);
    return api(`/rh/attendance?${params.toString()}`);
  }
}

export class PayslipService {
  static async list(employeeId?: string): Promise<Payslip[]> {
    const url = employeeId ? `/rh/payslips?employee_id=${employeeId}` : '/rh/payslips';
    return api(url);
  }

  static async get(id: string): Promise<Payslip> {
    return api(`/rh/payslips/${id}`);
  }
}

export class PayrollRunService {
  static async list(): Promise<PayrollRun[]> {
    return api('/rh/payroll-runs');
  }

  static async get(id: string): Promise<PayrollRun> {
    return api(`/rh/payroll-runs/${id}`);
  }

  static async validate(id: string): Promise<PayrollRun> {
    return api(`/rh/payroll-runs/${id}/validate`, { method: 'POST' });
  }
}

export class CommissionService {
  static async list(employeeId?: string): Promise<CommissionEntry[]> {
    const url = employeeId ? `/rh/commission-entries?employee_id=${employeeId}` : '/rh/commission-entries';
    return api(url);
  }
}
