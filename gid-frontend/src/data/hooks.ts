import { useApp } from '@/context/AppContext';
import type { Client } from '@/types/domain';
import { CLIENTS, OPERATIONS } from './store';

/** Dossier rattaché au compte client connecté, s'il existe (un client inscrit seul n'en a pas encore). */
export function useClientFile(): Client | undefined {
  // Le serveur ne renvoie au profil client que son propre dossier.
  const { user } = useApp();
  return CLIENTS.find((c) => c.userId === user.id);
}

/** Client connecté et ses opérations. À utiliser sous <DossierGate> (le dossier existe alors forcément). */
export function useCurrentClient() {
  const client = useClientFile()!;
  const operations = OPERATIONS.filter((o) => o.clientId === client.id).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
  return { client, operations };
}
