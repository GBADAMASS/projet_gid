import { syncTheme } from '@/lib/theme';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CountryCode, CountryScope, Role, User } from '@/types/domain';
import { api, setCountryOverride, setUnauthorizedHandler, tokenStore, TwoFactorChallenge } from '@/lib/api';
import { COUNTRIES, OPERATIONS, clearPrivate, hydrate, hydrateCatalog, mergeBootstraps, type Bootstrap, type Catalog } from '@/data/store';
import { flushOutbox, localOperations } from '@/data/outbox';

// Mode démo : données mockées pour visualisation sans backend
const DEMO_MODE = new URLSearchParams(window.location.search).has('demo') || import.meta.env.VITE_DEMO_MODE === 'true';

/** Comptes de démonstration (utilisés uniquement en mode démo sans backend). */
const DEMO_USERS: Record<Role, User> = {
  client: { id: 'demo-client', fullName: 'Kossi Amegbor', phone: '+22890123456', role: 'client', country: 'TG' },
  agent: { id: 'demo-agent', fullName: 'Agent Démo', phone: '+22890112233', role: 'agent', country: 'TG' },
  comptable: { id: 'demo-comptable', fullName: 'Comptable Démo', phone: '+22890001122', role: 'comptable', country: 'TG' },
  superviseur: { id: 'demo-superviseur', fullName: 'Superviseur Démo', phone: '+22890003344', role: 'superviseur', country: 'TG' },
  direction: { id: 'demo-direction', fullName: 'Direction Démo', phone: '+22890005566', role: 'direction', country: 'TG' },
  admin: { id: 'demo-admin', fullName: 'Admin Démo', phone: '+22890007788', role: 'admin', country: 'TG' },
  magasinier: { id: 'demo-magasinier', fullName: 'Magasinier Démo', phone: '+22890009900', role: 'magasinier', country: 'TG' },
  livreur: { id: 'demo-livreur', fullName: 'Livreur Démo', phone: '+22890008899', role: 'livreur', country: 'TG' },
  commercial: { id: 'demo-commercial', fullName: 'Commercial Démo', phone: '+22890006677', role: 'commercial', country: 'TG' },
  agent_recouvrement: { id: 'demo-recouvrement', fullName: 'Recouvrement Démo', phone: '+22890006697', role: 'agent_recouvrement', country: 'TG' },
};

/** Comptes de démonstration créés par le seed de gid-api (mot de passe : « password » - développement uniquement). */
export const DEMO_PHONES: Record<Role, string> = {
  client: '+22890123456',
  agent: '+22890112233',
  commercial: '+22890006677',
  comptable: '+22890001122',
  superviseur: '+22890003344',
  direction: '+22890005566',
  admin: '+22890007788',
  magasinier: '+22890009900',
  livreur: '+22890008899',
  agent_recouvrement: '+22890006697',
};
export const DEMO_PASSWORD = 'password';

/** Seuls ces profils peuvent voir la vue consolidée et changer de pays. */
export const CAN_CONSOLIDATE: Role[] = ['direction', 'admin'];

/** Comptes de groupe (administrateur central, direction) : peuvent consulter un autre pays ou les trois.
 *  L'administrateur d'un pays reste sur son pays (le serveur le refuse de toute façon). */
export const canSwitchCountry = (u: User | null | undefined) =>
  !!u && (u.roles ? u.roles.some((r) => r === 'admin_central' || r === 'direction') : u.role === 'direction');

const GUEST = (country: CountryCode): User => ({ id: '', fullName: 'Invité', phone: '', role: 'client', country });

interface AppState {
  /** Utilisateur connecté ; « Invité » tant que `authenticated` est faux. */
  user: User;
  authenticated: boolean;
  /** Vrai pendant la vérification du jeton au démarrage. */
  booting: boolean;
  /** Connexion par téléphone (+228…) ou par adresse e-mail. */
  login: (identifier: string, password: string) => Promise<User>;
  /** Démo (mode dev) : ouvre le compte de démonstration d'un profil. */
  loginAs: (r: Role) => Promise<User>;
  /** Ouvre la session avec un jeton déjà obtenu (fin d'inscription, nouveau mot de passe). */
  loginWithToken: (token: string, u: User) => Promise<User>;
  logout: () => Promise<void>;
  /** Recharge les données depuis l'API (après une saisie, une validation…). */
  refresh: () => Promise<void>;
  /** Incrémenté à chaque chargement de données. */
  dataVersion: number;
  /** Message après connexion si le pays choisi n'est pas celui du compte. */
  countryNotice?: string;
  dismissCountryNotice: () => void;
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
  const scopeRef = useRef<CountryScope>(scope);
  scopeRef.current = scope;
  const countryRef = useRef<CountryCode>(country);
  countryRef.current = country;
  // Message affiché après connexion quand le pays choisi n'est pas celui du compte (compte rattaché à un pays).
  const [countryNotice, setCountryNotice] = useState<string>();

  useEffect(() => { localStorage.setItem('gid.country', country); }, [country]);
  // Pays affiché : celui choisi dans le sélecteur, sinon celui du compte (vue consolidée : pays du compte).
  const viewCountry: CountryCode = scope === 'ALL' ? (user?.country ?? country) : scope;
  // Couleurs de l'interface publiées pour le pays affiché (Paramètres › Apparence).
  useEffect(() => { void syncTheme(viewCountry); }, [viewCountry]);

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
    if (DEMO_MODE) {
      // Mode démo : données mockées minimales
      hydrate({
        categories: [],
        products: [],
        agencies: [],
        agents: [],
        clients: [],
        operations: [],
        visits: [],
        alerts: [],
        audit: [],
        notifications: [],
        monthlyRevenue: [],
        cashSummary: { TG: { declared: 0, received: 0, validated: 0 }, NE: { declared: 0, received: 0, validated: 0 }, ML: { declared: 0, received: 0, validated: 0 } },
      });
      bump();
      return;
    }
    const sc = scopeRef.current;
    if (sc === 'ALL' && canSwitchCountry(u)) {
      // Vue consolidée : une base par pays côté serveur, assemblées ici.
      const parts = await Promise.all(COUNTRIES.map(async (c) =>
        [c.code, await api<Bootstrap>('/bootstrap', { country: c.code })] as [CountryCode, Bootstrap]));
      hydrate(mergeBootstraps(parts));
    } else {
      hydrate(await api<Bootstrap>('/bootstrap'));
    }
    if (u.role === 'agent') OPERATIONS.unshift(...localOperations(u));
    bump();
  }, []);

  const startSession = useCallback(async (u: User) => {
    // Pays choisi sur l'écran de connexion : un compte de groupe (administrateur central, direction) y entre
    // directement ; un compte rattaché à un pays reste sur le sien, avec un message.
    const chosen = countryRef.current;
    const target: CountryCode = canSwitchCountry(u) ? chosen : u.country;
    setCountryNotice(!canSwitchCountry(u) && chosen !== u.country
      ? `Ce compte est rattaché au ${COUNTRIES.find((c) => c.code === u.country)?.name ?? u.country} : seules ses données sont accessibles. `
        + "Pour consulter un autre pays, connectez-vous avec un compte d'administrateur central ou de direction."
      : undefined);
    setCountryOverride(target !== u.country ? target : null);
    userRef.current = u;
    scopeRef.current = target;
    // Données chargées avant d'afficher les écrans protégés.
    await refresh();
    setUser(u);
    setCountry(target);
    setScope(target);
  }, [refresh]);

  const resetSession = useCallback(() => {
    tokenStore.clear();
    setCountryOverride(null);
    setCountryNotice(undefined);
    userRef.current = null;
    setUser(null);
    clearPrivate();
    window.dispatchEvent(new Event('gid:session-end'));
    bump();
  }, []);

  // Catalogue public (visible avant connexion) puis reprise de session si un jeton est conservé.
  useEffect(() => {
    setUnauthorizedHandler(resetSession);
    if (DEMO_MODE) {
      // Mode démo : pas d'appel API
      hydrateCatalog({ categories: [], products: [] });
      bump();
    } else {
      api<Catalog>('/catalog').then((c) => { hydrateCatalog(c); bump(); }).catch(() => {});
    }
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

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await api<{ token?: string; user?: User; twoFactorRequired?: boolean; challengeId?: string;
      country?: string; channel?: string; devCode?: string | null }>('/auth/login', { body: { identifier, password } });
    if (res.twoFactorRequired) {
      throw new TwoFactorChallenge(res.challengeId!, res.country!, res.channel ?? 'sms', res.devCode ?? undefined);
    }
    const { token, user: u } = res as { token: string; user: User };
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

  const loginAs = useCallback(async (r: Role) => {
    if (DEMO_MODE) {
      // Mode démo : bypass API, utiliser les données mockées
      const demoUser = DEMO_USERS[r];
      userRef.current = demoUser;
      setUser(demoUser);
      setCountry(demoUser.country);
      setScope(demoUser.country);
      return demoUser;
    }
    demoLogin.current ??= login(DEMO_PHONES[r], DEMO_PASSWORD).finally(() => { demoLogin.current = null; });
    return demoLogin.current;
  }, [login]);

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    resetSession();
  }, [resetSession]);

  // Un profil non habilité ne peut jamais rester en vue consolidée ni sur un autre pays.
  useEffect(() => {
    if (user && !canSwitchCountry(user) && scope !== user.country) setScope(user.country);
  }, [user, scope]);

  // Changement de pays : toutes les requêtes visent la base du pays choisi, puis les données sont rechargées.
  const firstScope = useRef(true);
  useEffect(() => {
    if (!user) { setCountryOverride(null); return; }
    setCountryOverride(canSwitchCountry(user) && scope !== 'ALL' && scope !== user.country ? scope : null);
    if (firstScope.current) { firstScope.current = false; return; }
    void refresh();
  }, [scope, user, refresh]);

  const value = useMemo<AppState>(() => ({
    user: user ?? GUEST(country),
    authenticated: !!user,
    booting, login, loginAs, loginWithToken, logout, refresh, dataVersion,
    country, setCountry, scope, setScope, online, setOnline, countryNotice, dismissCountryNotice: () => setCountryNotice(undefined),
  }), [user, booting, login, loginAs, loginWithToken, logout, refresh, dataVersion, country, scope, online, countryNotice]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp doit être utilisé dans <AppProvider>');
  return v;
}
