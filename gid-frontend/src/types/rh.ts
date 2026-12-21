/* Module RH - Ressources humaines et paie - Types TypeScript */

export interface OrgUnit {
  id: string;
  code: string;
  nom: string;
  parent_id: string | null;
  responsable_id: string | null;
  agency_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Position {
  id: string;
  code: string;
  intitule: string;
  org_unit_id: string | null;
  grade: string | null;
  created_at: string;
  updated_at: string;
}

export interface Employee {
  id: string;
  matricule: string;
  nom: string;
  prenom: string;
  naissance: string;
  telephone: string;
  email: string;
  adresse: string | null;
  date_embauche: string;
  statut: string;
  org_unit_id: string | null;
  position_id: string | null;
  agency_id: string | null;
  manager_id: string | null;
  moyen_paiement: Record<string, any> | null;
  created_at: string;
  updated_at: string;
}

export interface EmploymentContract {
  id: string;
  employee_id: string;
  type: string;
  debut: string;
  fin: string | null;
  salaire_base: number;
  devise: string;
  pay_structure_id: string | null;
  statut: string;
  document: string | null;
  created_at: string;
  updated_at: string;
}

export interface CareerEvent {
  id: string;
  employee_id: string;
  type: string;
  date: string;
  details: Record<string, any>;
  created_at: string;
}

export interface Attendance {
  id: string;
  employee_id: string;
  jour: string;
  source: string;
  work_day_id: string | null;
  heures: number;
  statut: string;
  created_at: string;
  updated_at: string;
}

export interface LeaveType {
  id: string;
  code: string;
  libelle: string;
  payee: boolean;
  jours_par_an: number;
  created_at: string;
  updated_at: string;
}

export interface LeaveBalance {
  id: string;
  employee_id: string;
  leave_type_id: string;
  annee: number;
  acquis: number;
  pris: number;
  created_at: string;
  updated_at: string;
}

export interface LeaveRequest {
  id: string;
  employee_id: string;
  leave_type_id: string;
  debut: string;
  fin: string;
  jours: number;
  statut: string;
  approuve_par: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseClaim {
  id: string;
  employee_id: string;
  date: string;
  total: number;
  statut: string;
  payslip_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseLine {
  id: string;
  claim_id: string;
  nature: string;
  montant: number;
  justificatif: string | null;
}

export interface RecruitmentCandidate {
  id: string;
  nom: string;
  email: string;
  telephone: string;
  position_id: string | null;
  statut: string;
  cv: string | null;
  employee_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface RecruitmentStage {
  id: string;
  candidate_id: string;
  etape: string;
  date: string;
  note: string | null;
  created_at: string;
}

export interface Appraisal {
  id: string;
  employee_id: string;
  periode: string;
  note: number;
  commentaire: string | null;
  evaluateur_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Training {
  id: string;
  intitule: string;
  debut: string;
  fin: string;
  cout: number;
  created_at: string;
  updated_at: string;
}

export interface TrainingParticipant {
  id: string;
  training_id: string;
  employee_id: string;
  created_at: string;
}

export interface PayStructure {
  id: string;
  code: string;
  nom: string;
  pays_code: string;
  created_at: string;
  updated_at: string;
}

export interface PayStructureLine {
  id: string;
  structure_id: string;
  code: string;
  libelle: string;
  type: string;
  formule: string;
  ordre: number;
}

export interface CommissionRule {
  id: string;
  code: string;
  nom: string;
  base: string;
  taux_pct: number;
  plafond: number;
  valide_du: string;
  valide_au: string | null;
  created_at: string;
  updated_at: string;
}

export interface CommissionEntry {
  id: string;
  employee_id: string;
  sale_id: string | null;
  rule_id: string;
  base_montant: number;
  montant: number;
  statut: string;
  payslip_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface PayrollRun {
  id: string;
  periode: string;
  rule_set_id: string | null;
  statut: string;
  valide_par: string | null;
  valide_le: string | null;
  created_at: string;
  updated_at: string;
}

export interface Payslip {
  id: string;
  run_id: string;
  employee_id: string;
  brut: number;
  net: number;
  cotisations_salariales: number;
  cotisations_patronales: number;
  impot: number;
  statut: string;
  rectifie_de_id: string | null;
  fichier_pdf: string | null;
  created_at: string;
  updated_at: string;
}

export interface PayslipLine {
  id: string;
  payslip_id: string;
  code: string;
  libelle: string;
  type: string;
  base: number;
  taux: number;
  montant: number;
  ordre: number;
}

export interface SalaryPaymentBatch {
  id: string;
  run_id: string;
  batch_id: string | null;
  statut: string;
  total: number;
  created_at: string;
  updated_at: string;
}

export interface ContributionStatement {
  id: string;
  run_id: string;
  organisme: string;
  periode: string;
  total: number;
  fichier: string | null;
  statut: string;
  created_at: string;
  updated_at: string;
}
