import { useApp } from '@/context/AppContext';
import { CLIENTS, OPERATIONS } from './store';

/** Client connecté (dossier rattaché à son compte). */
export function useCurrentClient() {
  // Le serveur ne renvoie au profil client que son propre dossier.
  const { user } = useApp();
  const client = CLIENTS.find((c) => c.userId === user.id) ?? CLIENTS[0];
  const operations = OPERATIONS.filter((o) => o.clientId === client.id).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
  return { client, operations };
}
