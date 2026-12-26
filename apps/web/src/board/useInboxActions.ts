import { useRef } from 'react';
import { eventDateOf, generatePosition, t, type TaskStatus } from '@fem-ho/contracts';
import { v7 as uuidv7 } from 'uuid';
import { api, ApiError, failureText } from '../app/api.js';
import { useSession, useSessionData } from '../app/session.js';
import { useToasts } from '../app/toasts.js';
import type { EventOccurrence, InboxEvent, InboxMail } from '../app/types.js';
import { eventKey } from './InboxEventCard.js';

/** La mateixa agrupació a la columna i al calendari, també en tornar d'una vista a l'altra. */
export function useColumnGroups() {
  const { settings } = useSessionData();
  const { updateSettings } = useSession();
  const { notify } = useToasts();
  const current = settings.collapsed_groups ?? [];
  const toggleGroup = (status: TaskStatus, scopeId: string): void => {
    const key = `${status}:${scopeId}`;
    const next = current.includes(key)
      ? current.filter((value) => value !== key)
      : [...current, key];
    void updateSettings({ collapsed_groups: next }).catch((error: unknown) =>
      notify(failureText(error), { tone: 'error' }),
    );
  };
  return { collapsed: Object.fromEntries(current.map((key) => [key, true])), toggleGroup };
}

/**
 * L'ull i la conversió han de seguir les mateixes regles al tauler, al rail i a la fitxa.
 * La fitxa espera la resposta per poder mostrar l'error sense perdre el context.
 */
export function useInboxActions(
  timezone: string,
  defaultFor: (scopeId: string) => string | undefined,
  refresh: () => void,
) {
  const { notify } = useToasts();
  const pending = useRef(new Set<string>());

  // «Tornar a la bústia» és true i no null. Restaurar el defecte d'una font que
  // no hi entra mai faria que l'ull semblés espatllat.
  const mark = async (path: string, identity: object, visible: boolean) => {
    const result = await api.post<{ in_inbox: boolean }>(path, { ...identity, visible });
    refresh();
    // Una tasca viva té prioritat sobre la marca explícita. Ho decideix el servidor.
    if (visible && !result.in_inbox)
      throw new ApiError(409, undefined, t('inbox.alreadyConverted'));
  };

  const toggleEvent = (event: EventOccurrence | InboxEvent) =>
    mark(
      '/api/v1/inbox/events',
      {
        calendar_id: event.calendar_id,
        uid: event.uid,
        recurrence_id: event.recurrence_id,
      },
      !event.in_inbox,
    );

  const toggleMail = (mail: InboxMail) =>
    mark('/api/v1/inbox/mail', { message_id: mail.id }, !mail.in_inbox);

  const perform = (key: string, action: () => Promise<void>): void => {
    if (pending.current.has(key)) return;
    pending.current.add(key);
    void action()
      .catch((cause: unknown) => notify(failureText(cause), { tone: 'error' }))
      .finally(() => pending.current.delete(key));
  };

  return {
    toggleEvent,
    toggleMail,
    rail: {
      onEventToggle: (event: InboxEvent) => perform(eventKey(event), () => toggleEvent(event)),
      onMailToggle: (mail: InboxMail) => perform(mail.id, () => toggleMail(mail)),
      onEventToTask: (event: InboxEvent) =>
        perform(eventKey(event), async () => {
          // No cal amagar la cita. En estar vinculada, deixa de sortir com a feina pendent.
          await api.post('/api/v1/tasks', {
            id: uuidv7(),
            scope_id: event.scope_id,
            project_id: defaultFor(event.scope_id),
            title: event.summary,
            status: 'inbox',
            position: generatePosition(null, null),
            due_date: eventDateOf(timezone, event.starts_at, event.all_day),
            source_event: {
              calendar_id: event.calendar_id,
              uid: event.uid,
              recurrence_id: event.recurrence_id,
            },
          });
          refresh();
        }),
      onMailToTask: (mail: InboxMail) =>
        perform(mail.id, async () => {
          // L'àmbit i el títol els determina la regla del servidor, mai el remitent.
          await api.post(`/api/v1/mail/messages/${mail.id}/convert`);
          refresh();
        }),
    },
  };
}
