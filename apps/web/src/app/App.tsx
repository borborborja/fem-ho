/**
 * L'aplicació: quina pantalla es pinta i què comparteixen totes.
 *
 * Tres pantalles de primer nivell (docs/02 §1): **login**, **app** i **compartit
 * públic**. Dins d'app: tauler, tauler general i ajustos. La pàgina pública i la
 * invitació es resolen ABANS de mirar si hi ha sessió, perquè qui hi arriba no en té i
 * enviar-lo al login seria una porta tancada amb la clau a dins.
 */

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { t } from '@fem-ho/contracts';
import { validate as isUuid } from 'uuid';
import { match, useRouter } from './router.js';
import { SessionProvider, useSession, useSessionData } from './session.js';
import { needsScopeModeWizard, resolveScopeMode } from './scope-mode.js';
import { ShortcutHelp } from './ShortcutHelp.js';
import { installShortcuts } from './shortcuts.js';
import { reduceMotion } from './theme.js';
import { ToastProvider, useToasts } from './toasts.js';
import { TopBar } from './TopBar.js';
import type { Agent, Checklist, ScopeSettingsPage } from './types.js';
import { useApi } from './useApi.js';
import { TaskAiProvider } from './task-ai.js';
import { BoardScreen } from '../screens/BoardScreen.js';
import { DashboardScreen } from '../screens/DashboardScreen.js';
import { JoinScopeScreen } from '../screens/JoinScopeScreen.js';
import { InviteScreen, SetupScreen } from '../screens/GateScreens.js';
import { ListScreen } from '../screens/ListScreen.js';
import { LoginScreen } from '../screens/LoginScreen.js';
import { RegisterScreen } from '../screens/RegisterScreen.js';
import { PublicShareScreen } from '../screens/PublicShareScreen.js';
import { CommandPalette } from '../screens/CommandPalette.js';
import { projectNoun } from './project-noun.js';
import { SearchScreen } from '../screens/SearchScreen.js';
import { WelcomeScreen } from '../screens/WelcomeScreen.js';
import type { TaskModalProps } from '../screens/TaskModal.js';
import { ShareTaskDialog } from '../screens/ShareTaskDialog.js';
import { BoardSyncProvider, useBoardQuery } from '../sync/board-sync.js';
import { PomodoroPanel } from '../pomodoro/PomodoroPanel.js';
import { PomodoroProvider } from '../pomodoro/PomodoroProvider.js';

const CalendarScreen = lazy(() =>
  import('../screens/CalendarScreen.js').then(({ CalendarScreen }) => ({
    default: CalendarScreen,
  })),
);
const ReportsScreen = lazy(() =>
  import('../screens/ReportsScreen.js').then(({ ReportsScreen }) => ({ default: ReportsScreen })),
);
const SettingsScreen = lazy(() =>
  import('../screens/SettingsScreen.js').then(({ SettingsScreen }) => ({
    default: SettingsScreen,
  })),
);
const NewChecklistDialog = lazy(() =>
  import('../screens/NewChecklistDialog.js').then(({ NewChecklistDialog }) => ({
    default: NewChecklistDialog,
  })),
);
const TaskModal = lazy(() =>
  import('../screens/TaskModal.js').then(({ TaskModal }) => ({ default: TaskModal })),
);
const ProofRoute = lazy(() =>
  import('../proof/ProofRoute.js').then(({ ProofRoute }) => ({ default: ProofRoute })),
);
const McpConsentScreen = lazy(() =>
  import('../screens/ExternalAccessPanel.js').then(({ McpConsentScreen }) => ({
    default: McpConsentScreen,
  })),
);

function LoadingScreen() {
  return (
    <div role="status" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
      <p style={{ fontSize: 13, color: 'var(--ink-faint)' }}>{t('state.loading')}</p>
    </div>
  );
}

export function App() {
  // Un convidat pot tenir el seu propi compte obert en una altra pestanya.
  // El repte de contrasenya de l'enllaç no ha de tocar aquella sessió.
  const { route } = useRouter();
  const share = match('/s/:token', route.path);
  if (share !== null) return <PublicShareScreen key={share.token} token={share.token!} />;
  return (
    <Suspense fallback={<LoadingScreen />}>
      <SessionProvider>
        <AppRoute />
      </SessionProvider>
    </Suspense>
  );
}

function AppRoute() {
  const { route } = useRouter();
  const { state } = useSession();

  /**
   * Les pàgines de comprovació aïllada, sota `/proof/*`.
   *
   * Piten un component amb dades fixes i **sense servidor**: és el que fa que les
   * proves de tokens, d'arrossegament amb teclat i de xips d'afegida ràpida siguin
   * ràpides i no depenguin de cap base. No són l'app i no han de sortir enlloc de la
   * navegació; les proves hi van per URL directa.
   */
  if (route.path.startsWith('/proof/')) return <ProofRoute path={route.path} />;

  const invite = match('/invite/:token', route.path);
  if (invite !== null) return <InviteScreen token={invite.token!} />;

  /**
   * `/join/:token` és un convit **a un àmbit**, i `/invite/:token` un convit **a la
   * instància**. Es distingeixen a la URL perquè el que passa és molt diferent: el primer
   * demana que ja tinguis compte; el segon te'n crea un.
   */
  const join = match('/join/:token', route.path);
  if (join !== null) {
    if (state.status === 'anonymous') return <LoginScreen />;
    if (state.status === 'loading') return null;
    return <JoinScopeScreen token={join.token!} />;
  }

  /**
   * El registre, quan la instància l'obre.
   *
   * La pantalla hi és sempre i **qui decideix és el servidor**: si el registre està
   * tancat, respon 403 i el formulari ho ensenya. Amagar la ruta al client no protegiria
   * res —l'API és la mateixa per a tothom— i faria que un enllaç compartit portés a una
   * pàgina que no existeix en comptes de dir què passa.
   */
  if (route.path === '/register') {
    if (state.status === 'anonymous') return <RegisterScreen />;
    if (state.status === 'loading') return null;
  }

  if (route.path === '/setup') {
    return <SetupScreen onDone={() => window.location.assign('/')} />;
  }

  if (state.status === 'loading') return <LoadingScreen />;

  if (state.status === 'anonymous')
    return <LoginScreen mcpConnection={route.path === '/connect/mcp'} />;
  if (route.path === '/connect/mcp') {
    const requestId = route.query.get('request') ?? '';
    return <McpConsentScreen key={requestId} requestId={requestId} />;
  }
  return (
    <ToastProvider>
      <BoardSyncProvider key={state.data.profile.id} userId={state.data.profile.id}>
        <TaskAiProvider>
          <PomodoroProvider>
            <AppShell />
            <PomodoroPanel />
          </PomodoroProvider>
        </TaskAiProvider>
      </BoardSyncProvider>
    </ToastProvider>
  );
}

function AppShell() {
  const { route, navigate } = useRouter();
  const { scopes, settings, instance } = useSessionData();
  const mode = resolveScopeMode(instance, settings);

  /**
   * Els àmbits actius viuen a la URL i no a l'estat.
   *
   * Així un enllaç al tauler filtrat es pot compartir i sobreviu a una recàrrega, que
   * és el que la gent espera d'una web. Sense `scopes` a la query, s'agafen tots.
   */
  const fromQuery = route.query.get('scopes');
  const demanats =
    fromQuery === null || fromQuery === ''
      ? []
      : fromQuery.split(',').filter((id) => scopes.some((scope) => scope.id === id));

  /**
   * **En monoàmbit sempre n'hi ha exactament un.**
   *
   * Sense res a l'adreça, el primer; amb una llista, el primer que hi sigui de debò. Que
   * n'hi hagi sempre un i només un és el que fa que la resta de l'app hi caigui sola: el
   * calendari, la bústia i el cercador ja filtren per `activeScopeIds`, i l'afegida ràpida
   * deixa de demanar `#Àmbit` perquè ja en sap el destí.
   *
   * En multiàmbit, res canvia: buit vol dir tots, com sempre.
   */
  const activeScopeIds =
    mode === 'single'
      ? [demanats[0] ?? scopes[0]?.id].filter((id): id is string => id !== undefined)
      : demanats.length === 0
        ? scopes.map((scope) => scope.id)
        : demanats;

  /**
   * Els projectes que es veuen, **buit vol dir tots**.
   *
   * Abans era un de sol (`?project=`) i vivia en un desplegable a la dreta dels àmbits,
   * lluny del que filtra. Ara la tria és per àmbit i es poden marcar diversos alhora, o
   * sigui que el que viatja a la URL és una llista. Buit i "tots" són el mateix estat a
   * posta: no hi ha cap manera de dir "cap projecte", que no voldria dir res.
   */
  const projectsQuery = route.query.get('projects');
  const projectIds = projectsQuery === null || projectsQuery === '' ? [] : projectsQuery.split(',');
  const { notify, dismiss, clear: clearToasts } = useToasts();
  const [openTask, setOpenTask] = useState<string | null>(null);
  const taskQuery = route.path === '/' ? route.query.get('task') : null;
  const linkedTask = taskQuery !== null && isUuid(taskQuery) ? taskQuery : null;
  const displayedTask = linkedTask ?? openTask;
  /** Una tasca nova des de l'edició completa: quina columna, i si és per a la IA. */
  const [newTask, setNewTask] = useState<NonNullable<TaskModalProps['create']> | null>(null);
  const [newChecklist, setNewChecklist] = useState(false);
  const [aiBoard, setAiBoard] = useState(false);
  const [flip, setFlip] = useState<{ transform: string; transition: string } | undefined>(
    undefined,
  );
  const [sharingTask, setSharingTask] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const boardRef = useRef<HTMLDivElement | null>(null);

  const pinned = useApi<Checklist[]>('/api/v1/pinned-checklists', [reloadKey]);
  /**
   * Hi ha IA si hi ha algun agent actiu.
   *
   * No és una preferència a part: un commutador "activar la IA" que es pogués encendre
   * sense cap agent giraria el tauler cap a un tauler que no pot rebre res.
   */
  const agents = useApi<Agent[]>('/api/v1/ai/agents');
  const aiEnabled = (agents.data ?? []).some((agent) => agent.enabled);

  /**
   * Quantes tasques esperen resposta.
   *
   * Es torna a demanar amb `reloadKey`, que és el que puja quan una fitxa canvia: respondre
   * a la pestanya IA baixa la marca, i el punt ha de marxar sense recarregar la pàgina.
   */
  const attention = useApi<{ count: number }>('/api/v1/ai/attention', [reloadKey]);

  /**
   * Quins àmbits anoten la dedicació.
   *
   * Ho decideix el menú —el Registre i les Estadístiques només surten si n'hi ha algun— i
   * ho decideix la pantalla, que sense cap àmbit amb registre no té res a ensenyar.
   *
   * Es torna a demanar en entrar i sortir d'Ajustos: els ajustos d'àmbit només es canvien
   * allà, i sense això el Registre no apareixia ni desapareixia del menú fins a un
   * refresc complert de la pàgina.
   */
  const timeTracking = useBoardQuery<ScopeSettingsPage>(
    '/api/v1/scopes/settings',
    Number(route.path === '/settings'),
  );
  const ambRegistre = (timeTracking.data?.data ?? [])
    .filter((row) => row.time_tracking)
    .map((row) => row.scope_id);

  /** «Projecte» o «client», segons ho hagin dit els àmbits actius. */
  const noun = projectNoun(timeTracking.data?.data ?? [], activeScopeIds);

  /**
   * El gir del tauler.
   *
   * Mig gir cap a fora, es canvia el contingut amagat de perfil, i mig gir cap a dins.
   * El salt del mig va sense transició i amb dos `requestAnimationFrame`: amb un de sol,
   * el navegador encara no ha pintat l'estat sense transició i anima el salt sencer, que
   * es veu com un gir de 180 graus a l'inrevés.
   */
  const toggleAiBoard = useCallback(() => {
    if (reduceMotion()) {
      setAiBoard((active) => !active);
      return;
    }
    setFlip({ transform: 'rotateY(90deg)', transition: 'transform 240ms cubic-bezier(0.4,0,1,1)' });
    setTimeout(() => {
      setAiBoard((active) => !active);
      setFlip({ transform: 'rotateY(-90deg)', transition: 'none' });
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setFlip({
            transform: 'rotateY(0deg)',
            transition: 'transform 240ms cubic-bezier(0,0,0.2,1)',
          });
          // I en acabar, es treu del tot: mentre hi hagi una transformada 3D, la capa
          // queda promoguda i el text del tauler perd el suavitzat de subpíxel.
          setTimeout(() => setFlip(undefined), 260);
        });
      });
    }, 240);
  }, []);

  /**
   * Els paràmetres es llegeixen de la ubicació VIVA, no de la del render.
   *
   * Amb `route.query` tancat dins del callback, dues crides seguides dins del mateix
   * tic llegeixen totes dues l'estat anterior i la segona desfà la primera. És
   * exactament el que passava en canviar d'àmbit: el chip no feia res i no fallava res.
   */
  const setQuery = useCallback(
    (changes: Record<string, string | null>) => {
      const query = new URLSearchParams(window.location.search);
      for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === '') query.delete(key);
        else query.set(key, value);
      }
      const search = query.toString();
      navigate(`${window.location.pathname}${search === '' ? '' : `?${search}`}`, {
        replace: true,
      });
    },
    [navigate],
  );

  // La mateixa tria ha de sobreviure als canvis de vista amb botó, drecera o paleta.
  // Els cursors i la data, en canvi, només tenen sentit dins la seva pantalla.
  const filteredPath = (path: string): string => {
    const query = new URLSearchParams();
    if (fromQuery) query.set('scopes', activeScopeIds.join(','));
    if (projectIds.length) query.set('projects', projectIds.join(','));
    return query.size ? `${path}?${query.toString()}` : path;
  };
  const changeScopes = (ids: string[]): void => {
    dismiss('last-scope');
    setQuery({ scopes: ids.join(','), projects: null, task_cursor: null, session_cursor: null });
  };
  const showHelp = () =>
    notify(<ShortcutHelp single={mode === 'single'} />, { id: 'shortcuts', persistent: true });
  const showSearch = (): void => {
    if (route.path === '/search') {
      boardRef.current?.querySelector<HTMLInputElement>('input[type="search"]')?.select();
    } else navigate(filteredPath('/search'));
  };
  const wizard = needsScopeModeWizard(instance, settings);
  useEffect(() => {
    if (wizard) return;
    return installShortcuts({
      onQuickAdd: () => {
        const field = boardRef.current?.querySelector<HTMLInputElement>('input[role="combobox"]');
        field?.focus();
      },
      onTasks: () => navigate(filteredPath('/')),
      onCalendar: () => navigate(filteredPath('/calendar')),
      onScope: (index) => {
        if (!['/', '/board', '/calendar', '/informes'].includes(route.path)) return;
        const scope = scopes[index];
        if (scope === undefined) return;
        if (mode === 'single') {
          if (!activeScopeIds.includes(scope.id)) changeScopes([scope.id]);
          return;
        }
        const next = activeScopeIds.includes(scope.id)
          ? activeScopeIds.filter((id) => id !== scope.id)
          : [...activeScopeIds, scope.id];
        if (next.length === 0) {
          notify(t('nav.lastScope'), { id: 'last-scope' });
          return;
        }
        changeScopes(next);
      },
      onDashboard: () => navigate(filteredPath('/dashboard')),
      onSettings: () => navigate('/settings'),
      onSearch: showSearch,
      onHelp: showHelp,
      onPalette: () => setPaletteOpen((open) => !open),
      onEscape: () => {
        clearToasts();
        setPaletteOpen(false);
      },
    });
  }, [
    navigate,
    scopes,
    activeScopeIds,
    setQuery,
    notify,
    dismiss,
    clearToasts,
    mode,
    wizard,
    route,
  ]);

  /**
   * **La primera pregunta va abans que res, i abans que Ajustos.**
   *
   * Es pinta sencera i sense barra: la barra és justament el que s'està triant, i
   * ensenyar-ne una de provisional al darrere faria que la tria semblés un filtre més.
   * Surt només a qui no ho ha dit mai i quan hi ha res a triar (`app/scope-mode.ts`).
   */
  useEffect(() => {
    if (route.path !== '/registre' && route.path !== '/estadistiques') return;
    const query = new URLSearchParams(route.query);
    query.set('tab', route.path === '/registre' ? 'register' : 'time');
    for (const [oldKey, newKey] of [
      ['scope_ids', 'scopes'],
      ['project_id', 'projects'],
      ['user_id', 'person'],
      ['task_type_id', 'type'],
    ]) {
      if (query.has(oldKey!)) {
        query.set(newKey!, query.get(oldKey!)!);
        query.delete(oldKey!);
      }
    }
    navigate(`/informes?${query.toString()}`, { replace: true });
  }, [route.path, navigate]);

  if (wizard) return <WelcomeScreen />;

  // Ajustos no porta ni switch de vista ni chips d'àmbit (docs/02 §9), i per tant no
  // porta `TopBar`: es pinta sencera.
  const settingsScreen = route.path === '/settings';

  const palette = paletteOpen ? (
    <CommandPalette
      destinations={[
        { id: 'tasks', label: t('nav.tasks'), href: filteredPath('/') },
        { id: 'calendar', label: t('nav.calendar'), href: filteredPath('/calendar') },
        { id: 'reports', label: t('reports.title'), href: filteredPath('/informes') },
        { id: 'dashboard', label: t('nav.dashboard'), href: filteredPath('/dashboard') },
        { id: 'search', label: t('nav.search'), href: filteredPath('/search') },
        { id: 'settings', label: t('nav.settings'), href: '/settings' },
      ]}
      onNavigate={navigate}
      onOpenTask={(id) => {
        if (settingsScreen) navigate(filteredPath('/'));
        setOpenTask(id);
      }}
      onClose={() => setPaletteOpen(false)}
    />
  ) : null;
  if (settingsScreen)
    return (
      <>
        <SettingsScreen
          scopeSettings={timeTracking.data?.data ?? []}
          onScopeSettingsChanged={timeTracking.reload}
        />
        {palette}
      </>
    );

  const view =
    route.path === '/calendar' ? 'calendar' : route.path === '/informes' ? 'reports' : 'tasks';
  const list = match('/lists/:id', route.path);

  /**
   * **Alçada exacta quan el que es pinta és el tauler**, i no quan la ruta és `/`.
   *
   * Deia `route.path === '/'`, i el tauler també es pinta a qualsevol altra ruta que no
   * sigui Ajustos, el cercador o el tauler general —`/board`, o el que sigui que algú
   * escrigui—. Allà les columnes no es desplaçaven per dins: amb vint-i-cinc tasques, la
   * pàgina creixia fins a **2.168 píxels** i el camp d'afegida ràpida quedava mil dos-cents
   * per sota de la vista.
   *
   * No es notava perquè el commutador de dalt porta a `/`. **I les proves de navegador
   * anaven a `/board`**, o sigui que comprovaven una disposició que ningú fa servir.
   *
   * Es deriva del que es pinta i no de la ruta: així una ruta nova no torna a obrir el
   * forat.
   */
  const showsBoard =
    list === null &&
    view === 'tasks' &&
    route.path !== '/search' &&
    route.path !== '/dashboard' &&
    route.path !== '/registre' &&
    route.path !== '/estadistiques' &&
    route.path !== '/settings';
  const fullHeight = showsBoard;

  return (
    <div
      style={{
        background: 'var(--page-bg)',
        /**
         * Al tauler, l'arrel és una columna d'alçada exacta i el `main` s'hi estira.
         *
         * El disseny validat ho escriu com `calc(100vh - 70px)`, els 70 de la seva barra.
         * Aquí la barra no fa sempre 70: al mòbil es reorganitza en dues files i els
         * chips poden embolicar. Amb el flex no cal saber quant fa —el que sobra és el
         * que hi ha— i al telèfon el tauler no acaba mig pam per sota de la pantalla.
         */
        ...(fullHeight
          ? { height: '100dvh', display: 'flex', flexDirection: 'column' as const }
          : { minHeight: '100vh' }),
      }}
    >
      <TopBar
        view={showsBoard || view !== 'tasks' ? view : null}
        onSearch={showSearch}
        onHelp={showHelp}
        filteredPath={filteredPath}
        activeScopeIds={activeScopeIds}
        /**
         * Canviar d'àmbits **buida els projectes triats** (docs/02 §2): un projecte d'un
         * àmbit que s'acaba d'apagar filtraria el tauler sense que es vegi per què.
         */
        onActiveScopesChange={changeScopes}
        projectIds={projectIds}
        onProjectsChange={(ids) =>
          setQuery({
            projects: ids.length === 0 ? null : ids.join(','),
            task_cursor: null,
            session_cursor: null,
          })
        }
        pinned={pinned.data ?? []}
        // Els projectes viuen amb els àmbits: s'hi va directament, no a la porta.
        onNewProject={() => {
          const scope = activeScopeIds.length === 1 ? activeScopeIds[0] : undefined;
          navigate(`/settings?tab=scopes&new_project=${scope ?? 'choose'}`);
        }}
        onNewChecklist={() => setNewChecklist(true)}
        onOpenPinned={pinned.reloadInBackground}
        onScopeWarning={(message) => notify(message, { id: 'last-scope' })}
        aiEnabled={aiEnabled}
        aiBoardActive={aiBoard}
        attentionCount={attention.data?.count ?? 0}
        timeTracking={ambRegistre.length > 0}
        clientScopes={(timeTracking.data?.data ?? [])
          .filter((row) => row.project_noun === 'client')
          .map((row) => row.scope_id)}
        projectNoun={noun}
        onToggleAiBoard={toggleAiBoard}
      />

      <main
        ref={boardRef}
        style={{
          maxWidth: 'var(--content-max, 1360px)',
          /**
           * **`width: 100%` amb `margin: 0 auto`, i no només el marge.**
           *
           * `margin-inline: auto` dins d'un contenidor de flex en columna deixa l'element
           * dimensionat **pel contingut** i no per la finestra: `fit-content` agafa el
           * màxim entre l'espai disponible i la mida mínima del contingut, i amb el tauler
           * a dins aquesta mínima són les quatre columnes juntes. A 390px de pantalla el
           * `main` en feia 575 i **la pàgina sencera es desplaçava de costat**, amb la
           * barra de dalt marxant de la vista en passar de columna.
           *
           * El `minWidth: 0` de sota no ho tapa: aquell treu el mínim automàtic d'un ítem
           * de flex, no la manera com `fit-content` es resol. El que ho fixa és dir
           * l'amplada.
           */
          width: '100%',
          boxSizing: 'border-box',
          margin: '0 auto',
          padding: '20px var(--app-gutter) calc(28px + env(safe-area-inset-bottom, 0px))',
          /**
           * **El tauler omple la pantalla; la resta creix amb el contingut.**
           *
           * El disseny validat dona al tauler una alçada fixa —`calc(100vh - 70px)`, els
           * 70 de la barra— i fa que cada columna es desplaci per dins. Sense això, una
           * columna amb quaranta targetes estirava la pàgina i les altres tres quedaven
           * penjades a dalt amb un pam de buit a sota.
           *
           * Només al tauler: Ajustos, el cercador i el tauler general són documents i
           * s'han de poder llegir avall.
           */
          ...(fullHeight
            ? {
                flex: 1,
                minHeight: 0,
                /**
                 * **`minWidth: 0` no és decoració.** Un element de flex té `min-width:
                 * auto`, que val la mida mínima del contingut; amb el tauler a dins,
                 * aquesta mínima és l'amplada de les quatre columnes juntes, i al
                 * telèfon el `main` es feia 673px dins d'un cos de 412 i el tauler
                 * sortia per la dreta sense manera d'arribar-hi.
                 */
                minWidth: 0,
                boxSizing: 'border-box' as const,
                display: 'flex',
                flexDirection: 'column' as const,
              }
            : {}),
        }}
      >
        <Suspense fallback={<p role="status">{t('state.loading')}</p>}>
          {list !== null ? (
            <ListScreen
              key={list.id}
              reloadKey={reloadKey}
              onChanged={pinned.reload}
              checklistId={list.id!}
              onOpenTask={setOpenTask}
              onBack={() => navigate(filteredPath('/'))}
            />
          ) : route.path === '/search' ? (
            <SearchScreen reloadKey={reloadKey} onOpenTask={setOpenTask} />
          ) : route.path === '/informes' ||
            route.path === '/registre' ||
            route.path === '/estadistiques' ? (
            <ReportsScreen
              activeScopeIds={activeScopeIds}
              projectIds={projectIds}
              trackingScopeIds={ambRegistre}
              projectNoun={noun}
              onOpenTask={setOpenTask}
              reloadKey={reloadKey}
            />
          ) : route.path === '/dashboard' ? (
            <DashboardScreen
              scopeSettings={timeTracking.data?.data ?? []}
              reloadKey={reloadKey}
              onOpenTask={setOpenTask}
              onNewTask={() =>
                setNewTask({
                  status: 'inbox',
                  forAi: false,
                  scopeIds: scopes.map((scope) => scope.id),
                })
              }
              onPickScope={(scopeId) => {
                navigate(`/?scopes=${scopeId}`);
              }}
            />
          ) : view === 'calendar' ? (
            <CalendarScreen
              scopeSettings={timeTracking.data?.data ?? []}
              onListsChanged={pinned.reload}
              projectIds={projectIds}
              reloadKey={reloadKey}
              activeScopeIds={activeScopeIds}
              onOpenTask={setOpenTask}
              onNewTask={(dueDate) =>
                setNewTask({
                  status: 'inbox',
                  forAi: false,
                  dueDate,
                  scopeIds: activeScopeIds,
                  projectIds,
                })
              }
            />
          ) : (
            <BoardScreen
              scopeSettings={timeTracking.data?.data ?? []}
              onListsChanged={pinned.reload}
              reloadKey={reloadKey}
              activeScopeIds={activeScopeIds}
              projectIds={projectIds}
              onOpenTask={setOpenTask}
              onNewTask={(status, forAi, dueDate) =>
                setNewTask({ status, forAi, dueDate, scopeIds: activeScopeIds, projectIds })
              }
              aiBoard={aiBoard}
              flip={flip}
            />
          )}
        </Suspense>
      </main>

      <Suspense fallback={null}>
        {newChecklist && (
          <NewChecklistDialog
            activeScopeIds={activeScopeIds}
            projectIds={projectIds}
            settings={timeTracking.data?.data ?? []}
            onClose={() => setNewChecklist(false)}
            onCreated={(id) => {
              setNewChecklist(false);
              setReloadKey((value) => value + 1);
              navigate(filteredPath(`/lists/${id}`));
            }}
          />
        )}
        {newTask === null ? null : (
          <TaskModal
            scopeSettings={timeTracking.data?.data ?? []}
            create={newTask}
            onClose={() => setNewTask(null)}
            onChanged={() => setReloadKey((value) => value + 1)}
            onShare={setSharingTask}
            onOpenList={(checklistId) => {
              setNewTask(null);
              navigate(filteredPath(`/lists/${checklistId}`));
            }}
          />
        )}

        {displayedTask === null ? null : (
          <TaskModal
            scopeSettings={timeTracking.data?.data ?? []}
            key={displayedTask}
            taskId={displayedTask}
            onClose={() => {
              setOpenTask(null);
              if (linkedTask !== null) setQuery({ task: null });
            }}
            onChanged={() => setReloadKey((value) => value + 1)}
            onShare={setSharingTask}
            onOpenList={(checklistId) => {
              setOpenTask(null);
              navigate(filteredPath(`/lists/${checklistId}`));
            }}
          />
        )}
      </Suspense>

      {sharingTask === null ? null : (
        <ShareTaskDialog taskId={sharingTask} onClose={() => setSharingTask(null)} />
      )}

      {palette}
    </div>
  );
}
