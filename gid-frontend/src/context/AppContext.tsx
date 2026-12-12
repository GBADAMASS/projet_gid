import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CountryCode, CountryScope, Role, User } from '@/types/domain';
import { api, setUnauthorizedHandler, tokenStore } from '@/lib/api';
import { OPERATIONS, clearPrivate, hydrate, hydrateCatalog, hydrateProspection, type Bootstrap, type Catalog, type ProspectionData } from '@/data/store';
import { flushOutbox, localOperations } from '@/data/outbox';

/** Comptes de démonstration créés par le seeder Laravel (mot de passe : « password »). */
export const DEMO_PHONES: Record<Role, string> = {
  client: '+22890123456',
  agent: '+22890112233',
  comptable: '+22890001122',
  superviseur: '+22890003344',
  direction: '+22890005566',
  admin: '+22890007788',
};
export const DEMO_PASSWORD = 'password';

/** Seuls ces profils peuvent voir la vue consolidée et changer de pays. */
export const CAN_CONSOLIDATE: Role[] = ['direction', 'admin'];

const GUEST = (country: CountryCode): User => ({ id: '', fullName: 'Invité', phone: '', role: 'client', country });

interface AppState {
  /** Utilisateur connecté ; « Invité » tant que `authenticated` est faux. */
  user: User;
  authenticated: boolean;
  /** Vrai pendant la vérification du jeton au démarrage. */
  booting: boolean;
  login: (phone: string, password: string) => Promise<User>;
  /** Démo (mode dev) : ouvre le compte de démonstration d'un profil. */
  loginAs: (r: Role) => Promise<User>;
  /** Ouvre la session avec un jeton déjà obtenu (fin d'inscription, nouveau mot de passe). */
  loginWithToken: (token: string, u: User) => Promise<User>;
  logout: () => Promise<void>;
  /** Recharge les données depuis l'API (après une saisie, une validation…). */
  refresh: () => Promise<void>;
  /** Incrémenté à chaque chargement de données. */
  dataVersion: number;
  /** Pays choisi au premier lancement (client) ou pays de rattachement. */
  country: CountryCode;
  setCountry: (c: CountryCode) => void;
  /** Périmètre affiché dans le back-office (pays ou consolidé). */
  scope: CountryScope;
  setScope: (s: CountryScope) => void;
  online: boolean;
  setOnline: (v: boolean) => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(!!tokenStore.get());
  const [dataVersion, setDataVersion] = useState(0);
  const [country, setCountry] = useState<CountryCode>(() => (localStorage.getItem('gid.country') as CountryCode) ?? 'TG');
  const [scope, setScope] = useState<CountryScope>(country);
  const [online, setOnline] = useState<boolean>(typeof navigator === 'undefined' ? true : navigator.onLine);
  const userRef = useRef<User | null>(null);
  userRef.current = user;

  useEffect(() => { localStorage.setItem('gid.country', country); }, [country]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  const bump = () => setDataVersion((v) => v + 1);

  const refresh = useCallback(async () => {
    const u = userRef.current;
    if (!u) return;
    const [data, pro] = await Promise.all([
      api<Bootstrap>('/bootstrap'),
      api<ProspectionData>('/prospection').catch(() => null),
    ]);
    hydrate(data);
    if (pro) hydrateProspection(pro);
    if (u.role === 'agent') OPERATIONS.unshift(...localOperations(u));
    bump();
  }, []);

  const startSession = useCallback(async (u: User) => {
    // Données chargées avant d'afficher les écrans protégés.
    userRef.current = u;
    await refresh();
    setUser(u);
    setCountry(u.country);
    setScope(u.country);
  }, [refresh]);

  const resetSession = useCallback(() => {
    tokenStore.clear();
    userRef.current = null;
    setUser(null);
    clearPrivate();
    bump();
  }, []);

  // Catalogue public (visible avant connexion) puis reprise de session si un jeton est conservé.
  useEffect(() => {
    setUnauthorizedHandler(resetSession);
    api<Catalog>('/catalog').then((c) => { hydrateCatalog(c); bump(); }).catch(() => {});
    if (!tokenStore.get()) return;
    api<{ user: User }>('/auth/me')
      .then(({ user: u }) => startSession(u))
      .catch(() => resetSession())
      .finally(() => setBooting(false));
  }, [startSession, resetSession]);

  // Retour du réseau : envoi des paiements gardés sur l'appareil.
  useEffect(() => {
    if (!online || user?.role !== 'agent') return;
    flushOutbox().then((r) => { if (r) refresh(); }).catch(() => {});
  }, [online, user, refresh]);

  const login = useCallback(async (phone: string, password: string) => {
    const { token, user: u } = await api<{ token: string; user: User }>('/auth/login', { body: { phone, password } });
    tokenStore.set(token);
    await startSession(u);
    return u;
  }, [startSession]);

  // Une seule connexion de démo à la fois (le StrictMode de React exécute les effets deux fois en dev).
  const demoLogin = useRef<Promise<User> | null>(null);
  const loginWithToken = useCallback(async (token: string, u: User) => {
    tokenStore.set(token);
    await startSession(u);
    return u;
  }, [startSession]);

  const loginAs = useCallback((r: Role) => {
    demoLogin.current ??= login(DEMO_PHONES[r], DEMO_PASSWORD).finally(() => { demoLogin.current = null; });
    return demoLogin.current;
  }, [login]);

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    resetSession();
  }, [resetSession]);

  // Un profil non habilité ne peut jamais rester en vue consolidée ni sur un autre pays.
  useEffect(() => {
    if (user && !CAN_CONSOLIDATE.includes(user.role)) setScope(user.country);
  }, [user, scope]);

  const value = useMemo<AppState>(() => ({
    user: user ?? GUEST(country),
    authenticated: !!user,
    booting, login, loginAs, loginWithToken, logout, refresh, dataVersion,
    country, setCountry, scope, setScope, online, setOnline,
  }), [user, booting, login, loginAs, loginWithToken, logout, refresh, dataVersion, country, scope, online]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp doit être utilisé dans <AppProvider>');
  return v;
}
