const nf = new Intl.NumberFormat('fr-FR');

/** 185000 → « 185 000 FCFA » */
export const fcfa = (n: number) => `${nf.format(n)} FCFA`;
export const num = (n: number) => nf.format(n);
export const pct = (n: number, digits = 0) => `${n.toFixed(digits).replace('.', ',')} %`;

export const date = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
export const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
export const dateTime = (iso: string) => `${date(iso)} · ${time(iso)}`;

export const initials = (name: string) =>
  name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

const localIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Date du jour au format AAAA-MM-JJ (heure locale). */
export const today = () => localIso(new Date());
/** Il y a 24 h, même format (agents hors ligne depuis plus d'un jour). */
export const yesterday = () => localIso(new Date(Date.now() - 86_400_000));
