import { useEffect, useRef, useState } from 'react';
import { t } from '@fem-ho/contracts';
import { EmptyState, TaskCard } from '@fem-ho/design-system/femho';
import { useSessionData } from '../app/session.js';
import { useTaskSearch } from '../app/useTaskSearch.js';
import { ErrorBanner } from './BoardScreen.js';

export interface SearchScreenProps {
  onOpenTask: (id: string) => void;
  reloadKey: number;
}

export function SearchScreen({ onOpenTask, reloadKey }: SearchScreenProps) {
  const { scopes } = useSessionData();
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const { tasks, loading, failed, hasMore, loadMore } = useTaskSearch(text, 30, reloadKey);

  useEffect(() => {
    input.current?.focus();
  }, []);

  return (
    <div
      data-testid="search-screen"
      style={{
        maxWidth: 720,
        margin: '0 auto',
        display: 'grid',
        gap: 14,
        gridTemplateColumns: 'minmax(0, 1fr)',
      }}
    >
      <h1 style={{ margin: 0, color: 'var(--ink)', fontSize: 20 }}>{t('search.title')}</h1>
      <input
        ref={input}
        type="search"
        className="plou-input"
        aria-label={t('search.title')}
        data-testid="search-input"
        value={text}
        placeholder={t('search.placeholder')}
        onChange={(event) => setText(event.target.value)}
      />
      <div
        aria-busy={loading}
        style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 9 }}
      >
        {tasks.map((task) => (
          <TaskCard
            key={task.id}
            title={task.title}
            project={scopes.find((scope) => scope.id === task.scope_id)?.name}
            time={task.due_time ?? undefined}
            aiMode={task.ai_mode}
            done={task.status === 'done'}
            onOpen={() => onOpenTask(task.id)}
          />
        ))}
      </div>
      <div role="status">
        {text.trim().length < 2 ? (
          <EmptyState>{t('search.hint')}</EmptyState>
        ) : loading ? (
          <EmptyState>{t('state.loading')}</EmptyState>
        ) : !failed && tasks.length === 0 ? (
          <EmptyState>{t('state.empty.search')}</EmptyState>
        ) : null}
      </div>
      {failed ? <ErrorBanner onRetry={loadMore} message={t('search.error')} /> : null}
      {hasMore && !failed ? (
        <button type="button" className="plou-btn" disabled={loading} onClick={loadMore}>
          {t('search.more')}
        </button>
      ) : null}
    </div>
  );
}
