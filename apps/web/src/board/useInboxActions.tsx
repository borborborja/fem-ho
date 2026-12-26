import { useEffect, useRef, useState } from 'react';
import { eventDateOf, generatePosition, t, type TaskStatus } from '@fem-ho/contracts';
import { v7 as uuidv7 } from 'uuid';
import { api, ApiError, failureText } from '../app/api.js';
import { useSession, useSessionData } from '../app/session.js';
import { useMutation } from '../app/useApi.js';
import { useToasts } from '../app/toasts.js';
import type { EventOccurrence, InboxEvent, InboxMail } from '../app/types.js';
import type { EntryContext } from './useQuickAddContext.js';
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
  context: EntryContext,
  refresh: () => void,
) {
  const { notify } = useToasts();
  const pending = useRef(new Set<string>());
  const [converting, setConverting] = useState<InboxEvent | null>(null);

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

  const convert = async (event: InboxEvent, typeId?: string) => {
    // No cal amagar la cita. En estar vinculada, deixa de sortir com a feina pendent.
    await api.post('/api/v1/tasks', {
      id: uuidv7(),
      scope_id: event.scope_id,
      project_id: defaultFor(event.scope_id),
      task_type_id: typeId,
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
    setConverting(null);
  };

  return {
    typePicker: converting && (
      <InboxTypePicker
        event={converting}
        types={(context.taskTypes ?? []).filter((type) => type.scopeId === converting.scope_id)}
        onClose={() => setConverting(null)}
        onPick={(typeId) => convert(converting, typeId)}
      />
    ),
    toggleEvent,
    toggleMail,
    rail: {
      onEventToggle: (event: InboxEvent) => perform(eventKey(event), () => toggleEvent(event)),
      onMailToggle: (mail: InboxMail) => perform(mail.id, () => toggleMail(mail)),
      onEventToTask: (event: InboxEvent) => {
        if (context.scopes.find((scope) => scope.id === event.scope_id)?.taskTypeRequired) {
          setConverting(event);
        } else {
          perform(eventKey(event), async () => {
            try {
              await convert(event);
            } catch (error) {
              if (!context.recoverType?.(error)) throw error;
              setConverting(event);
            }
          });
        }
      },
      onMailToTask: (mail: InboxMail) =>
        perform(mail.id, async () => {
          // L'àmbit i el títol els determina la regla del servidor, mai el remitent.
          await api.post(`/api/v1/mail/messages/${mail.id}/convert`);
          refresh();
        }),
    },
  };
}

function InboxTypePicker({
  event,
  types,
  onClose,
  onPick,
}: {
  event: InboxEvent;
  types: { id: string; name: string }[];
  onClose: () => void;
  onPick: (id: string) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const save = useMutation(onPick);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="calendar-detail"
      aria-label={t('task.pickType')}
      data-testid="inbox-type-picker"
      onCancel={(event) => {
        event.preventDefault();
        if (!save.busy) onClose();
      }}
    >
      <div>
        <h2>{event.summary}</h2>
        <span>{t(types.length ? 'error.task-type-required' : 'task.typeUnavailable')}</span>
        {types.map((type) => (
          <button
            type="button"
            className="plou-btn"
            key={type.id}
            disabled={save.busy}
            onClick={() => void save.run(type.id)}
          >
            {type.name}
          </button>
        ))}
        {save.error && (
          <div role="alert" className="task-error">
            {failureText(save.error)}
          </div>
        )}
        <button
          type="button"
          disabled={save.busy}
          className="plou-btn plou-btn-ghost"
          onClick={onClose}
        >
          {t('nav.cancel')}
        </button>
      </div>
    </dialog>
  );
}
