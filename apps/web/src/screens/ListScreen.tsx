/**
 * La vista de llista senzilla. docs/02 §6.
 *
 * Columna única de 720px màxim, centrada. El títol de la llista, la tasca d'origen com a
 * molla de pa clicable, i els ítems: **casella rodona i text, res més** (P1).
 *
 * El commutador de completats té dues posicions i totes dues es veuen: en línia
 * (ratllats al seu lloc) o en una secció "Completats" al final, plegada amb el recompte.
 * **No s'amaga res: es plega**, que és el mateix criteri que la columna Fet.
 */

import { useRef, useState } from 'react';
import { t } from '@fem-ho/contracts';
import { v7 as uuidv7 } from 'uuid';
import { EditableCheckRow } from '../board/SubtaskRow.js';
import { EmptyState } from '@fem-ho/design-system/femho';
import { api, failureText } from '../app/api.js';
import { useApi, useMutation } from '../app/useApi.js';
import type { Checklist } from '../app/types.js';
import { ErrorBanner } from './BoardScreen.js';
import { ShareTaskDialog } from './ShareTaskDialog.js';

export interface ListScreenProps {
  checklistId: string;
  reloadKey: number;
  onChanged: () => void;
  onOpenTask: (id: string) => void;
  /** Sortir de la llista i tornar al tauler, que és d'on s'hi arriba. */
  onBack: () => void;
}

type View = Checklist & { task_title: string };

export function ListScreen({
  checklistId,
  reloadKey,
  onChanged,
  onOpenTask,
  onBack,
}: ListScreenProps) {
  const path = `/api/v1/checklists/${checklistId}`;
  const list = useApi<View>(path, [reloadKey]);
  const input = useRef<HTMLInputElement>(null);
  const [sharing, setSharing] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const refresh = () => {
    list.reload();
    onChanged();
  };
  const [text, setText] = useState('');
  const [completedOpen, setCompletedOpen] = useState(false);
  const [askUnpin, setAskUnpin] = useState(false);

  const data = list.data;
  const items = data?.items ?? [];
  const pending = items.filter((item) => !item.done);
  const done = items.filter((item) => item.done);
  const inline = data?.show_completed_inline !== false;

  const update = async (itemId: string, change: { done?: boolean; title?: string }) => {
    const result = await api.patch<{ cascade: { checklist_completed: boolean } }>(
      `/api/v1/checklist-items/${itemId}`,
      { done: change.done, text: change.title },
    );
    // En completar-se una llista pinejada es proposa despinejar-la, no es fa (P1).
    if (change.done !== undefined)
      setAskUnpin(result.cascade.checklist_completed && data?.pinned === true);
    refresh();
  };
  const remove = async (id: string) => {
    await api.delete(`/api/v1/checklist-items/${id}`);
    setAskUnpin(false);
    refresh();
  };
  const pin = useMutation(async (next: boolean) => {
    const call = next ? api.post : api.delete;
    await call(`${path}/pin`);
    setAskUnpin(false);
    refresh();
  });
  const modify = useMutation(async (fields: { name?: string; show_completed_inline?: boolean }) => {
    await api.patch(path, fields);
    if (fields.name !== undefined) setRenaming(null);
    refresh();
  });
  const add = useMutation(async () => {
    const written = text;
    await api.post(`${path}/items`, { id: uuidv7(), text: written.trim() });
    // La resposta anterior pot arribar quan la persona ja ha començat el següent ítem.
    setText((current) => (current === written ? '' : current));
    setAskUnpin(false);
    refresh();
  });
  const submit = () => {
    if (!text.trim() || add.busy) return;
    void add.run();
    input.current?.focus();
  };
  const row = (item: { id: string; text: string; done: boolean }, strike: boolean) => (
    <EditableCheckRow
      key={item.id}
      kind="item"
      value={{ id: item.id, title: item.text, done: item.done }}
      strike={strike}
      onUpdate={(base, change) => update(base.id, change)}
      onDelete={() => remove(item.id)}
    />
  );

  return (
    <div
      data-testid="list-screen"
      style={{
        maxWidth: 720,
        gridTemplateColumns: 'minmax(0,1fr)',
        overflowWrap: 'anywhere',
        margin: '0 auto',
        display: 'grid',
        gap: 14,
        opacity: list.revalidating ? 'var(--dimmed-opacity, 0.6)' : 1,
      }}
    >
      {list.error !== undefined ? <ErrorBanner onRetry={list.reload} /> : null}
      {(pin.error || modify.error) && (
        <div role="alert" className="task-error">
          {failureText(pin.error ?? modify.error)}
        </div>
      )}
      {list.loading && <div role="status">{t('state.loading')}</div>}

      <div>
        {/*
          **El camí de tornada al tauler.**

          Hi havia el rastre a la tasca que conté la llista, que obre el modal: serveix per
          anar al pare, no per sortir. El prototip hi posa un "‹ Tornar" i té raó — a una
          llista pinejada s'hi arriba des de la barra, i sense això l'única sortida és el
          botó enrere del navegador, que a mòbil no és a la pantalla.
        */}
        <button
          type="button"
          data-testid="list-back"
          onClick={onBack}
          style={{
            border: 'none',
            background: 'transparent',
            padding: '0 0 6px',
            cursor: 'pointer',
            font: 'inherit',
            fontSize: 13,
            color: 'var(--ink-soft)',
          }}
        >
          {t('nav.backToBoard')}
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {renaming === null ? (
            <h1 style={{ margin: 0, fontSize: 21, fontWeight: 800, color: 'var(--ink)' }}>
              {data?.name ?? ''}
            </h1>
          ) : (
            <form
              className="checklist-actions"
              onSubmit={(event) => {
                event.preventDefault();
                if (renaming.trim() && !modify.busy) void modify.run({ name: renaming.trim() });
              }}
            >
              <input
                autoFocus
                className="plou-input"
                aria-label={t('checklist.name')}
                value={renaming}
                onChange={(event) => setRenaming(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setRenaming(null);
                }}
              />
              <button
                type="button"
                className="plou-btn plou-btn-ghost"
                onClick={() => setRenaming(null)}
              >
                {t('nav.cancel')}
              </button>
              <button
                type="submit"
                className="plou-btn plou-btn-primary"
                disabled={modify.busy || !renaming.trim()}
              >
                {t('nav.save')}
              </button>
            </form>
          )}
          {/* El mateix progrés que el menú de la xinxeta, perquè les dues coses coincideixin. */}
          {data === undefined ? null : (
            <span
              data-testid="list-progress"
              aria-live="polite"
              style={{ fontSize: 12, color: 'var(--ink-soft)' }}
            >
              {t('nav.pinnedProgress', {
                done: (data.items ?? []).filter((item) => item.done).length,
                total: (data.items ?? []).length,
              })}
            </span>
          )}
          {data && renaming === null && (
            <div className="checklist-actions" style={{ marginInlineStart: 'auto' }}>
              <button
                type="button"
                data-testid="list-rename"
                className="plou-btn plou-btn-ghost"
                onClick={() => setRenaming(data.name)}
              >
                {t('nav.rename')}
              </button>
              <button
                type="button"
                data-testid="list-share"
                className="plou-btn plou-btn-ghost"
                onClick={() => setSharing(true)}
              >
                {t('share.title')}
              </button>
              <button
                type="button"
                data-testid="list-pin"
                className="plou-btn plou-btn-ghost"
                aria-pressed={data.pinned}
                disabled={pin.busy}
                onClick={() => void pin.run(!data.pinned)}
              >
                {t(data.pinned ? 'checklist.unpinAction' : 'checklist.pin')}
              </button>
            </div>
          )}
        </div>
        {data === undefined ? null : (
          <div className="checklist-parent-link">
            {t('checklist.parent')} ·{' '}
            <button
              type="button"
              data-testid="list-breadcrumb"
              onClick={() => onOpenTask(data.task_id)}
            >
              {data.task_title}
            </button>
          </div>
        )}
      </div>

      {/*
        **El commutador diu què commuta.** Deia «En línia» i «En una secció» i prou: dues
        opcions que no anomenen el seu subjecte. Qui arriba aquí no pot saber que parlen
        dels ítems fets, i una tria que no s'entén no es fa —o es fa a l'atzar i es
        desfà—. `docs/02` §6 ja ho escrivia amb el subjecte: «completats en línia» o «en
        una secció "Completats"».
      */}
      <div
        role="tablist"
        aria-label={t('checklist.completedWhere')}
        data-testid="list-completed-toggle"
        style={{
          display: 'inline-flex',
          padding: 3,
          borderRadius: 100,
          background: 'var(--ghost-bg)',
          width: 'fit-content',
          maxWidth: '100%',
          boxSizing: 'border-box',
        }}
      >
        {(
          [
            { key: true, label: t('checklist.completedInline') },
            { key: false, label: t('checklist.completedSection') },
          ] as const
        ).map((option) => (
          <button
            key={String(option.key)}
            type="button"
            role="tab"
            aria-selected={inline === option.key}
            disabled={!data || modify.busy}
            onClick={() => {
              if (inline !== option.key) void modify.run({ show_completed_inline: option.key });
            }}
            style={{
              padding: '6px 14px',
              borderRadius: 100,
              border: 'none',
              cursor: 'pointer',
              font: 'inherit',
              fontSize: 12,
              fontWeight: inline === option.key ? 700 : 500,
              background: inline === option.key ? 'var(--card-bg)' : 'transparent',
              color: inline === option.key ? 'var(--ink)' : 'var(--ink-soft)',
            }}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div
        style={{
          background: 'var(--card-bg)',
          border: '1px solid var(--card-border)',
          borderRadius: 'var(--radius-card)',
          boxShadow: 'var(--card-shadow)',
          padding: 16,
        }}
      >
        {items.length === 0 ? <EmptyState>{t('checklist.empty')}</EmptyState> : null}

        {inline ? items.map((item) => row(item, true)) : pending.map((item) => row(item, false))}

        {!inline && done.length > 0 ? (
          <div style={{ paddingTop: 10 }}>
            <button
              type="button"
              data-testid="list-completed-section"
              aria-expanded={completedOpen}
              onClick={() => setCompletedOpen(!completedOpen)}
              style={{
                border: 'none',
                background: 'transparent',
                padding: '6px 0',
                cursor: 'pointer',
                font: 'inherit',
                fontSize: 11.5,
                fontWeight: 700,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                color: 'var(--ink-faint)',
              }}
            >
              {completedOpen ? '▾' : '▸'} {t('checklist.completed')} · {done.length}
            </button>
            {completedOpen ? done.map((item) => row(item, false)) : null}
          </div>
        ) : null}

        {data && (
          <form
            className="checklist-add"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <input
              ref={input}
              className="plou-input"
              data-testid="list-add"
              aria-label={t('checklist.addItem')}
              value={text}
              placeholder={t('checklist.addItem')}
              onChange={(event) => setText(event.target.value)}
            />
            <button
              type="submit"
              className="plou-btn plou-btn-primary"
              data-testid="list-add-submit"
              disabled={!text.trim() || add.busy}
            >
              {t('nav.add')}
            </button>
          </form>
        )}
        {add.error && (
          <div role="alert" className="task-error">
            {failureText(add.error)}
          </div>
        )}
      </div>

      {askUnpin && data?.pinned && !pending.length && done.length > 0 ? (
        <div
          role="status"
          data-testid="list-unpin-prompt"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            padding: '10px 14px',
            borderRadius: 12,
            background: 'var(--ghost-bg)',
            fontSize: 12.5,
            color: 'var(--ink-soft)',
          }}
        >
          <span>{t('checklist.done')}</span>
          <span style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              data-testid="list-unpin"
              disabled={pin.busy}
              onClick={() => void pin.run(false)}
              style={{
                border: 'none',
                background: 'transparent',
                font: 'inherit',
                fontWeight: 700,
                cursor: 'pointer',
                color: 'var(--ink)',
              }}
            >
              {t('checklist.unpin')}
            </button>
            <button
              type="button"
              onClick={() => setAskUnpin(false)}
              style={{
                border: 'none',
                background: 'transparent',
                font: 'inherit',
                cursor: 'pointer',
                color: 'var(--ink-faint)',
              }}
            >
              {t('checklist.keep')}
            </button>
          </span>
        </div>
      ) : null}
      {sharing && data && <ShareTaskDialog checklist={data} onClose={() => setSharing(false)} />}
    </div>
  );
}
