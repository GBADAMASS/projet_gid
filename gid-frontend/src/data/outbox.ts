/**
 * File d'attente hors ligne de l'agent (section C) : les paiements saisis sans réseau sont gardés
 * sur l'appareil puis envoyés en lot à POST /api/operations/sync. Le `uuid` rend l'envoi idempotent :
 * un paiement renvoyé deux fois n'est enregistré qu'une fois côté serveur.
 */
import { api } from '@/lib/api';
import type { Operation, PaymentMethod } from '@/types/domain';

export interface PendingPayment {
  uuid: string;
  clientId: string;
  purchaseId: string;
  amount: number;
  method: PaymentMethod;
  receiptNumber: string;
  capturedAt: string;
}

const KEY = 'gid.outbox';

export const outbox = {
  list: (): PendingPayment[] => JSON.parse(localStorage.getItem(KEY) ?? '[]'),
  save: (items: PendingPayment[]) => localStorage.setItem(KEY, JSON.stringify(items)),
  push(p: PendingPayment) { this.save([...this.list(), p]); },
};

export interface SyncResult { synced: Operation[]; failed: { uuid: string; message: string }[] }

/** Envoie la file ; garde sur l'appareil ce que le serveur a refusé, avec le motif. */
export async function flushOutbox(): Promise<SyncResult | null> {
  const items = outbox.list();
  if (items.length === 0) return null;
  const res = await api<SyncResult>('/operations/sync', { body: { operations: items } });
  const failedIds = new Set(res.failed.map((f) => f.uuid));
  outbox.save(items.filter((i) => failedIds.has(i.uuid)));
  return res;
}

/** Opérations encore sur l'appareil, au format affiché par les écrans (statut « local »). */
export function localOperations(agent: { id: string; agencyId?: string; country: Operation['country'] }): Operation[] {
  return outbox.list().map((p) => ({
    id: `local-${p.uuid}`, receiptNumber: p.receiptNumber, clientId: p.clientId, purchaseId: p.purchaseId,
    agentId: agent.id, agencyId: agent.agencyId ?? '', country: agent.country, amount: p.amount, method: p.method,
    capturedAt: p.capturedAt, sync: 'local', validation: 'en_attente',
  }));
}
