import { useState } from 'react';
import { EmptyState } from '@fem-ho/design-system/femho';
import { getLocale, t } from '@fem-ho/contracts';
import { api } from '../app/api.js';
import { useSessionData } from '../app/session.js';
import type { ShareSummary } from '../app/types.js';
import { useApi } from '../app/useApi.js';
import { ConfirmationDialog } from '../board/DeleteTaskDialog.js';
import { ErrorBanner } from './BoardScreen.js';

export function ShareList() {
  const shares = useApi<{ data: ShareSummary[] }>('/api/v1/shares');
  const { profile } = useSessionData();
  const format = new Intl.DateTimeFormat(getLocale(), {
    timeZone: profile.timezone,
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const when = (value: string) =>
    Number.isFinite(Date.parse(value)) ? format.format(new Date(value)) : value;
  const [confirming, setConfirming] = useState<ShareSummary | null>(null);
  const target = (item: ShareSummary) => item.target_title ?? t('share.targetUnavailable');
  const rows = shares.data?.data ?? [];

  return (
    <>
      {shares.error && <ErrorBanner onRetry={shares.reload} message={t('share.loadingFailed')} />}
      {shares.loading && <span role="status">{t('state.loading')}</span>}
      {!shares.loading && !shares.error && !rows.length && (
        <EmptyState>{t('settings.empty.shares')}</EmptyState>
      )}
      {rows.map((share) => {
        const revoked = !!share.revoked_at;
        const expired = share.expires_at && Date.parse(share.expires_at) <= Date.now();
        const exhausted = share.max_views != null && share.view_count >= share.max_views;
        const details = [
          t(`share.permission.${share.permission}`),
          share.has_password && t('share.protected'),
          share.require_name && t('share.named'),
        ]
          .filter(Boolean)
          .join(' · ');
        const visits = [share.view_count, share.max_views]
          .filter((value) => value != null)
          .join(' / ');
        return (
          <article key={share.id} className="share-entry" data-testid={`share-${share.id}`}>
            <strong>
              {t(share.task_id ? 'share.task' : 'share.checklist')} · {target(share)}
            </strong>
            <span>{details}</span>
            <span>
              {t('share.created')} {when(share.created_at)}
            </span>
            {share.expires_at && (
              <span>
                {t('share.expiresAt')} {when(share.expires_at)}
              </span>
            )}
            <div className="share-entry-actions">
              <span>
                {t('share.accesses')} · {visits}
              </span>
              {revoked ? (
                <strong>{t('share.revoked')}</strong>
              ) : expired ? (
                <strong>{t('share.ended')}</strong>
              ) : exhausted ? (
                <strong>{t('share.limitReached')}</strong>
              ) : null}
              {!revoked && (
                <button
                  type="button"
                  className="plou-btn plou-btn-ghost"
                  data-testid={`share-revoke-${share.id}`}
                  onClick={() => setConfirming(share)}
                >
                  {t('share.revoke')}
                </button>
              )}
            </div>
            {share.view_count > 0 && <ShareAccesses id={share.id} when={when} />}
          </article>
        );
      })}
      {confirming && (
        <ConfirmationDialog
          title={t('share.revoke')}
          prompt={`${target(confirming)} · ${when(confirming.created_at)}. ${t('share.revokeConfirm')}`}
          confirmLabel={t('share.revoke')}
          testId="share-revoke-dialog"
          confirmTestId="share-revoke-confirm"
          cancelTestId="share-revoke-cancel"
          onClose={() => setConfirming(null)}
          onConfirm={async () => {
            await api.delete(`/api/v1/shares/${confirming.id}`);
            shares.reload();
          }}
        />
      )}
    </>
  );
}

function ShareAccesses({ id, when }: { id: string; when: (instant: string) => string }) {
  // Els pseudònims només es demanen quan s'obre l'historial. Una llista de
  // cinquanta enllaços no ha de fer cinquanta-una peticions en entrar a Ajustos.
  const [open, setOpen] = useState(false);
  const accesses = useApi<{ data: { id: string; label: string; last_seen: string }[] }>(
    open ? `/api/v1/shares/${id}/accesses` : null,
  );
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{t('share.lastAccess')}</summary>
      {accesses.loading && <span role="status">{t('state.loading')}</span>}
      {accesses.error && <ErrorBanner onRetry={accesses.reload} />}
      {accesses.data?.data.map((access) => (
        <div key={access.id}>
          {access.label} · {when(access.last_seen)}
        </div>
      ))}
    </details>
  );
}
