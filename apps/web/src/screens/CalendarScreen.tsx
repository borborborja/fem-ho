/**
 * El calendari. docs/02 §5.
 *
 * Graella de dues columnes: calendari flexible i rail de 340px, **amb la posició del
 * rail configurable** a Ajustos (esquerra, dreta o a sota). Per sota de 860px el rail
 * passa a sota sempre, en scroll vertical (docs/02 §10).
 *
 * **El rail és el MATEIX component que la columna Inbox del kanban** (P4). No una còpia
 * amb els mateixos estils: la mateixa. Si divergissin es notaria, i el document ho diu
 * amb aquestes paraules.
 */

import { useCallback, useMemo, useState } from 'react';
import {
  eventDateOf,
  getLocale,
  localDateOf,
  localDayBounds,
  localTimeToInstant,
  longDay,
  monthName,
  resolveWeekStart,
  shortTime,
  t,
  weekdayNames,
} from '@fem-ho/contracts';
import { DayView, MonthView, WeekView, useIsMobile } from '@fem-ho/design-system/femho';
import { generatePosition, type QuickAddContext } from '@fem-ho/contracts';
import { api, failureText } from '../app/api.js';
import { v7 as uuidv7 } from 'uuid';
import { useSession, useSessionData } from '../app/session.js';
import { useAppearance } from '../app/theme.js';
import { projectFilter } from '../app/project-filter.js';
import { loadTaskPages } from '../app/task-pages.js';
import { useToasts } from '../app/toasts.js';
import { useApi } from '../app/useApi.js';
import { useRouter } from '../app/router.js';
import type { Calendar, EventOccurrence, Inbox, InboxMail } from '../app/types.js';
import { InboxRail } from '../board/InboxRail.js';
import { ColumnQuickAdd } from '../board/ColumnQuickAdd.js';
import type { QuickAddProps } from '../board/QuickAdd.js';
import { EventSheet } from './EventSheet.js';
import { GoogleCalendarChanges, GoogleCalendarEventEditor } from './GoogleCalendarEventEditor.js';
import { useBoardQuery, useBoardSync } from '../sync/board-sync.js';
import { SourceIcon } from '../board/SourceIcon.js';
import { ErrorBanner } from './BoardScreen.js';

type Mode = 'month' | 'week' | 'day';

/** `YYYY-MM-DD` d'una data local, sense passar per UTC. */
function iso(date: Date): string {
  return `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * El primer dia de la setmana d'una data.
 *
 * Amb quin dia comença ho decideix l'idioma i la preferència de la persona: ho resol
 * `resolveWeekStart` a `@fem-ho/contracts`, que és **un sol lloc per a les dues apps**
 * perquè si cadascú el calculés pel seu compte el calendari es desplaçaria un dia i no
 * donaria cap error.
 */
function weekStartOf(date: Date, start: 0 | 1): Date {
  return addDays(date, -((date.getDay() - start + 7) % 7));
}

export interface CalendarScreenProps {
  activeScopeIds: string[];
  projectIds: string[];
  reloadKey: number;
  onListsChanged: () => void;
  onOpenTask: (id: string) => void;
  /**
   * Obrir el modal per crear-ne una de nova, amb el dia si en toca.
   *
   * **Abans això era `onOpenTask('')`**: el modal s'obria demanant la tasca `''` al
   * servidor, rebia un 404 i es quedava carregant per sempre. Un identificador buit no és
   * "cap tasca", és una tasca que no existeix.
   */
  onNewTask: (dueDate: string | null) => void;
}

export function CalendarScreen({
  activeScopeIds,
  projectIds,
  reloadKey,
  onListsChanged,
  onOpenTask,
  onNewTask,
}: CalendarScreenProps) {
  const { scopes, projects, people, settings, profile } = useSessionData();
  const { notify } = useToasts();
  const reportFailure = (error: unknown) => notify(failureText(error), { tone: 'error' });
  const { visible: projectVisible, defaultFor } = useMemo(
    () => projectFilter(projects, projectIds),
    [projects, projectIds],
  );
  const appearance = useAppearance();
  const timezone = profile.timezone;
  const { updateSettings } = useSession();
  const sync = useBoardSync();
  const mobile = useIsMobile();

  /**
   * El dia triat viu **també a l'adreça**.
   *
   * Era només estat de la pantalla: recarregaves —o tornaves enrere, o t'enviaves l'enllaç—
   * i tornaves a avui. L'app ja posa els àmbits i els projectes a l'adreça; el dia que
   * estàs mirant és de la mateixa família, i és el que fa que un enllaç a «el dimarts que
   * ve» vulgui dir alguna cosa.
   *
   * S'escriu amb `replace`: navegar pel calendari és mirar, no anar a llocs, i omplir
   * l'historial de dies faria que la fletxa d'enrere del navegador deixés de servir per
   * sortir del calendari.
   */
  const { route, navigate } = useRouter();
  const view = route.query.get('view');
  const mode: Mode = view === 'week' || view === 'day' ? view : 'month';
  const fromUrl = route.query.get('date');
  const parsedDay =
    fromUrl !== null && /^\d{4}-\d{2}-\d{2}$/u.test(fromUrl)
      ? new Date(`${fromUrl}T12:00:00`)
      : null;
  const today = localDateOf(timezone, new Date());
  const selected =
    parsedDay !== null && !Number.isNaN(parsedDay.getTime()) && iso(parsedDay) === fromUrl
      ? fromUrl!
      : today;
  const cursor = useMemo(() => new Date(`${selected}T12:00:00`), [selected]);
  const setSelected = (day: string, nextMode = mode): void => {
    const query = new URLSearchParams(route.query);
    query.set('date', day);
    if (nextMode === 'month') query.delete('view');
    else query.set('view', nextMode);
    navigate(`/calendar?${query.toString()}`, { replace: true });
  };
  const shift = (direction: number) => {
    if (mode !== 'month') {
      setSelected(iso(addDays(cursor, direction * (mode === 'week' ? 7 : 1))));
      return;
    }
    // El 31 de gener ha de portar al darrer dia de febrer, mai al març.
    const last = new Date(cursor.getFullYear(), cursor.getMonth() + direction + 1, 0, 12);
    last.setDate(Math.min(last.getDate(), cursor.getDate()));
    setSelected(iso(last));
  };
  const startAdding = (day: string) => {
    setSelected(day);
    requestAnimationFrame(() => {
      document.querySelector<HTMLInputElement>('[data-testid="quick-add-inbox"] input')?.focus();
    });
  };
  const [opened, setOpened] = useState<string | null>(null);
  const [googleEditor, setGoogleEditor] = useState<'create' | EventOccurrence | null>(null);
  const [googleWriteError, setGoogleWriteError] = useState(false);

  /**
   * Amb quin dia comença la setmana.
   *
   * `auto` el treu de l'idioma —dilluns en català i castellà, diumenge en anglès— i la
   * tria de la persona mana per damunt: el primer dia de la setmana no és només una
   * convenció lingüística.
   */
  const locale = getLocale();
  const start = resolveWeekStart(settings.week_start, locale);

  // La finestra que es demana depèn de la vista: el mes sencer per a la graella, la
  // setmana per a la setmanal, el dia per a la diària. Demanar sempre el mes seria
  // portar trenta dies de dades per pintar-ne un.
  const [from, to] = useMemo<[string, string]>(() => {
    // La fi és el primer dia civil que queda fora de la finestra.
    const day = (date: string): string => iso(addDays(new Date(`${date}T12:00:00`), 1));
    if (mode === 'day') return [selected, day(selected)];
    if (mode === 'week') {
      const first = weekStartOf(new Date(`${selected}T12:00:00`), start);
      return [iso(first), iso(addDays(first, 7))];
    }
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    return [iso(addDays(first, -7)), iso(addDays(last, 8))];
  }, [mode, selected, cursor, start]);

  const scopeQuery = activeScopeIds.length > 0 ? `&scope_ids=${activeScopeIds.join(',')}` : '';
  const fromInstant = localDayBounds(timezone, from).startUTC;
  const toInstant = localDayBounds(timezone, to).startUTC;
  // La consulta ha d'incloure també les dates de tot el dia, desades a mitjanit UTC.
  const firstCivil = `${from}T00:00:00.000Z`;
  const lastCivil = `${to}T00:00:00.000Z`;
  const events = useBoardQuery<EventOccurrence[]>(
    `/api/v1/events?from=${fromInstant < firstCivil ? fromInstant : firstCivil}&to=${toInstant > lastCivil ? toInstant : lastCivil}${scopeQuery}`,
  );
  /**
   * **`include_hidden` és la lent del calendari.**
   *
   * El tauler demana la mateixa bústia sense el paràmetre i hi veu el que has decidit que és
   * feina. Aquí hi surt tot, cada cosa amb el seu `in_inbox`, perquè el calendari és
   * l'organitzador: és des d'aquí que decideixes què puja a la llista.
   */
  const inbox = useApi<Inbox>(
    `/api/v1/inbox?date=${selected}&include_overdue=${String(settings.inbox_show_overdue ?? true)}&include_hidden=true${scopeQuery}`,
    [reloadKey],
  );

  /**
   * Els correus de la finestra visible, **per pintar-los al dia que van arribar**.
   *
   * Va a part de `/inbox` perquè la pregunta és una altra: la bústia parla d'un dia i la
   * graella d'un mes sencer. Un correu no té hora d'inici ni durada —és un instant, com un
   * ítem d'RSS—, i per això surt com una cosa de tot el dia.
   */
  const mail = useApi<InboxMail[]>(
    `/api/v1/mail/messages?from=${fromInstant}&to=${toInstant}${scopeQuery}`,
  );

  /**
   * **Les tasques amb data.** El que faltava perquè això fos un calendari.
   *
   * La graella només sabia d'esdeveniments i de correu: una tasca amb venciment el dia 20
   * no sortia **enlloc** del calendari —ni al mes, ni a la setmana, ni al dia— i el dia 20
   * es veia buit. El rail tampoc, perquè el rail és la bústia i una tasca a «Per fer» no hi
   * és. O sigui que el calendari deia que no tenies res el dia que havies de fer la
   * declaració de la renda.
   *
   * `status` exclou `done`: el que ja has fet no és una cosa que t'espera aquell dia, i el
   * mes s'ompliria del que ja no cal mirar. El que has fet es mira a la columna Fet, que
   * per a això té el seu selector de dia.
   */
  const tasques = useApi(
    `/api/v1/tasks?due_from=${from}&due_to=${iso(addDays(new Date(`${to}T12:00:00`), -1))}&status=inbox,todo,doing&limit=200${scopeQuery}`,
    [reloadKey],
    loadTaskPages,
  );
  const ambData = (tasques.data ?? []).filter(
    (task) =>
      projectVisible(task) &&
      task.due_date != null &&
      task.due_date >= from &&
      task.due_date < to &&
      (activeScopeIds.length === 0 || activeScopeIds.includes(task.scope_id)),
  );

  /** De quina mena és la font d'un calendari. `null` si és d'aquesta casa. */
  const menaDe = (calendarId: string | undefined): 'caldav' | 'ical' | 'rss' | null =>
    calendarId === undefined
      ? null
      : (calendars.data?.find((calendar) => calendar.id === calendarId)?.source_kind ?? null);

  const colorOf = (scopeId: string): string => {
    const scope = scopes.find((candidate) => candidate.id === scopeId);
    return scope === undefined ? 'var(--ink-faint)' : `var(${scope.color})`;
  };
  const scopeNameOf = (scopeId: string) =>
    appearance === 'standard' ? undefined : scopes.find((scope) => scope.id === scopeId)?.name;

  /**
   * Les fonts de dades dels àmbits actius, i quines es veuen.
   *
   * **S'amaga, no s'esborra**: la font és de l'àmbit i la comparteix tothom qui hi és.
   * Que algú deixi de mirar el calendari de festius no vol dir que ningú més el vulgui.
   * I es guarda el que s'amaga, no el que es veu: així una font nova surt sola, que és
   * el que ha de passar quan algú de la casa n'afegeix una.
   */
  const calendars = useBoardQuery<Calendar[]>('/api/v1/calendars');
  const googleCalendars = (calendars.data ?? []).filter(
    (calendar) => calendar.source_provider === 'google',
  );
  const googleWritable = googleCalendars.filter(
    (calendar) =>
      calendar.writable === true &&
      (activeScopeIds.length === 0 || activeScopeIds.includes(calendar.scope_id)) &&
      scopes.some((scope) => scope.id === calendar.scope_id && scope.owner_id === profile.id),
  );
  const reloadEvents = events.reload;
  const reloadInbox = inbox.reload;
  const googleSynced = useCallback(() => {
    reloadEvents();
    reloadInbox();
  }, [reloadEvents, reloadInbox]);
  const hidden = settings.hidden_calendar_ids ?? [];
  const sources = (calendars.data ?? []).filter(
    (calendar) =>
      calendar.kind === 'events' &&
      (activeScopeIds.length === 0 || activeScopeIds.includes(calendar.scope_id)),
  );

  const occurrences = (events.data ?? [])
    .filter(
      (event) =>
        (event.calendar_id === undefined || !hidden.includes(event.calendar_id)) &&
        (activeScopeIds.length === 0 || activeScopeIds.includes(event.scope_id)),
    )
    .map((event) => ({ ...event, day: eventDateOf(timezone, event.starts_at, event.all_day) }))
    .filter(({ day }) => day >= from && day < to);

  const toggleSource = (id: string): void => {
    void updateSettings({
      hidden_calendar_ids: hidden.includes(id)
        ? hidden.filter((value) => value !== id)
        : [...hidden, id],
    });
  };

  /** El correu de la finestra, ja amb el dia calculat. */
  const mailByDay = useMemo(
    () =>
      (mail.data ?? [])
        .filter((item) => item.received_at !== null)
        .map((item) => ({ item, day: localDateOf(timezone, new Date(item.received_at!)) }))
        .filter(({ day }) => day >= from && day < to),
    [mail.data, timezone, from, to],
  );

  /**
   * El que hi ha cada dia de la finestra, per pintar-ho **escrit** a la vista de mes.
   *
   * Un punt de cinc píxels diu que el dia té alguna cosa i no diu quina, que és justament
   * la pregunta que un mes ha de respondre. Amb els títols, la vista serveix d'una ullada.
   */
  const agenda = useMemo(() => {
    /** `quan` és l'instant de debò, no el text: ordenar títols posa les 15:00 abans de les 9:00. */
    type Item = {
      id: string;
      title: string;
      color: string;
      muted?: boolean;
      scopeName: string | undefined;
      quan: number;
      time?: string | undefined;
      icon?: React.ReactNode;
    };
    const map: Record<string, Item[]> = {};
    const posa = (day: string, item: Item): void => {
      const list = map[day] ?? [];
      list.push(item);
      map[day] = list;
    };

    for (const occurrence of occurrences) {
      posa(occurrence.day, {
        quan: occurrence.all_day ? -Infinity : Date.parse(occurrence.starts_at),
        id: `${occurrence.event_id}@${occurrence.starts_at}`,
        title: occurrence.summary,
        time: occurrence.all_day
          ? undefined
          : shortTime(locale, new Date(occurrence.starts_at), timezone),
        icon: <SourceIcon kind={menaDe(occurrence.calendar_id)} />,
        color: colorOf(occurrence.scope_id),
        scopeName: scopeNameOf(occurrence.scope_id),
        muted: !occurrence.in_inbox,
      });
    }
    for (const { item, day } of mailByDay) {
      posa(day, {
        // Un correu no té hora d'inici: va al final del dia, després del que sí que en té.
        quan: Infinity,
        id: `mail:${item.id}`,
        icon: <SourceIcon kind="mail" />,
        title: `${item.from_name ?? item.from_address ?? ''} — ${item.subject ?? ''}`.trim(),
        color: colorOf(item.scope_id),
        scopeName: scopeNameOf(item.scope_id),
        muted: !item.in_inbox,
      });
    }

    for (const task of ambData) {
      const day = task.due_date;
      if (day === null || day === undefined) continue;
      // Sense hora va abans de les cites, perquè no quedi amagada sota el +N.
      const instant =
        task.due_time && /^\d{2}:\d{2}/u.test(task.due_time)
          ? new Date(localTimeToInstant(timezone, day, task.due_time.slice(0, 5)))
          : undefined;
      posa(day, {
        quan: instant?.getTime() ?? -Infinity,
        id: `task:${task.id}`,
        title: task.title,
        time: instant ? shortTime(locale, instant, timezone) : undefined,
        color: colorOf(task.scope_id),
        scopeName: scopeNameOf(task.scope_id),
      });
    }

    // Per hora dins del dia: és l'ordre en què passaran les coses.
    for (const day of Object.keys(map)) map[day]!.sort((a, b) => a.quan - b.quan);
    return map;
  }, [occurrences, mailByDay, ambData, scopes, locale, timezone, appearance, calendars.data]);

  // Les tres vistes comparteixen ordre i contingut. El dia té una columna per a l'hora.
  const dayItems = agenda[selected] ?? [];
  const itemsByDate = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(agenda).map(([day, items]) => [
          day,
          items.map((item) => ({
            ...item,
            title: item.time ? `${item.time} ${item.title}` : item.title,
          })),
        ]),
      ),
    [agenda],
  );

  const scopeNamesByDate = useMemo(() => {
    if (appearance === 'standard') return undefined;
    return Object.fromEntries(
      Object.entries(itemsByDate).map(([day, items]) => [
        day,
        [
          ...new Set(
            items.flatMap(({ scopeName }) => (scopeName === undefined ? [] : [scopeName])),
          ),
        ],
      ]),
    );
  }, [appearance, itemsByDate]);

  const dotsByDate = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(agenda).map(([day, items]) => [
          day,
          [...new Set(items.map((item) => item.color))].slice(0, 3),
        ]),
      ),
    [agenda],
  );

  /**
   * Els noms surten d'`Intl`, no del catàleg.
   *
   * Eren dues claus amb els dotze mesos separats per comes i indexats per posició: es
   * trencaven amb qualsevol llengua que porti una coma dins d'un nom de mes, i ningú en
   * validava la llargada. `Intl` porta CLDR, igual que `java.time` d'Android, o sigui
   * que les dues apps diuen el mateix sense escriure-ho dues vegades.
   */
  const weekdays = weekdayNames(locale, start);

  /** L'ocurrència oberta a la fitxa, per la clau que fa servir la graella. */
  const openItem =
    opened === null
      ? undefined
      : occurrences.find((o) => `${o.event_id}@${o.starts_at}` === opened);

  const openMail = mailByDay.find(({ item }) => `mail:${item.id}` === opened)?.item;
  const toggleMail = async (item: InboxMail) => {
    await api.post('/api/v1/inbox/mail', { message_id: item.id, visible: !item.in_inbox });
    inbox.reload();
    mail.reload();
  };

  const weekDays = useMemo(() => {
    const first = weekStartOf(new Date(`${selected}T12:00:00`), start);
    return Array.from({ length: 7 }, (_, index) => {
      const date = addDays(first, index);
      const key = iso(date);
      return {
        iso: key,
        weekday: weekdays[index] ?? '',
        number: date.getDate(),
        /*
          De `itemsByDate` i no d'`occurrences`: és la mateixa llista que pinta el mes, ja
          ordenada i amb el correu i les tasques a dins. Filtrar-ho aquí una segona vegada
          era com el mes acabava ensenyant coses que la setmana callava.
        */
        items: itemsByDate[key] ?? [],
        scopeNames: scopeNamesByDate?.[key],
      };
    });
  }, [selected, itemsByDate, scopeNamesByDate, weekdays, start]);

  const position = settings.inbox_position ?? 'right';

  /**
   * Crear a la bústia **d'un dia concret**.
   *
   * `dueDate` nul vol dir "sense dia", que és el bloc de sota del rail. Amb data, la tasca
   * neix ja situada: és el que fa que el `+` d'una cel·la del calendari valgui la pena en
   * comptes de crear-la i haver-la d'arrossegar.
   */
  const crear = useCallback(
    (dueDate: string | null, input: Parameters<QuickAddProps['onCreate']>[0]) =>
      // Es torna la promesa: si peta, el camp recupera el que havies escrit.
      api
        .post('/api/v1/tasks', {
          id: uuidv7(),
          scope_id: input.scopeId,
          project_id: input.projectId ?? defaultFor(input.scopeId),
          title: input.title,
          status: 'inbox',
          position: generatePosition(null, null),
          ...(dueDate === null ? {} : { due_date: dueDate }),
          assignee_ids: input.assigneeIds.length > 0 ? input.assigneeIds : undefined,
          ai_mode: input.aiMode,
        })
        .then(() => {
          inbox.reload();
          events.reload();
          tasques.reload();
        }),
    [inbox, events, tasques, defaultFor],
  );

  /**
   * El context de l'afegida ràpida, **el mateix que al tauler**.
   *
   * Els projectes hi han de ser: `#Àmbit/Projecte` és una de les dues formes que el parser
   * entén, i un context sense projectes faria que al calendari la mateixa sintaxi que
   * funciona al tauler no encaminés enlloc.
   */
  const contextRapid = useMemo<QuickAddContext>(
    () => ({
      scopes: scopes
        .filter((scope) => activeScopeIds.includes(scope.id))
        .map((scope) => ({
          id: scope.id,
          name: scope.name,
          projects: projects
            .filter((project) => project.scope_id === scope.id)
            .map((project) => ({ id: project.id, name: project.name })),
        })),
      people,
      activeScopeIds,
    }),
    [scopes, projects, people, activeScopeIds],
  );

  const rail = (
    <InboxRail
      timezone={timezone}
      tasks={[...(inbox.data?.dated ?? []), ...(inbox.data?.overdue ?? [])]
        .filter(projectVisible)
        .map((task) => ({
          id: task.id,
          title: task.title,
          status: task.status,
          scope_id: task.scope_id,
          sourceKind: task.source_kind,
          fromCalendar: task.from_calendar,
          mcpActivity: task.mcp_activity,
          time: task.due_time ?? undefined,
        }))}
      undated={(inbox.data?.undated ?? []).filter(projectVisible).map((task) => ({
        id: task.id,
        title: task.title,
        status: task.status,
        scope_id: task.scope_id,
        sourceKind: task.source_kind,
        fromCalendar: task.from_calendar,
        mcpActivity: task.mcp_activity,
      }))}
      scopes={scopes
        .filter((scope) => activeScopeIds.includes(scope.id))
        .map((scope) => ({
          id: scope.id,
          name: scope.name,
          color: `var(${scope.color})`,
          kind: scope.kind,
        }))}
      placement="rail"
      dayLabel={longDay(locale, new Date(`${selected}T12:00:00`))}
      dayFooter={
        <ColumnQuickAdd
          status="inbox"
          context={contextRapid}
          scopes={scopes.map((scope) => ({ id: scope.id, color: scope.color }))}
          onCreate={(task) => crear(selected, task)}
          // Amb el dia posat: el botó és al peu de "11 D'AGOST" i el que s'espera d'ell és
          // una tasca d'aquell dia, no una de solta.
          onFullEdit={() => onNewTask(selected)}
        />
      }
      undatedFooter={
        <ColumnQuickAdd
          status="inbox"
          context={contextRapid}
          scopes={scopes.map((scope) => ({ id: scope.id, color: scope.color }))}
          onCreate={(task) => crear(null, task)}
          onFullEdit={() => onNewTask(null)}
        />
      }
      onOpen={onOpenTask}
      events={inbox.data?.events}
      mail={inbox.data?.mail}
      onMailToggle={(item) => void toggleMail(item).catch(reportFailure)}
      onEventToggle={(event) => {
        // El mateix gest que amb un correu: portar-lo a la llista o treure'l. Explícit i no
        // `null`, perquè amb una font que per defecte no entra `null` no faria res.
        void api
          .post('/api/v1/inbox/events', {
            calendar_id: event.calendar_id,
            uid: event.uid,
            recurrence_id: event.recurrence_id,
            visible: !event.in_inbox,
          })
          .then(() => {
            inbox.reload();
            events.reload();
          })
          .catch(reportFailure);
      }}
      onChanged={() => {
        onListsChanged();
        inbox.reload();
        tasques.reload();
      }}
      onMove={(taskId, status) => {
        void api
          .post(`/api/v1/tasks/${taskId}/move`, { status })
          .then(() => {
            inbox.reload();
            tasques.reload();
          })
          .catch(reportFailure);
      }}
    />
  );

  const fetching = [events, tasques, inbox, mail, calendars];
  const revalidating = fetching.some((request) => request.revalidating);
  const calendar = (
    <div style={{ display: 'grid', gap: 14, minWidth: 0, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <div className="calendar-toolbar">
        <div
          role="tablist"
          aria-label={t('nav.calendar')}
          data-testid="calendar-modes"
          style={{
            display: 'inline-flex',
            padding: 3,
            borderRadius: 100,
            background: 'var(--ghost-bg)',
            width: 'fit-content',
          }}
        >
          {(
            [
              { key: 'month', label: t('calendar.month') },
              { key: 'week', label: t('calendar.week') },
              { key: 'day', label: t('calendar.day') },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={mode === tab.key}
              data-testid={`calendar-mode-${tab.key}`}
              onClick={() => setSelected(selected, tab.key)}
              style={{
                padding: '7px 18px',
                minHeight: mobile ? 44 : undefined,
                borderRadius: 100,
                border: 'none',
                cursor: 'pointer',
                font: 'inherit',
                fontSize: 12.5,
                fontWeight: mode === tab.key ? 700 : 500,
                background: mode === tab.key ? 'var(--card-bg)' : 'transparent',
                color: mode === tab.key ? 'var(--ink)' : 'var(--ink-soft)',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {mode === 'week' && (
          <strong aria-live="polite" className="calendar-week-range">
            {new Intl.DateTimeFormat(locale, {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            }).formatRange(new Date(`${from}T12:00:00`), addDays(new Date(`${to}T12:00:00`), -1))}
          </strong>
        )}
        <div className="calendar-navigation">
          {mode !== 'month' && (
            <button
              type="button"
              aria-label={t('calendar.previous')}
              data-testid="calendar-previous"
              onClick={() => shift(-1)}
            >
              ‹
            </button>
          )}
          <button type="button" data-testid="calendar-today" onClick={() => setSelected(today)}>
            {t('inbox.day.today')}
          </button>
          {mode !== 'month' && (
            <button
              type="button"
              aria-label={t('calendar.next')}
              data-testid="calendar-next"
              onClick={() => shift(1)}
            >
              ›
            </button>
          )}
        </div>
      </div>
      {googleWritable.length > 0 ? (
        <button
          type="button"
          className="plou-btn plou-btn-primary"
          data-testid="google-event-create"
          style={{ justifySelf: 'start' }}
          onClick={() => setGoogleEditor('create')}
        >
          {t('calendar.google.create')}
        </button>
      ) : null}
      <GoogleCalendarChanges revision={sync.revision} onSynced={googleSynced} />
      {googleWriteError ? <p role="alert">{t('settings.googleCalendar.error')}</p> : null}

      {/*
        Les fonts de l'àmbit actiu, per encendre i apagar.
        Amb una sola no hi ha res a triar, i una fila de commutadors d'un element és
        soroll: només surt quan n'hi ha més d'una.
      */}
      {sources.length < 2 ? null : (
        <div
          data-testid="calendar-sources"
          style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}
        >
          <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--ink-soft)' }}>
            {t('calendar.sources')}
          </span>
          {sources.map((source) => {
            const on = !hidden.includes(source.id);
            const scope = scopes.find((candidate) => candidate.id === source.scope_id);
            const duplicate = sources.some(
              (other) => other.id !== source.id && other.name === source.name,
            );
            const label =
              source.source_provider === 'google' && duplicate && scope
                ? `${source.name} · ${scope.name}`
                : source.name;
            return (
              <button
                key={source.id}
                type="button"
                data-testid={`calendar-source-${source.id}`}
                aria-pressed={on}
                aria-label={t(on ? 'calendar.sources.hide' : 'calendar.sources.show', {
                  name: label,
                })}
                onClick={() => toggleSource(source.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 11px',
                  borderRadius: 100,
                  border: 'none',
                  cursor: 'pointer',
                  font: 'inherit',
                  fontSize: 11.5,
                  fontWeight: on ? 700 : 500,
                  background: on ? 'var(--ghost-bg)' : 'transparent',
                  // El color no és mai l'únic senyal (docs/02 §12): el punt s'apaga i
                  // el text també.
                  color: on ? 'var(--ink)' : 'var(--ink-faint)',
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: on ? colorOf(source.scope_id) : 'var(--ink-faint)',
                    opacity: on ? 1 : 0.4,
                  }}
                />
                {label}
              </button>
            );
          })}
        </div>
      )}

      {fetching.some((request) => request.error) ? (
        <ErrorBanner
          onRetry={() => {
            for (const request of fetching) if (request.error) request.reload();
          }}
        />
      ) : null}

      <div
        aria-busy={revalidating}
        style={{ opacity: revalidating ? 'var(--dimmed-opacity, 0.6)' : 1 }}
      >
        {mode === 'month' ? (
          <MonthView
            year={cursor.getFullYear()}
            month={cursor.getMonth()}
            /*
              **Només el mes.** `CalendarGrid` pinta `{monthLabel} {year}` amb l'any que ja
              rep a part: posar-l'hi també aquí donava «agost 2026 2026». Es va veure mirant
              la pantalla, que és l'única manera de veure una cosa així —compila, passa les
              proves, i el text el llegeix una persona.
            */
            monthLabel={monthName(locale, cursor.getMonth())}
            weekStart={start}
            weekdayLabels={{
              days: weekdays,
              prevLabel: t('calendar.prevMonth'),
              nextLabel: t('calendar.nextMonth'),
            }}
            selectedDate={selected}
            today={today}
            dotsByDate={dotsByDate}
            scopeNamesByDate={scopeNamesByDate}
            /*
              **Al mòbil, punts.** Una columna del mes hi fa quaranta píxels d'ample: un
              títol no hi cap i el que en surt és una lletra i mitja amb punts suspensius.
              Allà la vista de mes és per triar dia, i el detall el dona el rail de sota.
            */
            itemsByDate={mobile ? undefined : itemsByDate}
            onPrev={() => shift(-1)}
            onNext={() => shift(1)}
            onSelect={setSelected}
            /*
              El `+` d'una cel·la **selecciona el dia i hi crea**: sense seleccionar-lo, la
              tasca apareixeria a un rail que ensenya un altre dia i semblaria que no s'ha
              creat res.
            */
            onAddOnDay={startAdding}
            addLabel={t('calendar.addOnDay')}
          />
        ) : mode === 'week' ? (
          <WeekView
            /*
              Al telèfon, punts: el mateix criteri que la vista de mes. Set columnes de
              quaranta-vuit píxels no hi caben els títols, i una lletra amb punts
              suspensius ocupa el lloc de la informació sense ser-ho.
            */
            compact={mobile}
            days={weekDays}
            selectedDate={selected}
            today={today}
            onSelect={setSelected}
            emptyLabel={t('calendar.empty.week')}
            onAddOnDay={startAdding}
            addLabel={t('calendar.addOnDay')}
          />
        ) : (
          <DayView
            /**
             * "6 d'agost", "6 de agosto", "August 6".
             *
             * Era una plantilla del catàleg, `"{day} de {month}"`, que no podia
             * expressar ni l'elisió catalana —"1 d'agost" i no "1 de agost"— ni l'ordre
             * anglès. `Intl` la resol i, de propina, hi posa l'apòstrof tipogràfic bo.
             */
            label={new Intl.DateTimeFormat(locale, {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            }).format(cursor)}
            items={dayItems}
            emptyLabel={t('calendar.empty.day')}
            onSelectItem={(id) => {
              if (id.startsWith('task:')) onOpenTask(id.slice(5));
              else setOpened(id);
            }}
            /*
              A la diària el dia ja és el seleccionat: el botó no ha de canviar de dia,
              només portar el focus al camp del rail, que és on s'escriu.
            */
            onAdd={() => startAdding(selected)}
            addLabel={t('calendar.addOnDay')}
          />
        )}
      </div>

      {openMail && (
        <EventSheet
          item={openMail}
          timezone={timezone}
          onClose={() => setOpened(null)}
          onToggleInbox={async () => {
            await toggleMail(openMail);
            setOpened(null);
          }}
        />
      )}
      {openItem === undefined || googleEditor !== null ? null : (
        <EventSheet
          item={openItem}
          timezone={timezone}
          onClose={() => setOpened(null)}
          onEdit={openItem.google_can_edit ? () => setGoogleEditor(openItem) : undefined}
          onDelete={
            openItem.google_can_edit
              ? () => {
                  if (
                    !window.confirm(
                      t(
                        openItem.google_has_guests
                          ? 'calendar.google.guestNotice'
                          : 'calendar.google.deleteConfirm',
                      ),
                    )
                  )
                    return;
                  setGoogleWriteError(false);
                  void sync
                    .submit({
                      entity_type: 'google_calendar_event',
                      entity_id: openItem.event_id,
                      op: 'delete',
                      base_version: openItem.version,
                      task_title: openItem.summary,
                      payload: {
                        calendar_id: openItem.calendar_id,
                        notify_guests: openItem.google_has_guests === true,
                      },
                    })
                    .then(() => setOpened(null))
                    .catch(() => setGoogleWriteError(true));
                }
              : undefined
          }
          onToggleInbox={() => {
            return api
              .post('/api/v1/inbox/events', {
                calendar_id: openItem.calendar_id,
                uid: openItem.uid,
                recurrence_id: openItem.recurrence_id,
                /*
                  Si hi és, se'n treu; si no hi és, s'hi torna a posar. **Tornar-hi envia
                  `true` i no `null`**: `null` diria "val el defecte", i si el defecte
                  d'aquella font és "no", tornar-hi no faria res i el botó semblaria
                  espatllat.
                */
                visible: openItem.in_inbox ? false : true,
              })
              .then(() => {
                setOpened(null);
                events.reload();
                inbox.reload();
              });
          }}
        />
      )}
      {googleEditor === null ? null : (
        <GoogleCalendarEventEditor
          timezone={timezone}
          date={selected}
          calendars={googleWritable}
          event={googleEditor === 'create' ? undefined : googleEditor}
          onClose={() => setGoogleEditor(null)}
          onQueued={() => {
            setGoogleEditor(null);
            setOpened(null);
          }}
        />
      )}
    </div>
  );

  return (
    <div data-testid="calendar-screen" className="calendar-layout" data-rail={position}>
      {calendar}
      {rail}
    </div>
  );
}
