/**
 * Données fictives du module prospection — à remplacer par l'API.
 * Les dates sont calculées par rapport à aujourd'hui pour que les exemples
 * (relances du jour, prospect sans contact depuis + de 7 jours) restent justes.
 */
import type { CountryCode } from '@/types/domain';
import type { GeoPoint, ModuleOp, MonthlyObjective, Prospect, Tournee } from './types';

const pad = (n: number) => String(n).padStart(2, '0');
const localIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysAgo = (n: number, h = 10) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(h, 15, 0, 0); return d.toISOString(); };
const dayOffset = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return localIso(d); };

/** Points GPS fictifs par pays (remplacés par le vrai GPS sur le terrain). */
export const MOCK_POSITIONS: Record<CountryCode, GeoPoint> = {
  TG: { lat: 6.1256, lng: -1.2254, accuracy: 14, label: 'Bè, Lomé' },
  NE: { lat: 13.5116, lng: 2.1254, accuracy: 22, label: 'Plateau, Niamey' },
  ML: { lat: 12.6392, lng: -8.0029, accuracy: 18, label: 'Hamdallaye, Bamako' },
};

const ev = (id: string, at: string, kind: Prospect['events'][number]['kind'], label: string, detail?: string) =>
  ({ id, at, kind, label, detail });

export const PROSPECTS: Prospect[] = [
  {
    id: 'p1', fullName: 'Kossi Amegbor', phone: '90112233', country: 'TG', district: 'Bè, Lomé',
    etape: 'interesse', score: 'chaud', source: 'porte_a_porte',
    category: 'Électroménager', productInterest: 'Réfrigérateur 300 L', budget: 450000, payment: 'echelonne',
    nextAction: { label: 'Relancer pour fixer le rendez-vous de démonstration', at: dayOffset(0) },
    lastContactAt: daysAgo(1), createdAt: daysAgo(9), sync: 'synchronise',
    position: { lat: 6.1248, lng: -1.2281, accuracy: 16, label: 'Bè-Akodessewa, Lomé' },
    events: [
      ev('e1', daysAgo(9), 'creation', 'Prospect créé', 'Porte-à-porte · quartier Bè'),
      ev('e2', daysAgo(4), 'visite', 'Visite du point de vente', 'Étal de décharge, derrière la pharmacie'),
      ev('e3', daysAgo(2), 'appel', 'Appel de relance', 'Intéressé par le 300 L, budget 450 000 FCFA en 3 mensualités'),
      ev('e4', daysAgo(1), 'whatsapp', 'Envoi du catalogue', 'Photo du réfrigérateur et simulation d\'échéancier'),
    ],
    consentAt: daysAgo(9),
  },
  {
    id: 'p2', fullName: 'Aïssata Traoré', phone: '76123456', country: 'TG', district: 'Tokoin, Lomé',
    etape: 'contacte', score: 'tiede', source: 'recommandation',
    category: 'Mobilité', productInterest: 'Moto à crédit', budget: 650000, payment: 'echelonne',
    nextAction: { label: 'Passer au marché de Tokoin', at: dayOffset(0) },
    lastContactAt: daysAgo(0, 8), createdAt: daysAgo(12), sync: 'local',
    position: { lat: 6.1534, lng: -1.2298, accuracy: 25, label: 'Tokoin-Avenue, Lomé' },
    events: [
      ev('e1', daysAgo(12), 'creation', 'Prospect créé', 'Recommandé par la cliente Kossi Amegbor'),
      ev('e2', daysAgo(0), 'appel', 'Premier appel', 'Demande de repasser en fin de matinée'),
    ],
    consentAt: daysAgo(12),
  },
  {
    id: 'p3', fullName: 'Koffi Mensah', phone: '98234567', country: 'TG', district: 'Agoè, Lomé',
    etape: 'nouveau', score: 'froid', source: 'marche',
    category: 'Énergie', productInterest: 'Panneaux solaires 200 W',
    nextAction: { label: 'Premier contact téléphonique', at: dayOffset(1) },
    lastContactAt: null, createdAt: daysAgo(2), sync: 'local',
    position: { lat: 6.1089, lng: -1.1965, accuracy: 30, label: 'Marché d\'Agoè, Lomé' },
    events: [ev('e1', daysAgo(2), 'creation', 'Prospect créé', 'Relevé au marché d\'Agoè')],
  },
  {
    id: 'p4', fullName: 'Moussa Issoufou', phone: '93111222', country: 'NE', district: 'Plateau, Niamey',
    etape: 'negociation', score: 'chaud', source: 'evenement',
    category: 'Électroménager', productInterest: 'TV 55"', budget: 380000, payment: 'comptant',
    nextAction: { label: 'Envoyer le bon de commande', at: dayOffset(0) },
    lastContactAt: daysAgo(3), createdAt: daysAgo(15), sync: 'echec',
    position: { lat: 13.5121, lng: 2.1128, accuracy: 19, label: 'Plateau, Niamey' },
    events: [
      ev('e1', daysAgo(15), 'creation', 'Prospect créé', 'Salon de l\'équipement ménager, Niamey'),
      ev('e2', daysAgo(6), 'visite', 'Visite de la boutique', 'Compare les prix avec la concurrence'),
      ev('e3', daysAgo(3), 'appel', 'Négociation du prix', 'Demande une remise de 5 %'),
    ],
    consentAt: daysAgo(15),
  },
  {
    id: 'p5', fullName: 'Fatoumata Diallo', phone: '94777889', country: 'NE', district: 'Yantala, Niamey',
    etape: 'interesse', score: 'tiede', source: 'appel',
    category: 'Mobilité', productInterest: 'Vélo cargo', budget: 120000,
    nextAction: { label: 'Confirmer la disponibilité', at: dayOffset(2) },
    lastContactAt: daysAgo(9), createdAt: daysAgo(20), sync: 'synchronise',
    position: { lat: 13.5488, lng: 2.0533, accuracy: 35, label: 'Yantala, Niamey' },
    events: [
      ev('e1', daysAgo(20), 'creation', 'Prospect créé', 'Appel entrant au point de contact'),
      ev('e2', daysAgo(9), 'whatsapp', 'Échange WhatsApp', 'Envoi de la fiche produit'),
    ],
    consentAt: daysAgo(20),
  },
  {
    id: 'p5b', fullName: 'Oumarou Amadou', phone: '90123456', country: 'NE', district: 'Cité des Arts, Niamey',
    etape: 'contacte', score: 'froid', source: 'porte_a_porte',
    category: 'Énergie', productInterest: 'Lampe solaire rechargeable',
    nextAction: { label: 'Relancer — injoignable au premier passage', at: dayOffset(3) },
    lastContactAt: daysAgo(14), createdAt: daysAgo(14), sync: 'synchronise',
    position: { lat: 13.5002, lng: 2.0899, accuracy: 28, label: 'Cité des Arts, Niamey' },
    events: [ev('e1', daysAgo(14), 'creation', 'Prospect créé', 'Porte-à-porte')],
    consentAt: daysAgo(14),
  },
  {
    id: 'p6', fullName: 'Aminata Coulibaly', phone: '76445566', country: 'ML', district: 'Hamdallaye, Bamako',
    etape: 'interesse', score: 'chaud', source: 'recommandation',
    category: 'Électroménager', productInterest: 'Réfrigérateur 250 L', budget: 320000, payment: 'echelonne',
    nextAction: { label: 'Passer commander avec le client parrain', at: dayOffset(1) },
    lastContactAt: daysAgo(2), createdAt: daysAgo(11), sync: 'synchronise',
    position: { lat: 12.6388, lng: -7.9984, accuracy: 12, label: 'Hamdallaye ACI 2000, Bamako' },
    events: [
      ev('e1', daysAgo(11), 'creation', 'Prospect créé', 'Recommandée par un client converti'),
      ev('e2', daysAgo(2), 'visite', 'Visite du point de vente', 'Boutique de quartier, produit visible en vitrine'),
    ],
    consentAt: daysAgo(11),
  },
  {
    id: 'p7', fullName: 'Mariam Ba', phone: '66123456', country: 'ML', district: 'Badalabougou, Bamako',
    etape: 'perdu', score: 'froid', source: 'marche',
    lostReason: 'Prix trop élevés',
    lastContactAt: daysAgo(18), createdAt: daysAgo(30), sync: 'synchronise',
    position: { lat: 12.6103, lng: -7.9411, accuracy: 40, label: 'Marché de Badalabougou, Bamako' },
    events: [
      ev('e1', daysAgo(30), 'creation', 'Prospect créé', 'Relevé au marché'),
      ev('e2', daysAgo(18), 'appel', 'Marqué perdu', 'Motif : prix trop élevés'),
    ],
  },
];

/** Client déjà existant (doublon détecté à la saisie du téléphone, écran 53). */
export const EXISTING_CLIENT = {
  id: 'c-dup-01', dossier: 'GID-TG-0142', fullName: 'Kossi Amegbor', phone: '+22890112233',
  district: 'Bè-Akodessewa, Lomé', country: 'TG' as CountryCode,
  purchases: 1, agency: 'Agence Lomé Centre', agent: 'Yao Mensah',
};

export const TOURNEE: Tournee = {
  id: 't1', startedAt: daysAgo(0, 8),
  position: { lat: 6.1400, lng: -1.2100, accuracy: 18, label: 'Départ : agence Lomé Centre' },
};

export const MODULE_OPS: ModuleOp[] = [
  { id: 'o1', label: 'Prospect créé — Aïssata Traoré', at: daysAgo(0, 8), sync: 'local' },
  { id: 'o2', label: 'Prospect créé — Koffi Mensah', at: daysAgo(2), sync: 'local' },
  { id: 'o3', label: 'Visite enregistrée — Moussa Issoufou', at: daysAgo(1), sync: 'echec' },
  { id: 'o4', label: 'Prospect créé — Kossi Amegbor', at: daysAgo(9), sync: 'synchronise' },
];

export const MONTHLY_OBJECTIVES: MonthlyObjective[] = [
  { id: 'prospects', label: 'Prospects créés', current: 34, target: 50 },
  { id: 'conversions', label: 'Conversions', current: 9, target: 15 },
  { id: 'encaisse', label: 'Encaissé ce mois', current: 1240000, target: 2000000, unit: 'fcfa' },
];

export const LOST_REASONS = [
  { value: 'prix', label: 'Prix trop élevés' },
  { value: 'concurrence', label: 'Concurrence' },
  { value: 'pas_de_besoin', label: 'Pas de besoin' },
  { value: 'injoignable', label: 'Injoignable' },
] as const;
