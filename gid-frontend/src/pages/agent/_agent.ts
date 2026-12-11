import { useApp } from '@/context/AppContext';
import { CLIENTS, OPERATIONS, VISITS } from '@/data/store';
import { today as todayIso } from '@/lib/format';

/** Données de l'agent connecté : uniquement les clients qui lui sont affectés (section C). */
export function useAgentData() {
  const { user } = useApp();
  const clients = CLIENTS.filter((c) => c.agentId === user.id);
  const operations = OPERATIONS.filter((o) => o.agentId === user.id).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
  const day = todayIso();
  const today = operations.filter((o) => o.capturedAt.startsWith(day));
  const visits = VISITS.filter((v) => v.agentId === user.id && v.date === day);
  return { user, clients, operations, today, visits, pendingSync: operations.filter((o) => o.sync === 'local') };
}
