import type { CountryCode, SyncStatus } from '@/types/domain';

/**
 * Écrans de supervision terrain & pipeline (assistant 2, écrans 57 à 63).
 * Types « vue » renvoyés par GET /api/supervision/dataset.
 */

export type ProspectStage = 'nouveau' | 'contacte' | 'interesse' | 'negociation' | 'converti' | 'perdu';
export type ProspectHeat = 'froid' | 'tiede' | 'chaud';
export type ProspectSource = 'porte_a_porte' | 'recommandation' | 'marche' | 'evenement' | 'appel';
export type ProspectActivityKind = 'creation' | 'visite' | 'appel' | 'whatsapp' | 'relation' | 'etape' | 'reaffectation' | 'perdu';
export type CheckInKind = 'pointage_debut' | 'pointage_fin' | 'visite_prospect' | 'visite_client';

/** Commercial de terrain (rôle `commercial`), enrichi de son agence. */
export interface FieldAgent {
  id: string;
  fullName: string;
  phone: string;
  country: CountryCode;
  agencyId: string;
  agencyName: string;
  active: boolean;
  lastSeen: string;
}

export interface Prospect {
  id: string;
  fullName: string;
  phone: string;
  district: string;
  city: string;
  country: CountryCode;
  agentId: string;
  agencyId: string;
  zoneId: string | null;
  zoneName?: string | null;
  latitude: number | null;
  longitude: number | null;
  gpsAccuracy: number | null;
  source: ProspectSource;
  productInterest: string | null;
  estimatedAmount: number;
  paymentMode: 'comptant' | 'echelonne' | null;
  heat: ProspectHeat;
  stage: ProspectStage;
  lostReason: string | null;
  nextAction: string | null;
  nextActionAt: string | null;
  consentAt: string | null;
  createdAt: string;
  lastContactAt?: string | null;
}

export interface ProspectActivity {
  id: string;
  prospectId: string;
  userId: string;
  kind: ProspectActivityKind;
  note: string | null;
  stageTo: ProspectStage | null;
  at: string;
  sync: SyncStatus;
}

export interface FieldCheckIn {
  id: string;
  agentId: string;
  prospectId: string | null;
  clientId: string | null;
  kind: CheckInKind;
  lat: number;
  lng: number;
  accuracy: number | null;
  gapM: number | null;
  note: string | null;
  at: string;
  sync: SyncStatus;
}

export interface WorkDay {
  id: string;
  agentId: string;
  country: CountryCode;
  date: string;
  startedAt: string | null;
  endedAt: string | null;
  startLat: number | null;
  startLng: number | null;
  startAccuracy: number | null;
}

export interface Zone {
  id: string;
  name: string;
  country: CountryCode;
  agentId: string | null;
  agentName?: string | null;
  color: string;
  coverage: number | null;
  districts?: string[];
}

export interface SalesTarget {
  id: string;
  agentId: string;
  country: CountryCode;
  period: string;
  prospectsTarget: number;
  conversionsTarget: number;
  amountTarget: number;
}

export interface OperationSlice {
  id: string;
  agentId: string;
  amount: number;
  receiptNumber?: string | null;
  capturedAt: string | null;
}

export interface SupervisionDataset {
  agents: FieldAgent[];
  prospects: Prospect[];
  activities: ProspectActivity[];
  workDays: WorkDay[];
  checkins: FieldCheckIn[];
  zones: Zone[];
  targets: SalesTarget[];
  operations: OperationSlice[];
}
