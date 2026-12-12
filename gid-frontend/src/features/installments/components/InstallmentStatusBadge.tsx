import { AlertTriangle, Bell, CalendarClock, CheckCircle2, CircleDashed } from 'lucide-react';
import { Badge } from '@/components/ui';
import type { InstallmentStatus } from '../types';

const MAP = {
  a_venir: { tone: 'neutral' as const, label: 'À venir', Icon: CalendarClock },
  due: { tone: 'info' as const, label: 'Due', Icon: Bell },
  payee: { tone: 'success' as const, label: 'Payée', Icon: CheckCircle2 },
  partielle: { tone: 'warning' as const, label: 'Partielle', Icon: CircleDashed },
  en_retard: { tone: 'danger' as const, label: 'En retard', Icon: AlertTriangle },
};

export function InstallmentStatusBadge({ status }: { status: InstallmentStatus }) {
  const { tone, label, Icon } = MAP[status];
  return <Badge tone={tone} icon={<Icon size={12} />}>{label}</Badge>;
}
