/**
 * Service SIMULÉ (écrans 68 à 71). Remplacer ces fonctions par des appels API.
 * L'imputation ci-dessous n'est qu'un aperçu : le calcul définitif appartient au serveur,
 * et l'échéancier ne change qu'après validation comptable.
 */
import { DUE_CLIENTS, REMINDERS, inDays, type DueClient } from '@/data/mock/echeances.mock';
import type { CountryCode, SyncStatus } from '@/types/domain';

export interface Payment {
  receipt: string; clientId: string; clientName: string; amount: number;
  method: string; at: string; sync: SyncStatus;
}
export interface Channels { sms: boolean; whatsapp: boolean }

const PAY = 'gid.demo.payments';
const CHANNELS = 'gid.demo.channels';
const read = <T,>(k: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return fallback; }
};
const wait = (ms = 600) => new Promise((r) => setTimeout(r, ms));
/** Démo : ajouter ?demo=erreur à l'URL pour voir l'état d'erreur de chargement. */
const failIfAsked = () => {
  if (new URLSearchParams(location.search).get('demo') === 'erreur') throw new Error('Impossible de charger les données.');
};

export const payments = () => read<Payment[]>(PAY, []);
export const pendingOf = (clientId: string) => payments().filter((p) => p.clientId === clientId).reduce((s, p) => s + p.amount, 0);

/** Aperçu : montants déjà en attente déduits, puis échéance la plus ancienne d'abord. */
export function previewImputation(client: DueClient, amount: number) {
  let paid = pendingOf(client.id);
  let left = amount;
  return [...client.lines].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map((l) => {
    const covered = Math.min(paid, l.amount); paid -= covered;
    const open = l.amount - covered;
    const applied = Math.min(left, open); left -= applied;
    return { ...l, open, applied, rest: open - applied };
  });
}

/** Total arrivé à échéance et total restant du plan. */
export function balance(client: DueClient) {
  const open = previewImputation(client, 0);
  return {
    due: open.filter((l) => l.dueDate <= inDays(0)).reduce((s, l) => s + l.open, 0),
    next: open.find((l) => l.open > 0),
    total: open.reduce((s, l) => s + l.open, 0),
  };
}

export async function fetchClients(country: CountryCode) {
  await wait(); failIfAsked();
  return DUE_CLIENTS.filter((c) => c.country === country);
}

export async function fetchReminders() {
  await wait(); failIfAsked();
  return { reminders: REMINDERS, channels: read<Channels>(CHANNELS, { sms: true, whatsapp: true }) };
}

export async function saveChannels(c: Channels) {
  await wait(300);
  localStorage.setItem(CHANNELS, JSON.stringify(c));
}

function record(client: DueClient, amount: number, method: string, sync: SyncStatus): Payment {
  if (!Number.isInteger(amount) || amount <= 0 || amount > balance(client).total) throw new Error('Montant non valide.');
  const p: Payment = {
    receipt: `DEMO-${Date.now().toString(36).toUpperCase()}`, clientId: client.id, clientName: client.name,
    amount, method, sync, at: new Date().toISOString(),
  };
  localStorage.setItem(PAY, JSON.stringify([p, ...payments()]));
  return p;
}

export async function collectCash(client: DueClient, amount: number, online: boolean) {
  await wait();
  return record(client, amount, 'Espèces', online ? 'synchronise' : 'local');
}

/** Démo : un numéro terminé par 00 est refusé par l'« opérateur ». */
export async function payMobileMoney(client: DueClient, amount: number, operator: string, phone: string) {
  await wait(2500);
  if (phone.endsWith('00')) throw new Error("Paiement refusé par l'opérateur. Vérifiez le numéro et le solde du compte.");
  return record(client, amount, operator, 'synchronise');
}

/** Envoi simulé des encaissements gardés sur l'appareil. */
export async function syncPayments() {
  await wait();
  localStorage.setItem(PAY, JSON.stringify(payments().map((p) => ({ ...p, sync: 'synchronise' }))));
}
