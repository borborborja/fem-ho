/**
 * La pàgina d'un enllaç compartit. docs/10 §6, docs/02 §1.
 *
 * És una de les tres pantalles de primer nivell i **no comparteix res amb l'app**: no
 * munta la sessió, no llegeix el token d'usuari i no té barra superior. Qui hi arriba no
 * té compte, i qualsevol cosa que suposi que en té acabaria en una pantalla en blanc.
 *
 * `Referrer-Policy: no-referrer` el posa el servidor a tot `/s/*`: sense això, el token
 * viatjaria a qualsevol lloc que l'usuari obrís des d'aquí.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { t } from '@fem-ho/contracts';
import { ChecklistRow, EmptyState } from '@fem-ho/design-system/femho';
import { ApiError, request } from '../app/api.js';

interface Item {
  id: string;
  text: string;
  done: boolean;
}

interface Comment {
  id: string;
  body: string;
  guest_name: string | null;
}

interface ShareView {
  visit: string;
  permission: 'view' | 'check' | 'comment';
  task?: { id: string; title: string; description: string | null };
  checklists: { id: string; name: string; items: Item[] }[];
  comments: Comment[];
}

export function PublicShareScreen({ token }: { token: string }) {
  const path = `/s/${token}`;
  const [view, setView] = useState<ShareView | null>(null);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [needs, setNeeds] = useState<'name' | 'password' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);

  const open = useCallback(
    async (name: string, password: string) => {
      setError(null);
      setBusy(true);
      try {
        const result = await request<ShareView>(path, {
          method: 'POST',
          body: { name: name.trim() || undefined, password: password || undefined },
        });
        setView(result);
        setPassword('');
        setNeeds(null);
      } catch (cause) {
        const reason = (cause as { problem?: { reason?: string } }).problem?.reason;
        if (reason === 'needs_password') {
          setNeeds('password');
          if (password) setError(t('share.denied'));
        } else if (reason === 'needs_name') {
          setNeeds('name');
        } else {
          setError(t(reason === 'locked' ? 'share.wait' : 'error.unreachable'));
        }
      } finally {
        setBusy(false);
      }
    },
    [path],
  );

  // Cada POST compta una visita. StrictMode torna a executar els efectes i
  // un enllaç d'un sol ús no pot rebre dues obertures per un sol gest.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    void open('', '');
  }, [open]);

  if (!view) {
    return (
      <main className="public-share">
        <form
          className="public-share-card"
          data-testid="share-gate"
          aria-busy={busy}
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy) void open(name, password);
          }}
        >
          <h1>Fem-ho</h1>
          {needs === 'name' && (
            <label>
              {t('share.enterName')}
              <input
                autoFocus
                required
                autoComplete="name"
                className="plou-input"
                data-testid="share-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
          )}
          {needs === 'password' && (
            <label>
              {t('share.enterPassword')}
              <input
                autoFocus
                required
                autoComplete="current-password"
                className="plou-input"
                type="password"
                data-testid="share-password-input"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
          )}
          {error && (
            <p className="task-error" role="alert">
              {error}
            </p>
          )}
          {needs || error ? (
            <button
              type="submit"
              className="plou-btn plou-btn-primary"
              data-testid="share-enter"
              disabled={
                busy || (needs === 'name' && !name.trim()) || (needs === 'password' && !password)
              }
            >
              {t(busy ? 'state.loading' : needs ? 'share.enter' : 'nav.retry')}
            </button>
          ) : (
            <p role="status">{t('state.loading')}</p>
          )}
        </form>
      </main>
    );
  }

  const canCheck = view.permission !== 'view' && !expired;
  const canComment = view.task && view.permission === 'comment';
  // Reobrir després de cada acció gastava dues visites més i perdia la
  // identitat del convidat. La resposta de l'escriptura ja té el valor desat.
  const save = async (item?: Item) => {
    if (busy || !canCheck || (!item && !comment.trim())) return;
    setBusy(true);
    setError(null);
    try {
      if (item) {
        const { item: saved } = await request<{ item: Item }>(`${path}/items/${item.id}`, {
          method: 'POST',
          body: { visit: view.visit, done: !item.done },
        });
        setView({
          ...view,
          checklists: view.checklists.map((list) => ({
            ...list,
            items: list.items.map((row) => (row.id === saved.id ? saved : row)),
          })),
        });
      } else {
        const saved = await request<Comment>(`${path}/comments`, {
          method: 'POST',
          body: { visit: view.visit, body: comment.trim() },
        });
        setView({ ...view, comments: [...view.comments, saved] });
        setComment((current) => (current === comment ? '' : current));
      }
    } catch (cause) {
      const closed = cause instanceof ApiError && (cause.status === 401 || cause.status === 403);
      setExpired(closed);
      setError(t(closed ? 'share.expired' : 'share.saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="public-share">
      <article className="public-share-card" data-testid="share-content" aria-busy={busy}>
        <header>
          <div className="public-share-meta">
            Fem-ho · {t(`share.permission.${view.permission}`)}
          </div>
          <h1>{view.task?.title ?? view.checklists[0]?.name ?? t('share.targetUnavailable')}</h1>
        </header>
        {view.task?.description && <p>{view.task.description}</p>}
        {view.checklists.map((list) => (
          <section key={list.id}>
            {view.task && <h2>{list.name}</h2>}
            {list.items.length === 0 ? (
              <EmptyState>{t('checklist.empty')}</EmptyState>
            ) : (
              list.items.map((item) => (
                <ChecklistRow
                  key={item.id}
                  text={item.text}
                  style={{ position: 'relative', minHeight: 44 }}
                  done={item.done}
                  toggleLabel={t('checklist.toggleItem', { text: item.text })}
                  onToggle={canCheck && !busy ? () => void save(item) : undefined}
                />
              ))
            )}
          </section>
        ))}
        {canComment && (
          <section>
            <h2>{t('task.comments')}</h2>
            <div aria-live="polite">
              {view.comments.map((entry) => (
                <div key={entry.id} className="public-share-comment">
                  {entry.guest_name && <strong>{entry.guest_name}</strong>}
                  <p>{entry.body}</p>
                </div>
              ))}
            </div>
            <form
              className="public-share-compose"
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
              <input
                className="plou-input"
                data-testid="share-comment"
                value={comment}
                aria-label={t('task.newComment')}
                placeholder={t('task.newComment')}
                readOnly={expired}
                onChange={(event) => setComment(event.target.value)}
              />
              <button
                type="submit"
                className="plou-btn plou-btn-primary"
                disabled={busy || expired || !comment.trim()}
              >
                {t('task.send')}
              </button>
            </form>
          </section>
        )}
        {error && (
          <p className="task-error" role="alert">
            {error}
          </p>
        )}
      </article>
    </main>
  );
}
