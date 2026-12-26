import { useEffect, useRef } from 'react';
import { getLocale, localDateOf, longDay, shortTime, t } from '@fem-ho/contracts';
import { Attachments } from '../app/Attachments.js';
import { failureText } from '../app/api.js';
import { useMutation } from '../app/useApi.js';
import type { EventOccurrence, InboxMail } from '../app/types.js';

interface EventSheetProps {
  item: EventOccurrence | InboxMail;
  timezone: string;
  onClose: () => void;
  onToggleInbox: () => Promise<void>;
  onEdit?: (() => void) | undefined;
  onDelete?: (() => void) | undefined;
}

function eventTime(event: EventOccurrence, timezone: string): string {
  const locale = getLocale();
  const start = new Date(event.starts_at);
  const end = new Date(event.ends_at);
  if (event.all_day) {
    // El final d'una cita de tot el dia és exclusiu i la data és civil.
    const last = new Date(end.getTime() - 1);
    const first = longDay(locale, start, 'UTC');
    return last <= start || localDateOf('UTC', start) === localDateOf('UTC', last)
      ? first
      : `${first} – ${longDay(locale, last, 'UTC')}`;
  }
  const first = `${longDay(locale, start, timezone)} · ${shortTime(locale, start, timezone)}`;
  if (end <= start) return first;
  const last = shortTime(locale, end, timezone);
  return localDateOf(timezone, start) === localDateOf(timezone, end)
    ? `${first} – ${last}`
    : `${first} – ${longDay(locale, end, timezone)} · ${last}`;
}

export function EventSheet({
  item,
  timezone,
  onClose,
  onToggleInbox,
  onEdit,
  onDelete,
}: EventSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const toggle = useMutation(onToggleInbox);
  const title = 'event_id' in item ? item.summary : item.subject || t('inbox.mail.noSubject');

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      data-testid="event-sheet"
      className="calendar-detail"
      aria-label={title}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div>
        <h2>{title}</h2>
        {'event_id' in item ? (
          <>
            <span>{eventTime(item, timezone)}</span>
            {item.location && <span>{item.location}</span>}
            {item.description && <div style={{ whiteSpace: 'pre-wrap' }}>{item.description}</div>}
            <Attachments
              parent="events"
              parentId={item.event_id}
              readOnly
              label={(text) => <strong>{text}</strong>}
            />
          </>
        ) : (
          <>
            <span>
              {[item.from_name, item.from_address].filter(Boolean).join(' · ') ||
                t('inbox.mail.unknownSender')}
            </span>
            {item.received_at && (
              <span>
                {longDay(getLocale(), new Date(item.received_at), timezone)} ·{' '}
                {shortTime(getLocale(), new Date(item.received_at), timezone)}
              </span>
            )}
            <span>{[item.account_name, item.folder].filter(Boolean).join(' · ')}</span>
          </>
        )}

        <div data-testid="event-sheet-state" className="calendar-inbox-state">
          {item.in_inbox ? t('calendar.event.inInbox') : t('calendar.event.notInInbox')}
        </div>

        {toggle.error && <div role="alert">{failureText(toggle.error)}</div>}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {onEdit && (
            <button type="button" className="plou-btn" onClick={onEdit}>
              {t('calendar.google.edit')}
            </button>
          )}
          {onDelete && (
            <button type="button" className="plou-btn plou-btn-ghost" onClick={onDelete}>
              {t('nav.delete')}
            </button>
          )}
          <button
            type="button"
            className="plou-btn plou-btn-ghost"
            data-testid="event-sheet-close"
            onClick={onClose}
          >
            {t('nav.close')}
          </button>
          <button
            type="button"
            className="plou-btn plou-btn-primary"
            data-testid="event-sheet-toggle"
            disabled={toggle.busy}
            onClick={() => void toggle.run()}
          >
            {item.in_inbox ? t('calendar.event.fromInbox') : t('calendar.event.toInbox')}
          </button>
        </div>
      </div>
    </dialog>
  );
}
