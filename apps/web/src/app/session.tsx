/**
 * La sessió: qui ets, què veus i què pots fer.
 *
 * És l'única peça que sap si hi ha algú connectat. Tot el que necessita saber-ho hi
 * passa, i per això les pantalles no han de comprovar mai el token elles mateixes.
 *
 * Carrega el perfil, les preferències, els àmbits i els projectes **d'una tirada** en
 * entrar: són el que necessiten totes les pantalles i demanar-los per separat a cada
 * navegació donaria quatre estats de càrrega per a una sola pàgina.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  ApiError,
  api,
  bindSessionUser,
  currentSessionEpoch,
  currentTokens,
  loadTokens,
  onSessionExpired,
  setTokens,
  TOKEN_STORAGE_KEY,
  type Tokens,
} from './api.js';
import { isLocale, negotiate, setLocale, type Locale } from '@fem-ho/contracts';
import { applyAccent, applyDefaults, applyTheme } from './theme.js';
import {
  clearBrowserPushForUser,
  disableBrowserPushForUser,
  watchBrowserPush,
} from './notification-device.js';
import {
  accountDatabase,
  isConnectionFailure,
  readSnapshot,
  writeSnapshot,
} from '../sync/cache.js';

/**
 * Posa l'idioma actiu i l'anuncia a la pàgina.
 *
 * L'`lang` de l'`<html>` no és decoració: és el que fa que el lector de pantalla llegeixi
 * amb la pronúncia bona i que el navegador ofereixi de traduir —o no— la pàgina. Amb un
 * `lang="ca"` fix, una pantalla en castellà es llegiria amb accent català.
 */
function applyLocale(value: unknown): void {
  const locale: Locale = isLocale(value) ? value : negotiate(navigator.languages);
  setLocale(locale);
  document.documentElement.lang = locale;
}
import type { Info, Project, Scope, UserProfile, UserSettings } from './types.js';

export interface SessionData {
  profile: UserProfile;
  settings: UserSettings;
  scopes: Scope[];
  projects: Project[];
  people: { id: string; name: string }[];
  /**
   * El que diu la instància: el nom, la marca i si deixa triar el mode d'àmbits.
   *
   * Va aquí i no a un `useApi` de cada pantalla perquè **el necessiten la barra, Ajustos i
   * el wizard alhora**, i tres crides a la mateixa cosa és com les tres acaben dient coses
   * diferents durant mig segon. Es carrega en paral·lel amb la resta de la sessió.
   */
  instance: Info;
}

export type SessionState =
  { status: 'loading' } | { status: 'anonymous' } | { status: 'ready'; data: SessionData };

interface SessionApi {
  state: SessionState;
  login: (email: string, password: string) => Promise<void>;
  /**
   * Fer-se un compte i entrar-hi.
   *
   * Torna les mateixes credencials que el login, o sigui que aquí no hi ha res de
   * diferent: es desen i es carrega la sessió.
   */
  register: (email: string, name: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Torna a llegir el perfil, els àmbits i els projectes. */
  reload: () => Promise<void>;
  /**
   * Refresca àmbits i projectes sense tocar la resta de la sessió.
   *
   * Ajustos crea i esborra projectes contra el servidor directament, i la resta de
   * l'app —xips, desplegable de projectes, suggeriments de `#`— llegeix la llista que
   * es va carregar en entrar: sense això, un projecte nou no existiria enlloc fins a
   * un refresc complert de la pàgina. A diferència de `reload`, una fallada de xarxa
   * aquí no ha de fer fora ningú: la llista anterior seguia sent certa fa un moment.
   * No llança, doncs: qui el crida no ha de gestionar cap error.
   */
  refreshEntities: () => Promise<void>;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
}

const SessionContext = createContext<SessionApi | null>(null);

async function fetchSession(): Promise<SessionData> {
  const [bundle, scopes, projects, instance] = await Promise.all([
    api.get<{ profile: UserProfile; settings: UserSettings }>('/api/v1/auth/settings'),
    api.get<Scope[]>('/api/v1/scopes'),
    api.get<Project[]>('/api/v1/projects'),
    api.get<Info>('/info'),
  ]);

  // El perfil ja ens diu si es pot consultar el directori. Un compte normal
  // completa les mencions amb els seus àmbits sense provocar un 403 a cada entrada.
  let people =
    bundle.profile.role === 'admin'
      ? await api.get<{ id: string; name: string }[]>('/api/v1/admin/users').catch(() => null)
      : null;
  if (people === null) {
    const perScope = await Promise.all(
      scopes
        .filter((scope) => scope.kind === 'collective')
        .map(async (scope) =>
          api
            .get<{ user_id: string | null; name: string | null }[]>(
              `/api/v1/scopes/${scope.id}/members`,
            )
            .catch(() => []),
        ),
    );
    const unics = new Map<string, string>();
    for (const member of perScope.flat()) {
      if (member.user_id !== null && member.name !== null) unics.set(member.user_id, member.name);
    }
    unics.set(bundle.profile.id, bundle.profile.name);
    people = [...unics].map(([id, name]) => ({ id, name }));
  }

  return { profile: bundle.profile, settings: bundle.settings, scopes, projects, people, instance };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>(() =>
    currentTokens() === null ? { status: 'anonymous' } : { status: 'loading' },
  );

  const load = useCallback(async () => {
    const epoch = currentSessionEpoch();
    const show = (data: SessionData): void => {
      if (epoch !== currentSessionEpoch()) return;
      applyTheme(data.profile.theme);
      applyAccent(data.profile.accent);
      applyLocale(data.profile.locale);
      setState({ status: 'ready', data });
    };
    try {
      const data = await fetchSession();
      if (epoch !== currentSessionEpoch()) return;
      bindSessionUser(data.profile.id);
      show(data);
    } catch (error) {
      if (epoch !== currentSessionEpoch()) return;
      const userId = currentTokens()?.user_id;
      if (userId !== undefined && isConnectionFailure(error)) {
        const db = accountDatabase(userId);
        try {
          const cached = await readSnapshot<SessionData>(db, 'session');
          if (cached?.profile.id === userId) {
            show(cached);
            return;
          }
        } finally {
          db.close();
        }
      }
      // Un 401 vol dir sessió morta; qualsevol altra cosa és una fallada temporal i no
      // ha de fer fora ningú, però sense dades no hi ha res a pintar.
      if (epoch !== currentSessionEpoch()) return;
      if (error instanceof ApiError && error.status === 401) {
        clearBrowserPushForUser(userId);
        setTokens(null);
      }
      applyDefaults();
      setState({ status: 'anonymous' });
    }
  }, []);

  useEffect(() => {
    applyDefaults();
    onSessionExpired((userId) => {
      clearBrowserPushForUser(userId);
      applyDefaults();
      setState({ status: 'anonymous' });
    });
    if (currentTokens() !== null) void load();
    const reconnect = (): void => {
      if (currentTokens() !== null) void load();
    };
    const changeAccount = (event: StorageEvent): void => {
      if (event.key !== TOKEN_STORAGE_KEY) return;
      const saved = loadTokens();
      const active = currentTokens();
      if (saved?.user_id !== undefined && active?.user_id === saved.user_id) return;
      if (saved?.access_token === active?.access_token) return;
      clearBrowserPushForUser(active?.user_id);
      setTokens(saved);
      if (saved === null) applyDefaults();
      setState({ status: saved === null ? 'anonymous' : 'loading' });
      if (saved !== null) void load();
    };
    window.addEventListener('online', reconnect);
    window.addEventListener('storage', changeAccount);
    return () => {
      window.removeEventListener('online', reconnect);
      window.removeEventListener('storage', changeAccount);
    };
  }, [load]);

  const userId = state.status === 'ready' ? state.data.profile.id : undefined;
  useEffect(() => (userId === undefined ? undefined : watchBrowserPush(userId)), [userId]);

  useEffect(() => {
    if (state.status !== 'ready' || currentTokens()?.user_id !== state.data.profile.id) return;
    const db = accountDatabase(state.data.profile.id);
    void writeSnapshot(db, 'session', state.data).finally(() => db.close());
  }, [state]);

  const value = useMemo<SessionApi>(
    () => ({
      state,
      login: async (email, password) => {
        const tokens = await api.post<Tokens>('/api/v1/auth/login', { email, password });
        setTokens(tokens);
        setState({ status: 'loading' });
        await load();
      },
      register: async (email, name, password) => {
        const tokens = await api.post<Tokens>('/api/v1/auth/register', {
          email,
          name,
          password,
          // L'idioma del navegador: l'únic moment en què "automàtic" és inequívoc, perquè
          // encara no hi ha perfil on algú hagi triat res.
          locale: navigator.language.slice(0, 2),
        });
        setTokens(tokens);
        setState({ status: 'loading' });
        await load();
      },
      logout: async () => {
        // El servidor ha de saber-ho per revocar la sessió; que la crida falli no ha
        // d'impedir sortir, perquè llavors no es podria sortir sense connexió.
        const push = disableBrowserPushForUser(currentTokens()?.user_id);
        const revoke = api.post('/api/v1/auth/logout').catch(() => undefined);
        setTokens(null);
        applyDefaults();
        setState({ status: 'anonymous' });
        await Promise.all([revoke, push]);
      },
      reload: load,
      refreshEntities: async () => {
        try {
          const [scopes, projects] = await Promise.all([
            api.get<Scope[]>('/api/v1/scopes'),
            api.get<Project[]>('/api/v1/projects'),
          ]);
          setState((prev) =>
            prev.status === 'ready'
              ? { status: 'ready', data: { ...prev.data, scopes, projects } }
              : prev,
          );
        } catch {
          // Best-effort per contracte (veure el docstring): sense connexió ara mateix,
          // la llista anterior és la darrera coneguda i no cal fer res més.
        }
      },
      updateSettings: async (patch) => {
        const epoch = currentSessionEpoch();
        const settings = await api.patch<UserSettings>('/api/v1/auth/settings', patch);
        if (epoch !== currentSessionEpoch()) return;
        setState((prev) =>
          prev.status === 'ready' ? { status: 'ready', data: { ...prev.data, settings } } : prev,
        );
      },
      updateProfile: async (patch) => {
        const epoch = currentSessionEpoch();
        const profile = await api.patch<UserProfile>('/api/v1/auth/me', patch);
        if (epoch !== currentSessionEpoch()) return;
        applyTheme(profile.theme);
        applyAccent(profile.accent);
        applyLocale(profile.locale);
        setState((prev) => {
          if (prev.status !== 'ready' || prev.data.profile.id !== profile.id) return prev;
          const people = prev.data.people.map((person) =>
            person.id === profile.id ? { ...person, name: profile.name } : person,
          );
          return { status: 'ready', data: { ...prev.data, profile, people } };
        });
      },
    }),
    [state, load],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionApi {
  const value = useContext(SessionContext);
  if (value === null) throw new Error('useSession fora de SessionProvider');
  return value;
}

/**
 * La sessió quan ja se sap que hi és.
 *
 * Les pantalles de dins de l'app no s'han de defensar de `status: 'anonymous'`: el
 * router ja no les munta. Aquest hook ho fa explícit en comptes de deixar-ho a un `!`.
 */
export function useSessionData(): SessionData {
  const { state } = useSession();
  if (state.status !== 'ready') throw new Error('useSessionData sense sessió carregada');
  return state.data;
}
