import { useEffect, useId, useRef, useState } from 'react';
import { t } from '@fem-ho/contracts';
import { useTaskSearch } from '../app/useTaskSearch.js';
import { ErrorBanner } from './BoardScreen.js';

export interface Destination {
  id: string;
  label: string;
  href: string;
}

export interface CommandPaletteProps {
  destinations: Destination[];
  onNavigate: (href: string) => void;
  onOpenTask: (id: string) => void;
  onClose: () => void;
}

const fold = (value: string): string =>
  value.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

export function CommandPalette({
  destinations,
  onNavigate,
  onOpenTask,
  onClose,
}: CommandPaletteProps) {
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const listId = useId();
  const { tasks, loading, failed, loadMore } = useTaskSearch(text, 8);
  const places = destinations.filter((place) => fold(place.label).includes(fold(text)));
  const total = places.length + tasks.length;
  const selected = Math.min(active, total - 1);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    document.getElementById(`${listId}-${selected}`)?.scrollIntoView({ block: 'nearest' });
  }, [selected, listId]);

  const run = (index: number): void => {
    const place = places[index];
    const task = tasks[index - places.length];
    if (place !== undefined) onNavigate(place.href);
    else if (task !== undefined) onOpenTask(task.id);
    else return;
    onClose();
  };

  return (
    <dialog
      ref={dialog}
      className="femho-palette"
      aria-label={t('shortcuts.palette')}
      data-testid="command-palette"
      onCancel={onClose}
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
          event.preventDefault();
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div style={{ background: 'var(--panel-bg)' }}>
        <input
          role="combobox"
          aria-label={t('palette.placeholder')}
          aria-controls={listId}
          aria-expanded={true}
          aria-activedescendant={selected >= 0 ? `${listId}-${selected}` : undefined}
          autoComplete="off"
          value={text}
          data-testid="palette-input"
          placeholder={t('palette.placeholder')}
          onChange={(event) => {
            setText(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              const delta = event.key === 'ArrowDown' ? 1 : -1;
              if (total > 0) setActive((selected + delta + total) % total);
            } else if (event.key === 'Enter') {
              event.preventDefault();
              run(selected);
            }
          }}
        />

        <div id={listId} role="listbox" aria-busy={loading}>
          {[
            { title: t('palette.go'), rows: places },
            {
              title: t('palette.tasks'),
              rows: tasks.map((task) => ({ id: task.id, label: task.title })),
            },
          ].map((group, groupIndex) =>
            group.rows.length === 0 ? null : (
              <div role="group" aria-label={group.title} key={group.title}>
                <p>{group.title}</p>
                {group.rows.map((row, rowIndex) => {
                  const index = groupIndex === 0 ? rowIndex : places.length + rowIndex;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      role="option"
                      tabIndex={-1}
                      id={`${listId}-${index}`}
                      aria-selected={index === selected}
                      data-testid={`palette-item-${row.id}`}
                      onPointerMove={() => setActive(index)}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => run(index)}
                    >
                      {row.label}
                    </button>
                  );
                })}
              </div>
            ),
          )}
        </div>
        {failed ? (
          <ErrorBanner onRetry={loadMore} message={t('search.error')} />
        ) : total === 0 ? (
          <p role="status">{loading ? t('state.loading') : t('palette.empty')}</p>
        ) : null}
      </div>
    </dialog>
  );
}
