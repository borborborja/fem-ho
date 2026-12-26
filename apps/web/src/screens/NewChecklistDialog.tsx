import { useTaskTypeRules } from '../board/useTaskTypeRules.js';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { t, projectFilter } from '@fem-ho/contracts';
import { v7 as uuidv7 } from 'uuid';
import { api, failureText } from '../app/api.js';
import { nounKey, projectNoun } from '../app/project-noun.js';
import { useSessionData } from '../app/session.js';
import { loadTaskPages } from '../app/task-pages.js';
import type { Checklist, ScopeSettingsPage, Task, TaskType } from '../app/types.js';
import { useApi, useMutation } from '../app/useApi.js';

interface Props {
  parent?: Task;
  activeScopeIds?: string[];
  projectIds?: string[];
  settings?: ScopeSettingsPage['data'];
  onClose: () => void;
  onCreated: (id: string) => void;
}

/** Des del + es pot triar la tasca. Des de la fitxa ja se sap quina és (P1). */
export function NewChecklistDialog({
  parent,
  activeScopeIds = [],
  projectIds = [],
  settings = [],
  onClose,
  onCreated,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { scopes, projects } = useSessionData();
  const [name, setName] = useState('');
  const [existing, setExisting] = useState(parent !== undefined);
  const [scopeId, setScopeId] = useState(
    parent?.scope_id ?? (activeScopeIds.length === 1 ? activeScopeIds[0]! : ''),
  );
  const [taskId, setTaskId] = useState(parent?.id ?? '');
  const [project, setProject] = useState<string>();
  const [taskType, setTaskType] = useState('');
  const [query, setQuery] = useState('');
  const [newId] = useState(() => uuidv7());
  const [created, setCreated] = useState(false);
  const filter = projectFilter(projects, projectIds);
  const scopeProjects = projects.filter((item) => item.scope_id === scopeId);
  const projectId = project ?? filter.defaultFor(scopeId) ?? '';
  const tasks = useApi(
    existing && !parent && scopeId
      ? `/api/v1/tasks?status=inbox,todo,doing&scope_id=${scopeId}&limit=200`
      : null,
    [],
    loadTaskPages,
  );
  const choices = (tasks.data ?? []).filter(
    (task) => task.scope_id === scopeId && filter.visible(task),
  );
  const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();
  const search = fold(query.trim());
  const matches = choices.filter((task) => fold(task.title).includes(search));
  const types = useApi<{ data: TaskType[] }>(existing ? null : '/api/v1/task-types');
  const scopeTypes = types.data?.data.filter((item) => item.scope_id === scopeId) ?? [];
  const { required: requiredScopes, recover } = useTaskTypeRules(settings, types.reload);
  const required = requiredScopes.has(scopeId);
  const lookup = existing ? tasks : types;
  const noun = projectNoun(settings, [scopeId]);
  const canCreate =
    !!name.trim() &&
    !!scopeId &&
    (existing ? !!parent || matches.some((task) => task.id === taskId) : !required || !!taskType);

  useLayoutEffect(() => {
    const sheet = dialog.current!;
    sheet.showModal();
    return () => sheet.close();
  }, []);

  const save = useMutation(async () => {
    if (existing) {
      // Si només s'ha perdut la resposta, podem recuperar la mateixa llista per id.
      const list = await api
        .post<Checklist>(`/api/v1/tasks/${taskId}/checklists`, { id: newId, name: name.trim() })
        .catch(async (error: unknown) => {
          const saved = await api.get<Checklist>(`/api/v1/checklists/${newId}`).catch(() => null);
          if (saved?.task_id !== taskId || saved.name !== name.trim()) throw error;
          return saved;
        });
      onCreated(list.id);
      return;
    }
    // El servidor desa la tasca i la llista en una sola transacció. Reutilitzar l'id
    // permet repetir la petició si s'ha tallat la xarxa sense crear dues tasques.
    if (!created) {
      await api.post('/api/v1/tasks', {
        id: newId,
        scope_id: scopeId,
        project_id: projectId || undefined,
        task_type_id: taskType || undefined,
        title: name.trim(),
        status: 'inbox',
        checklists: [{ name: name.trim() }],
      });
      setCreated(true);
    }
    const lists = await api.get<Checklist[]>(`/api/v1/tasks/${newId}/checklists`);
    if (!lists[0]) throw new Error(t('checklist.openCreated'));
    onCreated(lists[0].id);
  });

  useEffect(() => {
    recover(save.error);
  }, [save.error, recover]);

  return (
    <dialog
      ref={dialog}
      className="checklist-dialog"
      data-testid="new-checklist-dialog"
      aria-labelledby="checklist-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!save.busy) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !save.busy) onClose();
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (canCreate && !save.busy) void save.run();
        }}
      >
        <h2 id="checklist-dialog-title">{t('nav.newChecklistFull')}</h2>
        <fieldset disabled={save.busy || created}>
          <label>
            {t('checklist.name')}
            <input
              className="plou-input"
              autoFocus
              required
              value={name}
              data-testid="checklist-name"
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          {parent ? (
            <p>
              {t('checklist.parent')} · {parent.title}
            </p>
          ) : (
            <>
              <div
                className="checklist-parent-mode"
                role="group"
                aria-label={t('checklist.parent')}
              >
                {[false, true].map((value) => (
                  <button
                    type="button"
                    key={String(value)}
                    aria-pressed={value === existing}
                    data-testid={value ? 'checklist-existing' : 'checklist-new-task'}
                    onClick={() => {
                      setExisting(value);
                      save.reset();
                    }}
                  >
                    {t(value ? 'checklist.existingTask' : 'task.new')}
                  </button>
                ))}
              </div>
              {!existing && <p>{t('checklist.newTaskHint')}</p>}
              <label>
                {t('task.scope')}
                <select
                  className="plou-input"
                  value={scopeId}
                  required
                  data-testid="checklist-scope"
                  onChange={(event) => {
                    setScopeId(event.target.value);
                    setProject(undefined);
                    setTaskType('');
                    setTaskId('');
                    setQuery('');
                    save.reset();
                  }}
                >
                  <option value="" disabled>
                    {t('task.chooseScope')}
                  </option>
                  {scopes.map((scope) => (
                    <option key={scope.id} value={scope.id}>
                      {scope.name}
                    </option>
                  ))}
                </select>
              </label>
              {!existing && scopeProjects.length > 0 && (
                <label>
                  {t(nounKey(noun, 'task.project'))}
                  <select
                    className="plou-input"
                    value={projectId}
                    data-testid="checklist-project"
                    onChange={(event) => setProject(event.target.value)}
                  >
                    <option value="">{t('task.noProject')}</option>
                    {scopeProjects.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {!existing && scopeTypes.length > 0 && (
                <label>
                  {t('task.taskType')}
                  {required ? ' *' : ''}
                  <select
                    className="plou-input"
                    required={required}
                    value={taskType}
                    data-testid="checklist-type"
                    onChange={(event) => setTaskType(event.target.value)}
                  >
                    <option value="" disabled={required}>
                      {required ? t('task.pickType') : t('stats.noType')}
                    </option>
                    {scopeTypes.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {!existing && required && !types.loading && !types.error && !scopeTypes.length && (
                <div role="alert" className="task-error">
                  {t('task.typeUnavailable')}
                </div>
              )}
              {existing && scopeId && (
                <>
                  {choices.length > 10 && (
                    <input
                      type="search"
                      className="plou-input"
                      value={query}
                      aria-label={t('search.title')}
                      placeholder={t('search.placeholder')}
                      onChange={(event) => {
                        setQuery(event.target.value);
                        setTaskId('');
                      }}
                    />
                  )}
                  <label>
                    {t('checklist.parent')}
                    <select
                      className="plou-input"
                      required
                      value={taskId}
                      data-testid="checklist-task"
                      onChange={(event) => setTaskId(event.target.value)}
                    >
                      <option value="" disabled>
                        {t('chrono.selectTask')}
                      </option>
                      {matches.map((task) => (
                        <option key={task.id} value={task.id}>
                          {task.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  {tasks.loading || tasks.revalidating ? (
                    <p role="status">{t('state.loading')}</p>
                  ) : (
                    !tasks.error && !matches.length && <p>{t('checklist.noTasks')}</p>
                  )}
                </>
              )}
              {lookup.error && (
                <div role="alert" className="task-error">
                  {failureText(lookup.error)}{' '}
                  <button type="button" className="plou-btn" onClick={lookup.reload}>
                    {t('nav.retry')}
                  </button>
                </div>
              )}
            </>
          )}
        </fieldset>
        {save.error && (
          <div role="alert" className="task-error">
            {created ? t('checklist.openCreated') : failureText(save.error)}
          </div>
        )}
        <div className="checklist-actions">
          <button
            type="button"
            className="plou-btn plou-btn-ghost"
            onClick={onClose}
            disabled={save.busy}
          >
            {t(created ? 'nav.close' : 'nav.cancel')}
          </button>
          <button
            type="submit"
            className="plou-btn plou-btn-primary"
            data-testid="checklist-create"
            disabled={!canCreate || save.busy}
          >
            {t(created ? 'nav.retry' : 'nav.create')}
          </button>
        </div>
      </form>
    </dialog>
  );
}
