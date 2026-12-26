import { useEffect, useRef, useState } from 'react';
import { t } from '@fem-ho/contracts';
import { v7 as uuidv7 } from 'uuid';
import { api, failureText } from '../app/api.js';
import { nounKey, type ProjectNoun } from '../app/project-noun.js';
import { useSession } from '../app/session.js';
import type { Project, Scope } from '../app/types.js';
import { useApi, useMutation } from '../app/useApi.js';
import { ConfirmDeleteDialog } from '../board/DeleteTaskDialog.js';
import { ErrorBanner } from './BoardScreen.js';

export function ScopeProjects({
  scope,
  noun,
  focus,
}: {
  scope: Scope;
  noun: ProjectNoun;
  focus: boolean;
}) {
  const projects = useApi<Project[]>(`/api/v1/projects?scope_id=${scope.id}`);
  const { refreshEntities } = useSession();
  const [name, setName] = useState('');
  const [removing, setRemoving] = useState<Project | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!focus) return;
    input.current?.focus({ preventScroll: true });
    input.current?.scrollIntoView({ block: 'center' });
  }, [focus]);

  const refresh = () => {
    projects.reload();
    // Els filtres del tauler i els suggeriments de # llegeixen la còpia de la sessió.
    void refreshEntities();
  };

  const create = useMutation(async () => {
    const draft = name;
    if (!draft.trim()) return;
    await api.post('/api/v1/projects', { id: uuidv7(), scope_id: scope.id, name: draft.trim() });
    setName((current) => (current === draft ? '' : current));
    refresh();
    input.current?.focus();
  });
  const rows = (projects.data ?? []).filter((project) => project.scope_id === scope.id);
  const placeholder = t(nounKey(noun, 'settings.projectName'));

  return (
    <div className="scope-projects">
      <h3>
        <span aria-hidden="true" style={{ background: `var(${scope.color})` }} />
        {scope.name}
      </h3>
      {projects.error ? (
        <ErrorBanner onRetry={projects.reload} />
      ) : projects.loading ? (
        <p role="status">{t('state.loading')}</p>
      ) : rows.length === 0 ? (
        <p>{t(nounKey(noun, 'settings.noProjects'))}</p>
      ) : null}
      {rows.map((project) => (
        <div key={project.id} data-testid={`project-row-${project.id}`}>
          <span>{project.name}</span>
          <button
            type="button"
            className="plou-btn plou-btn-ghost"
            aria-label={`${t(nounKey(noun, 'settings.projectDelete'))} · ${project.name}`}
            style={{ color: 'var(--danger-text)' }}
            onClick={() => setRemoving(project)}
          >
            ×
          </button>
        </div>
      ))}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!create.busy && name.trim()) void create.run();
        }}
      >
        <input
          ref={input}
          className="plou-input"
          data-testid={`new-project-${scope.id}`}
          aria-label={`${placeholder} · ${scope.name}`}
          placeholder={placeholder}
          value={name}
          onChange={(event) => {
            if (create.error) create.reset();
            setName(event.target.value);
          }}
        />
        <button
          type="submit"
          className="plou-btn"
          data-testid={`new-project-create-${scope.id}`}
          disabled={create.busy || !name.trim()}
        >
          {t('nav.create')}
        </button>
      </form>
      {create.error && (
        <p role="alert" className="task-error" data-testid={`project-create-error-${scope.id}`}>
          {failureText(create.error)}
        </p>
      )}
      {removing && (
        <ConfirmDeleteDialog
          prompt={t(nounKey(noun, 'settings.projectDeleteConfirm'), { name: removing.name })}
          onClose={() => setRemoving(null)}
          onDelete={async () => {
            await api.delete(`/api/v1/projects/${removing.id}`);
            setRemoving(null);
            refresh();
          }}
        />
      )}
    </div>
  );
}
