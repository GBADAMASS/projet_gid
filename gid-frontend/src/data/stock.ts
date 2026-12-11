/**
 * Module M — Gestion de stock avancée (données + moteur métier).
 * Cahier des charges §05 : trois quantités (physique / réservé / disponible = physique − réservé),
 * mouvements tracés, transferts inter-entrepôts, bons de commande, inventaires, FEFO, IMEI.
 * Données mock réalistes Afrique de l'Ouest — à brancher sur l'API quand le backend existera.
 */
import type { CountryCode } from '@/types/domain';

// ---------------------------------------------------------------- Types

export type WarehouseKind = 'central' | 'agence' | 'vehicule';
export type MovementKind = 'reception' | 'reservation' | 'liberation' | 'livraison' | 'transfert' | 'retour' | 'ajustement' | 'perte';
export type ReturnCondition = 'revendable' | 'sav' | 'rebut';
export type ReservationStatus = 'active' | 'released' | 'consumed';
export type TransferStatus = 'demande' | 'en_transit' | 'recu' | 'ecart';
export type PoStatus = 'brouillon' | 'envoye' | 'recu_partiel' | 'recu' | 'cloture';
export type SerialStatus = 'en_stock' | 'reserve' | 'vendu' | 'sav';
export type CountStatus = 'en_cours' | 'clos';
export type StockAlertKind = 'rupture' | 'seuil' | 'securite';

export interface Warehouse {
  id: string; country: CountryCode; name: string; kind: WarehouseKind;
  agency?: string; address: string; isMobile?: boolean; capacity?: number; // unités
}

/** Emplacement dans un entrepôt : allée / rayon / case (ex. A-03-02). */
export interface Location { id: string; warehouseId: string; code: string; label: string }

export interface Lot { id: string; itemId: string; code: string; expiry: string; qty: Record<string, number> }

export interface StockItem {
  id: string; sku: string; barcode: string; name: string; category: string;
  country: CountryCode; unit: string; costPrice: number; salePrice: number;
  hasSerial: boolean; hasLots: boolean; trackExpiry: boolean;
  threshold: number; // seuil d'alerte (disponible)
  /** Par entrepôt : physique, réservé, stock de sécurité (M1 — seuil ET sécurité par entrepôt). */
  levels: Record<string, { physical: number; reserved: number; safety?: number }>;
}

export interface SerialNumber {
  id: string; itemId: string; value: string; warehouseId: string;
  status: SerialStatus; clientName?: string;
}

export interface StockMovement {
  id: string; date: string; country: CountryCode; itemId: string; warehouseId: string;
  kind: MovementKind; qty: number; // signé : + entrée, − sortie
  motive?: string; user: string; attachment?: string; locationId?: string;
  /** État contrôlé des retours client (M2) : revendable / SAV / rebut. */
  condition?: ReturnCondition;
}

/** Réservation d'article (contrat échéancier) — expiration paramétrable, libération automatique (critère §11). */
export interface StockReservation {
  id: string; itemId: string; warehouseId: string; qty: number;
  contract: string; client: string; expiresAt: string; status: ReservationStatus;
}

export interface Transfer {
  id: string; ref: string; country: CountryCode; fromId: string; toId: string;
  status: TransferStatus; requestedBy: string; date: string; motive: string;
  lines: { itemId: string; qty: number; serials?: string[] }[];
}

export interface PurchaseOrder {
  id: string; ref: string; supplier: string; country: CountryCode; warehouseId: string;
  status: PoStatus; date: string; expectedAt: string; lines: { itemId: string; ordered: number; received: number }[];
}

export interface InventoryCount {
  id: string; ref: string; country: CountryCode; warehouseId: string;
  type: 'tournant' | 'complet'; status: CountStatus; startedAt: string; closedAt?: string;
  countedBy: string; lines: { itemId: string; locationId?: string; counted: number }[];
}

// ---------------------------------------------------------------- Entrepôts & emplacements

export const WAREHOUSES: Warehouse[] = [
  { id: 'wh-tg-central', country: 'TG', name: 'Entrepôt central — Lomé', kind: 'central', address: 'Zone industrielle, Adidogomé', capacity: 5000 },
  { id: 'wh-tg-agence-lome', country: 'TG', name: 'Dépôt Agence Lomé Centre', kind: 'agence', agency: 'Lomé Centre', address: 'Boulevard du 13 janvier', capacity: 1500 },
  { id: 'wh-tg-agence-kara', country: 'TG', name: 'Dépôt Agence Kara', kind: 'agence', agency: 'Kara', address: 'Route nationale 1', capacity: 800 },
  { id: 'wh-tg-camion', country: 'TG', name: 'Véhicule de livraison 01', kind: 'vehicule', agency: 'Lomé Centre', address: 'Itinérant', isMobile: true, capacity: 120 },
  { id: 'wh-ne-central', country: 'NE', name: 'Entrepôt central — Niamey', kind: 'central', address: 'Zone industrielle de Niamey', capacity: 3500 },
  { id: 'wh-ne-agence', country: 'NE', name: 'Dépôt Agence Niamey Plateau', kind: 'agence', agency: 'Niamey Plateau', address: 'Plateau, près du grand marché', capacity: 1000 },
  { id: 'wh-ml-central', country: 'ML', name: 'Entrepôt central — Bamako', kind: 'central', address: 'Zone industrielle de Bamako', capacity: 3000 },
  { id: 'wh-ml-agence', country: 'ML', name: 'Dépôt Agence Bamako Hamdallaye', kind: 'agence', agency: 'Bamako Hamdallaye', address: 'Hamdallaye ACI', capacity: 900 },
];

const locs = (wh: string, codes: string[]) => codes.map((code, i) => ({ id: `loc-${wh}-${i}`, warehouseId: wh, code, label: code }));

export const LOCATIONS: Location[] = [
  ...locs('wh-tg-central', ['A-01-01', 'A-01-02', 'A-02-01', 'B-01-01', 'B-02-03', 'C-01-01']),
  ...locs('wh-tg-agence-lome', ['A-01-01', 'A-02-01']),
  ...locs('wh-tg-agence-kara', ['A-01-01']),
  ...locs('wh-ne-central', ['A-01-01', 'B-01-02']),
  ...locs('wh-ne-agence', ['A-01-01']),
  ...locs('wh-ml-central', ['A-01-01', 'B-01-01']),
  ...locs('wh-ml-agence', ['A-01-01']),
];

export const warehouseById = (id: string) => WAREHOUSES.find((w) => w.id === id);
export const locationById = (id: string) => LOCATIONS.find((l) => l.id === id);

// ---------------------------------------------------------------- Articles

const lvl = (entries: [string, number, number, number?][]) =>
  Object.fromEntries(entries.map(([k, p, r, s]) => [k, { physical: p, reserved: r, ...(s ? { safety: s } : {}) }]));

export const STOCK_ITEMS: StockItem[] = [
  // — Togo
  { id: 'it-tg-phone', sku: 'TEL-SAM-A15', barcode: '6194001000017', name: 'Samsung Galaxy A15 128 Go', category: 'Téléphonie', country: 'TG', unit: 'pièce', costPrice: 185000, salePrice: 249000, hasSerial: true, hasLots: false, trackExpiry: false, threshold: 4, levels: lvl([['wh-tg-central', 18, 3, 8], ['wh-tg-agence-lome', 6, 1, 2], ['wh-tg-agence-kara', 2, 0, 1]]) },
  { id: 'it-tg-moto', sku: 'MOTO-TV50', barcode: '6194001000024', name: 'Moto TVS Apache RTR 160', category: 'Deux-roues', country: 'TG', unit: 'pièce', costPrice: 980000, salePrice: 1250000, hasSerial: true, hasLots: false, trackExpiry: false, threshold: 2, levels: lvl([['wh-tg-central', 7, 1, 2], ['wh-tg-agence-lome', 3, 0, 1]]) },
  { id: 'it-tg-frigo', sku: 'ELECT-FR300', barcode: '6194001000031', name: 'Réfrigérateur 300 L double porte', category: 'Électroménager', country: 'TG', unit: 'pièce', costPrice: 145000, salePrice: 198000, hasSerial: true, hasLots: false, trackExpiry: false, threshold: 3, levels: lvl([['wh-tg-central', 9, 2, 3], ['wh-tg-agence-lome', 4, 0, 1], ['wh-tg-agence-kara', 1, 0, 1]]) },
  { id: 'it-tg-riz', sku: 'ALIM-RIZ25', barcode: '6194001000048', name: 'Riz local 25 kg', category: 'Alimentation', country: 'TG', unit: 'sac', costPrice: 18500, salePrice: 24000, hasSerial: false, hasLots: true, trackExpiry: true, threshold: 20, levels: lvl([['wh-tg-central', 140, 12, 40], ['wh-tg-agence-lome', 45, 5, 15]]) },
  { id: 'it-tg-huile', sku: 'ALIM-HUI5', barcode: '6194001000055', name: 'Huile végétale 5 L', category: 'Alimentation', country: 'TG', unit: 'bidon', costPrice: 6200, salePrice: 8500, hasSerial: false, hasLots: true, trackExpiry: true, threshold: 30, levels: lvl([['wh-tg-central', 210, 15, 60], ['wh-tg-agence-lome', 60, 8, 20], ['wh-tg-agence-kara', 12, 0, 10]]) },
  { id: 'it-tg-tv', sku: 'ELECT-TV43', barcode: '6194001000062', name: 'TV LED 43" Full HD', category: 'Électronique', country: 'TG', unit: 'pièce', costPrice: 210000, salePrice: 285000, hasSerial: true, hasLots: false, trackExpiry: false, threshold: 3, levels: lvl([['wh-tg-central', 11, 2, 4], ['wh-tg-agence-lome', 5, 1, 2]]) },
  // — Niger
  { id: 'it-ne-phone', sku: 'TEL-INFINIX', barcode: '6194001000079', name: 'Infinix Hot 40i 128 Go', category: 'Téléphonie', country: 'NE', unit: 'pièce', costPrice: 95000, salePrice: 135000, hasSerial: true, hasLots: false, trackExpiry: false, threshold: 5, levels: lvl([['wh-ne-central', 22, 4, 10], ['wh-ne-agence', 8, 1, 3]]) },
  { id: 'it-ne-mil', sku: 'ALIM-MIL50', barcode: '6194001000086', name: 'Mil local 50 kg', category: 'Alimentation', country: 'NE', unit: 'sac', costPrice: 16000, salePrice: 21000, hasSerial: false, hasLots: true, trackExpiry: true, threshold: 25, levels: lvl([['wh-ne-central', 95, 10, 25], ['wh-ne-agence', 30, 4, 10]]) },
  { id: 'it-ne-sol', sku: 'ELECT-SOL200', barcode: '6194001000093', name: 'Ventilateur sur pied 16"', category: 'Électroménager', country: 'NE', unit: 'pièce', costPrice: 18500, salePrice: 27000, hasSerial: false, hasLots: false, trackExpiry: false, threshold: 15, levels: lvl([['wh-ne-central', 48, 6, 15]]) },
  { id: 'it-ne-bic', sku: 'ELECT-BICYCLE', barcode: '6194001000100', name: 'Bicyclette de ville', category: 'Deux-roues', country: 'NE', unit: 'pièce', costPrice: 42000, salePrice: 58000, hasSerial: true, hasLots: false, trackExpiry: false, threshold: 4, levels: lvl([['wh-ne-central', 14, 2, 3]]) },
  // — Mali
  { id: 'it-ml-phone', sku: 'TEL-TECNO', barcode: '6194001000117', name: 'Tecno Spark 20 256 Go', category: 'Téléphonie', country: 'ML', unit: 'pièce', costPrice: 78000, salePrice: 115000, hasSerial: true, hasLots: false, trackExpiry: false, threshold: 5, levels: lvl([['wh-ml-central', 26, 5, 8], ['wh-ml-agence', 9, 2, 3]]) },
  { id: 'it-ml-riz', sku: 'ALIM-RIZ50-ML', barcode: '6194001000124', name: 'Riz parfumé 50 kg', category: 'Alimentation', country: 'ML', unit: 'sac', costPrice: 28000, salePrice: 36000, hasSerial: false, hasLots: true, trackExpiry: true, threshold: 15, levels: lvl([['wh-ml-central', 60, 8, 20], ['wh-ml-agence', 20, 3, 8]]) },
  { id: 'it-ml-coc', sku: 'ELECT-COC700', barcode: '6194001000131', name: 'Cocotte minute 7 L', category: 'Électroménager', country: 'ML', unit: 'pièce', costPrice: 24000, salePrice: 35000, hasSerial: false, hasLots: false, trackExpiry: false, threshold: 8, levels: lvl([['wh-ml-central', 0, 2, 5], ['wh-ml-agence', 5, 0, 3]]) },
];

export const itemById = (id: string) => STOCK_ITEMS.find((i) => i.id === id);
export const itemsOfCountry = (c: CountryCode | 'ALL') => STOCK_ITEMS.filter((i) => c === 'ALL' || i.country === c);
export const warehousesOfCountry = (c: CountryCode | 'ALL') => WAREHOUSES.filter((w) => c === 'ALL' || w.country === c);
export const warehousesOf = (country: CountryCode) => WAREHOUSES.filter((w) => w.country === country);

// ---------------------------------------------------------------- Lots & numéros de série

export const LOTS: Lot[] = [
  { id: 'lot-riz-tg-1', itemId: 'it-tg-riz', code: 'LOT-TG-RIZ-2409', expiry: '2027-09-30', qty: { 'wh-tg-central': 90, 'wh-tg-agence-lome': 30 } },
  { id: 'lot-riz-tg-2', itemId: 'it-tg-riz', code: 'LOT-TG-RIZ-2411', expiry: '2028-02-28', qty: { 'wh-tg-central': 50, 'wh-tg-agence-lome': 15 } },
  { id: 'lot-huile-tg', itemId: 'it-tg-huile', code: 'LOT-TG-HUI-2501', expiry: '2026-12-31', qty: { 'wh-tg-central': 210, 'wh-tg-agence-lome': 60, 'wh-tg-agence-kara': 12 } },
  { id: 'lot-huile-tg-2', itemId: 'it-tg-huile', code: 'LOT-TG-HUI-2503', expiry: '2027-06-30', qty: { 'wh-tg-central': 0, 'wh-tg-agence-lome': 0, 'wh-tg-agence-kara': 0 } },
  { id: 'lot-mil-ne', itemId: 'it-ne-mil', code: 'LOT-NE-MIL-2502', expiry: '2027-04-15', qty: { 'wh-ne-central': 95, 'wh-ne-agence': 30 } },
  { id: 'lot-riz-ml', itemId: 'it-ml-riz', code: 'LOT-ML-RIZ-2501', expiry: '2027-08-20', qty: { 'wh-ml-central': 60, 'wh-ml-agence': 20 } },
];

const CLIENTS = ['Kossi Agbeko', 'Aïssata Traoré', 'Moussa Issoufou', 'Fatou Diallo', 'Yao Mensah'];

const serials = (itemId: string, wh: string, count: number, prefix: string, start = 1): SerialNumber[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `sn-${itemId}-${i}`, itemId, warehouseId: wh, value: `${prefix}${String(start + i).padStart(6, '0')}`,
    status: i < count - 2 ? 'en_stock' : i === count - 2 ? 'reserve' : 'vendu',
    clientName: i >= count - 2 ? `${CLIENTS[i % CLIENTS.length]} — ${itemId.slice(3, 5).toUpperCase()}-${String(1200 + i).padStart(4, '0')}` : undefined,
  }));

export const SERIALS: SerialNumber[] = [
  ...serials('it-tg-phone', 'wh-tg-central', 12, 'SN3567'),
  ...serials('it-tg-phone', 'wh-tg-agence-lome', 5, 'SN3567'),
  ...serials('it-tg-moto', 'wh-tg-central', 6, 'MOTO26'),
  ...serials('it-tg-moto', 'wh-tg-agence-lome', 3, 'MOTO26'),
  ...serials('it-tg-frigo', 'wh-tg-central', 8, 'FR26TO'),
  ...serials('it-tg-tv', 'wh-tg-central', 9, 'TV43HD'),
  ...serials('it-ne-phone', 'wh-ne-central', 14, 'INFX40'),
  ...serials('it-ne-bic', 'wh-ne-central', 12, 'VLC26NE'),
  ...serials('it-ml-phone', 'wh-ml-central', 18, 'TECNS20'),
];

export const serialsOf = (itemId: string) => SERIALS.filter((s) => s.itemId === itemId);

// ---------------------------------------------------------------- Réservations (contrats échéanciers)

/** Réservations issues du premier versement validé (module L → M). Expiration paramétrable : libération automatique. */
export const RESERVATIONS: StockReservation[] = [
  { id: 'rs-1', itemId: 'it-tg-phone', warehouseId: 'wh-tg-agence-lome', qty: 1, contract: 'EC-1201', client: 'Kossi Agbeko', expiresAt: '2026-12-14T23:59:00', status: 'active' },
  { id: 'rs-2', itemId: 'it-tg-frigo', warehouseId: 'wh-tg-central', qty: 2, contract: 'EC-1194', client: 'Mawuli Dekpo', expiresAt: '2026-12-11T23:59:00', status: 'active' }, // expirée → libération auto
  { id: 'rs-3', itemId: 'it-tg-riz', warehouseId: 'wh-tg-agence-lome', qty: 5, contract: 'EC-1204', client: 'Afi Mensah', expiresAt: '2026-12-18T23:59:00', status: 'active' },
  { id: 'rs-4', itemId: 'it-ne-bic', warehouseId: 'wh-ne-central', qty: 2, contract: 'EC-0455', client: 'Sani Garba', expiresAt: '2026-12-15T23:59:00', status: 'active' },
  { id: 'rs-5', itemId: 'it-ne-sol', warehouseId: 'wh-ne-central', qty: 2, contract: 'EC-0456', client: 'Halimata Oumarou', expiresAt: '2026-12-10T23:59:00', status: 'active' }, // expirée
  { id: 'rs-6', itemId: 'it-ml-phone', warehouseId: 'wh-ml-agence', qty: 2, contract: 'EC-0788', client: 'Mariam Coulibaly', expiresAt: '2026-12-16T23:59:00', status: 'active' },
  { id: 'rs-7', itemId: 'it-tg-moto', warehouseId: 'wh-tg-agence-lome', qty: 1, contract: 'EC-1187', client: 'Kossi Agbeko', expiresAt: '2026-11-20T23:59:00', status: 'released' }, // libérée puis consommée
  { id: 'rs-8', itemId: 'it-ml-coc', warehouseId: 'wh-ml-agence', qty: 1, contract: 'EC-0790', client: 'Aminata Touré', expiresAt: '2026-11-25T23:59:00', status: 'consumed' }, // vendue → livraison
];

export const reservationsOf = (itemId?: string, warehouseId?: string) =>
  RESERVATIONS.filter((r) => (!itemId || r.itemId === itemId) && (!warehouseId || r.warehouseId === warehouseId));

export const isExpired = (r: StockReservation) => r.status === 'active' && new Date(r.expiresAt).getTime() < Date.now();
export const daysLeft = (r: StockReservation) => Math.ceil((new Date(r.expiresAt).getTime() - Date.now()) / 86_400_000);

// ---------------------------------------------------------------- Mouvements (journal)

const mk = (id: string, d: string, country: CountryCode, itemId: string, wh: string, kind: MovementKind, qty: number, user: string, extra: Partial<StockMovement> = {}): StockMovement =>
  ({ id, date: d, country, itemId, warehouseId: wh, kind, qty, user, ...extra });

export const MOVEMENTS: StockMovement[] = [
  // Togo — réceptions & flux
  mk('mv-01', '2026-11-02T09:12:00', 'TG', 'it-tg-phone', 'wh-tg-central', 'reception', 25, 'Kossi Amegbor', { motive: 'Réception fournisseur Tecno Distribution', locationId: 'loc-wh-tg-central-0' }),
  mk('mv-02', '2026-11-05T10:30:00', 'TG', 'it-tg-phone', 'wh-tg-central', 'transfert', -6, 'Kossi Amegbor', { motive: 'Transfert vers Agence Lomé Centre', locationId: 'loc-wh-tg-central-0' }),
  mk('mv-03', '2026-11-05T15:04:00', 'TG', 'it-tg-phone', 'wh-tg-agence-lome', 'transfert', 6, 'Afi Mensah', { motive: 'Réception transfert TRF-2026-014' }),
  mk('mv-04', '2026-11-10T11:00:00', 'TG', 'it-tg-phone', 'wh-tg-agence-lome', 'reservation', -1, 'Afi Mensah', { motive: 'Réservation contrat échéancier n° EC-1187', locationId: 'loc-wh-tg-agence-lome-0' }),
  mk('mv-05', '2026-11-14T16:22:00', 'TG', 'it-tg-phone', 'wh-tg-agence-lome', 'livraison', -1, 'Afi Mensah', { motive: 'Livraison client Kossi Agbeko — preuve signée', attachment: 'preuve-livraison-1187.jpg' }),
  mk('mv-06', '2026-11-18T09:45:00', 'TG', 'it-tg-phone', 'wh-tg-central', 'reception', 10, 'Kossi Amegbor', { motive: 'Réception fournisseur Samsung Sénégal' }),
  mk('mv-07', '2026-11-20T14:10:00', 'TG', 'it-tg-moto', 'wh-tg-central', 'reception', 8, 'Yao Atari', { motive: 'Réception TVS Lomé' }),
  mk('mv-08', '2026-11-22T10:00:00', 'TG', 'it-tg-moto', 'wh-tg-central', 'transfert', -3, 'Yao Atari', { motive: 'Transfert vers Agence Lomé Centre' }),
  mk('mv-09', '2026-11-22T16:40:00', 'TG', 'it-tg-moto', 'wh-tg-agence-lome', 'transfert', 3, 'Afi Mensah'),
  mk('mv-10', '2026-11-25T13:15:00', 'TG', 'it-tg-moto', 'wh-tg-agence-lome', 'reservation', -1, 'Afi Mensah', { motive: 'Réservation contrat échéancier n° EC-1190' }),
  mk('mv-11', '2026-11-28T09:30:00', 'TG', 'it-tg-riz', 'wh-tg-central', 'reception', 200, 'Mawuli Dekpo', { motive: 'Réception riz local coopérative', locationId: 'loc-wh-tg-central-3' }),
  mk('mv-12', '2026-12-01T11:20:00', 'TG', 'it-tg-riz', 'wh-tg-central', 'livraison', -60, 'Mawuli Dekpo', { motive: 'Livraison tournée agence Lomé' }),
  mk('mv-13', '2026-12-03T09:00:00', 'TG', 'it-tg-riz', 'wh-tg-agence-lome', 'transfert', 45, 'Afi Mensah', { motive: 'Réception transfert TRF-2026-019' }),
  mk('mv-14', '2026-12-05T15:45:00', 'TG', 'it-tg-riz', 'wh-tg-agence-lome', 'livraison', -15, 'Afi Mensah', { motive: 'Ventes comptant semaine 49' }),
  mk('mv-15', '2026-12-08T10:05:00', 'TG', 'it-tg-huile', 'wh-tg-central', 'reception', 300, 'Mawuli Dekpo', { motive: 'Réception TotalÉnergies distribution' }),
  mk('mv-16', '2026-12-09T14:00:00', 'TG', 'it-tg-huile', 'wh-tg-central', 'transfert', -90, 'Mawuli Dekpo'),
  mk('mv-17', '2026-12-09T17:30:00', 'TG', 'it-tg-huile', 'wh-tg-agence-kara', 'transfert', 30, 'Kodjo Savi', { motive: 'Réception transfert TRF-2026-021' }),
  mk('mv-18', '2026-12-10T09:15:00', 'TG', 'it-tg-frigo', 'wh-tg-central', 'reception', 10, 'Yao Atari', { motive: 'Réception Schneider Electric' }),
  mk('mv-19', '2026-12-11T16:00:00', 'TG', 'it-tg-frigo', 'wh-tg-central', 'reservation', -2, 'Kossi Amegbor', { motive: 'Réservations contrats EC-1194, EC-1196' }),
  mk('mv-20', '2026-12-12T10:30:00', 'TG', 'it-tg-tv', 'wh-tg-central', 'reception', 15, 'Kossi Amegbor', { motive: 'Réception LG West Africa' }),
  mk('mv-21', '2026-12-12T13:00:00', 'TG', 'it-tg-tv', 'wh-tg-agence-lome', 'transfert', 5, 'Afi Mensah'),
  // Niger
  mk('mv-22', '2026-11-10T09:00:00', 'NE', 'it-ne-phone', 'wh-ne-central', 'reception', 30, 'Halimata Oumarou', { motive: 'Réception Transsion Niamey' }),
  mk('mv-23', '2026-11-15T11:30:00', 'NE', 'it-ne-phone', 'wh-ne-central', 'transfert', -8, 'Halimata Oumarou'),
  mk('mv-24', '2026-11-15T15:00:00', 'NE', 'it-ne-phone', 'wh-ne-agence', 'transfert', 8, 'Moussa Issoufou'),
  mk('mv-25', '2026-11-20T10:00:00', 'NE', 'it-ne-mil', 'wh-ne-central', 'reception', 150, 'Sani Garba', { motive: 'Réception mil coopérative Tillabéri' }),
  mk('mv-26', '2026-11-25T14:20:00', 'NE', 'it-ne-mil', 'wh-ne-agence', 'transfert', 30, 'Moussa Issoufou'),
  mk('mv-27', '2026-12-01T09:40:00', 'NE', 'it-ne-sol', 'wh-ne-central', 'reception', 60, 'Halimata Oumarou', { motive: 'Réception polystyrène Niamey' }),
  mk('mv-28', '2026-12-02T11:00:00', 'NE', 'it-ne-sol', 'wh-ne-central', 'livraison', -12, 'Halimata Oumarou', { motive: 'Ventes comptant marché Plateau' }),
  mk('mv-29', '2026-12-04T16:10:00', 'NE', 'it-ne-bic', 'wh-ne-central', 'reception', 16, 'Sani Garba', { motive: 'Réception vélos Porto-Novo' }),
  mk('mv-30', '2026-12-06T10:00:00', 'NE', 'it-ne-bic', 'wh-ne-central', 'reservation', -2, 'Moussa Issoufou', { motive: 'Réservation contrats EC-0451, EC-0452' }),
  // Mali
  mk('mv-31', '2026-11-12T09:30:00', 'ML', 'it-ml-phone', 'wh-ml-central', 'reception', 35, 'Aminata Touré', { motive: 'Réception Carlcare Bamako' }),
  mk('mv-32', '2026-11-16T11:00:00', 'ML', 'it-ml-phone', 'wh-ml-central', 'transfert', -10, 'Aminata Touré'),
  mk('mv-33', '2026-11-16T15:30:00', 'ML', 'it-ml-phone', 'wh-ml-agence', 'transfert', 10, 'Mariam Coulibaly'),
  mk('mv-34', '2026-11-21T10:15:00', 'ML', 'it-ml-riz', 'wh-ml-central', 'reception', 90, 'Sekou Diarra', { motive: 'Réception riz Office du Niger' }),
  mk('mv-35', '2026-11-28T14:00:00', 'ML', 'it-ml-riz', 'wh-ml-agence', 'transfert', 25, 'Mariam Coulibaly'),
  mk('mv-36', '2026-12-03T09:00:00', 'ML', 'it-ml-coc', 'wh-ml-central', 'reception', 8, 'Aminata Touré', { motive: 'Réception Seb Bamako' }),
  mk('mv-37', '2026-12-05T13:45:00', 'ML', 'it-ml-coc', 'wh-ml-central', 'perte', -3, 'Sekou Diarra', { motive: 'Casse transport — 3 cocottes hors d’usage', attachment: 'casse-cocotte-05.jpg' }),
  mk('mv-38', '2026-12-09T10:20:00', 'ML', 'it-ml-phone', 'wh-ml-agence', 'livraison', -2, 'Mariam Coulibaly', { motive: 'Livraisons tournées Hamdallaye' }),
  // Libérations automatiques de réservations expirées (critère §11)
  mk('mv-39', '2026-12-11T08:30:00', 'TG', 'it-tg-phone', 'wh-tg-agence-lome', 'liberation', 1, 'Système', { motive: 'Libération auto — réservation EC-1182 expirée sans versement' }),
  mk('mv-40', '2026-12-10T08:30:00', 'NE', 'it-ne-mil', 'wh-ne-agence', 'liberation', 4, 'Système', { motive: 'Libération auto — réservation EC-0448 expirée' }),
  // Retours clients avec état contrôlé (M2)
  mk('mv-41', '2026-12-10T15:20:00', 'TG', 'it-tg-frigo', 'wh-tg-central', 'retour', 1, 'Yao Atari', { motive: 'Retour client — climatisation HS', condition: 'sav', attachment: 'etat-retour-frigo.jpg' }),
  mk('mv-42', '2026-12-09T17:00:00', 'TG', 'it-tg-riz', 'wh-tg-agence-lome', 'retour', 10, 'Afi Mensah', { motive: 'Retour invendu fin de tournée', condition: 'revendable' }),
  mk('mv-43', '2026-12-08T11:10:00', 'NE', 'it-ne-bic', 'wh-ne-central', 'retour', 1, 'Sani Garba', { motive: 'Retour client — cadre fissuré', condition: 'rebut' }),
  // Ajustement d'inventaire avec pièce jointe (M2/M3)
  mk('mv-44', '2026-12-11T18:00:00', 'ML', 'it-ml-coc', 'wh-ml-central', 'ajustement', -1, 'Aminata Touré', { motive: 'Écart inventaire INV-2026-008 — 1 unité non retrouvée', attachment: 'ecart-inv-008.pdf' }),
];

export const movementsOf = (itemId?: string, warehouseId?: string) =>
  MOVEMENTS.filter((m) => (!itemId || m.itemId === itemId) && (!warehouseId || m.warehouseId === warehouseId))
    .sort((a, b) => b.date.localeCompare(a.date));

// ---------------------------------------------------------------- Transferts

export const TRANSFERS: Transfer[] = [
  { id: 'tr-1', ref: 'TRF-2026-021', country: 'TG', fromId: 'wh-tg-central', toId: 'wh-tg-agence-kara', status: 'en_transit', requestedBy: 'Kossi Amegbor', date: '2026-12-09', motive: 'Réapprovisionnement agence Kara avant fêtes', lines: [{ itemId: 'it-tg-huile', qty: 30 }, { itemId: 'it-tg-riz', qty: 40 }] },
  { id: 'tr-2', ref: 'TRF-2026-019', country: 'TG', fromId: 'wh-tg-central', toId: 'wh-tg-agence-lome', status: 'recu', requestedBy: 'Mawuli Dekpo', date: '2026-12-03', motive: 'Réappro riz et huile agence Lomé', lines: [{ itemId: 'it-tg-riz', qty: 45 }, { itemId: 'it-tg-huile', qty: 90 }] },
  { id: 'tr-3', ref: 'TRF-2026-022', country: 'TG', fromId: 'wh-tg-agence-lome', toId: 'wh-tg-central', status: 'demande', requestedBy: 'Afi Mensah', date: '2026-12-12', motive: 'Retour excédent frigos agence vers central', lines: [{ itemId: 'it-tg-frigo', qty: 1 }] },
  { id: 'tr-4', ref: 'TRF-2026-018', country: 'TG', fromId: 'wh-tg-central', toId: 'wh-tg-agence-lome', status: 'ecart', requestedBy: 'Yao Atari', date: '2026-11-28', motive: 'Transfert téléphones', lines: [{ itemId: 'it-tg-phone', qty: 6 }] },
  { id: 'tr-5', ref: 'TRF-2026-014', country: 'TG', fromId: 'wh-tg-central', toId: 'wh-tg-agence-lome', status: 'recu', requestedBy: 'Kossi Amegbor', date: '2026-11-05', motive: 'Premier stock téléphones agence', lines: [{ itemId: 'it-tg-phone', qty: 6 }] },
  { id: 'tr-6', ref: 'TRF-2026-008', country: 'NE', fromId: 'wh-ne-central', toId: 'wh-ne-agence', status: 'recu', requestedBy: 'Halimata Oumarou', date: '2026-11-15', motive: 'Réappro agence Plateau', lines: [{ itemId: 'it-ne-phone', qty: 8 }, { itemId: 'it-ne-mil', qty: 30 }] },
  { id: 'tr-7', ref: 'TRF-2026-011', country: 'ML', fromId: 'wh-ml-central', toId: 'wh-ml-agence', status: 'en_transit', requestedBy: 'Aminata Touré', date: '2026-11-16', motive: 'Réappro téléphones Hamdallaye', lines: [{ itemId: 'it-ml-phone', qty: 10 }] },
];

// ---------------------------------------------------------------- Bons de commande

export const PURCHASE_ORDERS: PurchaseOrder[] = [
  { id: 'po-1', ref: 'BC-2026-031', supplier: 'Tecno Distribution Lomé', country: 'TG', warehouseId: 'wh-tg-central', status: 'envoye', date: '2026-12-10', expectedAt: '2026-12-20', lines: [{ itemId: 'it-tg-phone', ordered: 30, received: 0 }, { itemId: 'it-tg-tv', ordered: 10, received: 0 }] },
  { id: 'po-2', ref: 'BC-2026-030', supplier: 'TotalÉnergies Lomé', country: 'TG', warehouseId: 'wh-tg-central', status: 'recu_partiel', date: '2026-12-05', expectedAt: '2026-12-15', lines: [{ itemId: 'it-tg-huile', ordered: 200, received: 120 }] },
  { id: 'po-3', ref: 'BC-2026-029', supplier: 'Coopérative riz maritime', country: 'TG', warehouseId: 'wh-tg-central', status: 'recu', date: '2026-11-28', expectedAt: '2026-12-05', lines: [{ itemId: 'it-tg-riz', ordered: 200, received: 200 }] },
  { id: 'po-4', ref: 'BC-2026-032', supplier: 'Samsung Sénégal', country: 'TG', warehouseId: 'wh-tg-central', status: 'brouillon', date: '2026-12-12', expectedAt: '2026-12-28', lines: [{ itemId: 'it-tg-phone', ordered: 20, received: 0 }] },
  { id: 'po-5', ref: 'BC-2026-024', supplier: 'Transsion Niamey', country: 'NE', warehouseId: 'wh-ne-central', status: 'envoye', date: '2026-12-08', expectedAt: '2026-12-18', lines: [{ itemId: 'it-ne-phone', ordered: 25, received: 0 }] },
  { id: 'po-6', ref: 'BC-2026-027', supplier: 'Carlcare Bamako', country: 'ML', warehouseId: 'wh-ml-central', status: 'cloture', date: '2026-11-20', expectedAt: '2026-11-30', lines: [{ itemId: 'it-ml-phone', ordered: 35, received: 35 }] },
];

// ---------------------------------------------------------------- Inventaires

export const INVENTORIES: InventoryCount[] = [
  { id: 'ic-1', ref: 'INV-2026-012', country: 'TG', warehouseId: 'wh-tg-agence-lome', type: 'tournant', status: 'en_cours', startedAt: '2026-12-11T08:00:00', countedBy: 'Afi Mensah', lines: [{ itemId: 'it-tg-phone', locationId: 'loc-wh-tg-agence-lome-0', counted: 5 }, { itemId: 'it-tg-frigo', counted: 3 }] },
  { id: 'ic-2', ref: 'INV-2026-011', country: 'TG', warehouseId: 'wh-tg-central', type: 'complet', status: 'clos', startedAt: '2026-11-15T08:00:00', closedAt: '2026-11-17T17:00:00', countedBy: 'Kossi Amegbor', lines: [{ itemId: 'it-tg-riz', locationId: 'loc-wh-tg-central-3', counted: 138 }, { itemId: 'it-tg-huile', counted: 205 }] },
  { id: 'ic-3', ref: 'INV-2026-008', country: 'NE', warehouseId: 'wh-ne-central', type: 'tournant', status: 'en_cours', startedAt: '2026-12-10T09:00:00', countedBy: 'Halimata Oumarou', lines: [{ itemId: 'it-ne-sol', counted: 45 }] },
];

// ---------------------------------------------------------------- Moteur métier

export interface Qty { physical: number; reserved: number; available: number }

/** Quantité réservée par des réservations expirées non encore libérées (retombent en disponible automatiquement). */
const expiredReservedQty = (itemId: string, warehouseId: string) =>
  RESERVATIONS.filter((r) => r.itemId === itemId && r.warehouseId === warehouseId && isExpired(r))
    .reduce((s, r) => s + r.qty, 0);

export const qtyOf = (item: StockItem, warehouseId: string): Qty => {
  const l = item.levels[warehouseId] ?? { physical: 0, reserved: 0 };
  const reserved = Math.max(0, l.reserved - expiredReservedQty(item.id, warehouseId));
  return { physical: l.physical, reserved, available: l.physical - reserved };
};

/** Règle d'or : Disponible = Physique − Réservé (cahier M2). */
export const availableOf = (item: StockItem, warehouseId: string) => qtyOf(item, warehouseId).available;

export const qtyForScope = (item: StockItem, scope: CountryCode | 'ALL', warehouseId?: string): Qty => {
  const whs = WAREHOUSES.filter((w) => (warehouseId ? w.id === warehouseId : w.country === (scope === 'ALL' ? item.country : scope)));
  return whs.reduce<Qty>((a, w) => {
    const q = qtyOf(item, w.id);
    return { physical: a.physical + q.physical, reserved: a.reserved + q.reserved, available: a.available + q.available };
  }, { physical: 0, reserved: 0, available: 0 });
};

/** Valorisation au coût moyen pondéré : Σ (physique × prix d'achat). */
export const stockValue = (country: CountryCode | 'ALL', warehouseId?: string) =>
  STOCK_ITEMS.filter((i) => country === 'ALL' || i.country === country)
    .reduce((sum, i) => sum + qtyForScope(i, country, warehouseId).physical * i.costPrice, 0);

export const valueAtRetail = (country: CountryCode | 'ALL', warehouseId?: string) =>
  STOCK_ITEMS.filter((i) => country === 'ALL' || i.country === country)
    .reduce((sum, i) => sum + qtyForScope(i, country, warehouseId).physical * i.salePrice, 0);

export interface StockAlert { item: StockItem; warehouseId: string; kind: StockAlertKind; qty: Qty }

/** Alertes : rupture (disponible ≤ 0 avec physique > 0 ou rupture franche) et sous-seuil. */
export const stockAlerts = (country: CountryCode | 'ALL'): StockAlert[] => {
  const out: StockAlert[] = [];
  for (const item of itemsOfCountry(country)) {
    for (const wh of warehousesOf(item.country)) {
      if (!(wh.id in item.levels)) continue; // entrepôt où l'article n'est pas stocké
      const q = qtyOf(item, wh.id);
      if (q.available <= 0 && q.physical > 0) out.push({ item, warehouseId: wh.id, kind: 'rupture', qty: q });
      else if (q.available <= item.threshold) out.push({ item, warehouseId: wh.id, kind: 'seuil', qty: q });
    }
  }
  return out;
};

export const ruptures = (country: CountryCode | 'ALL') => stockAlerts(country).filter((a) => a.kind === 'rupture');
export const sousSeuil = (country: CountryCode | 'ALL') => stockAlerts(country).filter((a) => a.kind === 'seuil');

/** Stock de sécurité par entrepôt (M1) : disponible ≤ sécurité sans être sous seuil. */
export const safetyStockAlerts = (country: CountryCode | 'ALL'): StockAlert[] => {
  const out: StockAlert[] = [];
  for (const item of itemsOfCountry(country)) {
    for (const wh of warehousesOf(item.country)) {
      const safety = item.levels[wh.id]?.safety;
      if (!safety) continue;
      const q = qtyOf(item, wh.id);
      if (q.available <= safety && q.available > item.threshold) out.push({ item, warehouseId: wh.id, kind: 'securite', qty: q });
    }
  }
  return out;
};

/** Articles dormants : aucune sortie (livraison/vente) depuis plus de 90 jours. */
export const dormantItems = (country: CountryCode | 'ALL', days = 90) => {
  const limit = Date.now() - days * 86_400_000;
  return itemsOfCountry(country).filter((i) => {
    const sorties = MOVEMENTS.filter((m) => m.itemId === i.id && m.qty < 0 && m.kind !== 'transfert');
    return sorties.length > 0 && Math.max(...sorties.map((m) => new Date(m.date).getTime())) < limit;
  });
};

/** Top articles par volume de sorties sur 30 jours. */
export const topMovers = (country: CountryCode | 'ALL', days = 30) => {
  const limit = Date.now() - days * 86_400_000;
  const map = new Map<string, number>();
  for (const m of MOVEMENTS) {
    if (m.country !== country && country !== 'ALL') continue;
    if (m.qty >= 0 || new Date(m.date).getTime() < limit) continue;
    map.set(m.itemId, (map.get(m.itemId) ?? 0) - m.qty);
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([id, qty]) => ({ item: itemById(id)!, qty }));
};

/** Réapprovisionnement proposé : disponible < seuil → commande fournisseur ou transfert central. */
export interface ReapproSuggestion { item: StockItem; warehouseId: string; current: number; suggested: number; source: 'commande' | 'transfert' }
export const reapproSuggestions = (country: CountryCode | 'ALL'): ReapproSuggestion[] => {
  const out: ReapproSuggestion[] = [];
  for (const a of sousSeuil(country)) {
    const central = warehousesOf(a.item.country).find((w) => w.kind === 'central');
    const centralQty = central ? qtyOf(a.item, central.id) : null;
    const canTransfer = centralQty && centralQty.available > a.item.threshold * 2;
    out.push({
      item: a.item, warehouseId: a.warehouseId, current: a.qty.available,
      suggested: a.item.threshold * 2 - a.qty.available,
      source: canTransfer ? 'transfert' : 'commande',
    });
  }
  return out;
};

/** Transferts en transit pour un pays. */
export const transfersInTransit = (country: CountryCode | 'ALL') =>
  TRANSFERS.filter((t) => (country === 'ALL' || t.country === country) && t.status === 'en_transit');

/** Unités physiques stockées dans un entrepôt (toutes catégories). */
export const unitsIn = (warehouseId: string, country?: CountryCode | 'ALL') =>
  STOCK_ITEMS.filter((i) => !country || country === 'ALL' || i.country === country)
    .reduce((sum, i) => sum + (i.levels[warehouseId]?.physical ?? 0), 0);

/** Occupation d'un entrepôt en % de sa capacité. */
export const occupancy = (w: Warehouse) => (w.capacity ? (unitsIn(w.id) / w.capacity) * 100 : 0);

export const reservationsPending = (country: CountryCode | 'ALL') =>
  itemsOfCountry(country).reduce((sum, i) =>
    sum + WAREHOUSES.filter((w) => w.country === i.country).reduce((a, w) => a + qtyOf(i, w.id).reserved, 0), 0);

/** Réservations actives (non expirées) d'un pays — avec échéance. */
export const activeReservations = (country: CountryCode | 'ALL') =>
  RESERVATIONS.filter((r) => {
    const item = itemById(r.itemId);
    return item && (country === 'ALL' || item.country === country) && r.status === 'active' && !isExpired(r);
  }).sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));

/** Réservations expirées non libérées — libération automatique (critère §11). */
export const expiredReservations = (country: CountryCode | 'ALL') =>
  RESERVATIONS.filter((r) => {
    const item = itemById(r.itemId);
    return item && (country === 'ALL' || item.country === country) && r.status === 'active' && isExpired(r);
  });

/** Réservations arrivant à expiration sous N jours (actives ou expirées). */
export const expiringReservations = (country: CountryCode | 'ALL', days = 7) => {
  const limit = Date.now() + days * 86_400_000;
  return RESERVATIONS.filter((r) => {
    const item = itemById(r.itemId);
    return item && (country === 'ALL' || item.country === country) && r.status === 'active' && new Date(r.expiresAt).getTime() <= limit;
  }).sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
};

/** Lots périssables arrivant à expiration sous N jours avec quantité restante. */
export const lotsExpiring = (country: CountryCode | 'ALL', days = 60) => {
  const limit = Date.now() + days * 86_400_000;
  return LOTS.filter((l) => {
    const item = itemById(l.itemId);
    return item && (country === 'ALL' || item.country === country)
      && new Date(l.expiry).getTime() <= limit && Object.values(l.qty).some((n) => n > 0);
  }).sort((a, b) => a.expiry.localeCompare(b.expiry));
};

/** Couverture de stock en jours : disponible total ÷ sortie moyenne des 30 derniers jours (M4). */
export const daysOfCoverage = (country: CountryCode | 'ALL'): number | null => {
  const limit = Date.now() - 30 * 86_400_000;
  let available = 0, out = 0;
  for (const i of itemsOfCountry(country)) {
    for (const w of WAREHOUSES.filter((x) => x.country === i.country)) available += qtyOf(i, w.id).available;
    out += MOVEMENTS.filter((m) => m.itemId === i.id && m.qty < 0 && m.kind !== 'transfert' && m.kind !== 'reservation' && new Date(m.date).getTime() > limit)
      .reduce((s, m) => s - m.qty, 0);
  }
  return out > 0 ? Math.round(available / (out / 30)) : null;
};

/** Valeur immobilisée des articles dormants (>90 j sans sortie), au coût. */
export const dormantValue = (country: CountryCode | 'ALL') => {
  const ws = WAREHOUSES.filter((w) => country === 'ALL' || w.country === country);
  return dormantItems(country).reduce((s, i) => s + ws.filter((w) => w.country === i.country)
    .reduce((a, w) => a + qtyOf(i, w.id).physical * i.costPrice, 0), 0);
};

/** Flux hebdomadaire des 6 dernières semaines : entrées / sorties (pour le graphique du dashboard). */
export const flowSeries = (country: CountryCode | 'ALL') => {
  const buckets: { label: string; entrees: number; sorties: number }[] = [];
  const now = Date.now();
  for (let w = 5; w >= 0; w--) {
    const start = now - (w + 1) * 7 * 86_400_000, end = now - w * 7 * 86_400_000;
    const rows = MOVEMENTS.filter((m) => (country === 'ALL' || m.country === country) && new Date(m.date).getTime() > start && new Date(m.date).getTime() <= end);
    buckets.push({
      label: new Date(start).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }),
      entrees: rows.filter((m) => m.qty > 0).reduce((s, m) => s + m.qty, 0),
      sorties: Math.abs(rows.filter((m) => m.qty < 0).reduce((s, m) => s + m.qty, 0)),
    });
  }
  return buckets;
};

/** Inventaires en cours d'un pays. */
export const inventoriesInProgress = (country: CountryCode | 'ALL') =>
  INVENTORIES.filter((c) => (country === 'ALL' || c.country === country) && c.status === 'en_cours');

/** Bons de commande en retard (date prévue dépassée, non clôturés). */
export const overduePurchaseOrders = (country: CountryCode | 'ALL') => {
  const today = new Date().toISOString().slice(0, 10);
  return PURCHASE_ORDERS.filter((p) => (country === 'ALL' || p.country === country) && p.status !== 'cloture' && p.expectedAt < today);
};

export const TRANSFER_STATUS_LABEL: Record<TransferStatus, string> = {
  demande: 'Demandé', en_transit: 'En transit', recu: 'Reçu', ecart: 'Écart',
};
export const PO_STATUS_LABEL: Record<PoStatus, string> = {
  brouillon: 'Brouillon', envoye: 'Envoyé', recu_partiel: 'Reçu partiellement', recu: 'Reçu', cloture: 'Clôturé',
};
export const MOVEMENT_LABEL: Record<MovementKind, string> = {
  reception: 'Réception', reservation: 'Réservation', liberation: 'Libération', livraison: 'Livraison',
  transfert: 'Transfert', retour: 'Retour', ajustement: 'Ajustement', perte: 'Perte / casse / vol',
};
export const RETURN_CONDITION_LABEL: Record<ReturnCondition, string> = {
  revendable: 'Revendable', sav: 'SAV', rebut: 'Rebut',
};
export const SERIAL_STATUS_LABEL: Record<SerialStatus, string> = {
  en_stock: 'En stock', reserve: 'Réservé', vendu: 'Vendu', sav: 'SAV',
};
