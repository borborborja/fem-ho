import { useMemo } from 'react';
import type { QuickAddContext } from '@fem-ho/contracts';
import { useSessionData } from '../app/session.js';
import type { ScopeSettingsPage, TaskType } from '../app/types.js';
import { useBoardQuery } from '../sync/board-sync.js';

/** El resum no té àmbit actiu. Fins i tot si només n'hi ha un, cal indicar-lo. */
export function useQuickAddContext(settings: ScopeSettingsPage['data'], active?: string[]) {
  const { scopes, projects, people } = useSessionData();
  const types = useBoardQuery<{ data: TaskType[] }>('/api/v1/task-types');
  const context = useMemo<QuickAddContext>(() => {
    const visible = scopes.filter(({ id }) => !active || active.includes(id));
    const required = new Set(
      settings
        .filter((row) => row.task_types_enabled && row.task_type_required)
        .map((row) => row.scope_id),
    );
    return {
      scopes: visible.map((scope) => ({
        id: scope.id,
        name: scope.name,
        taskTypeRequired: required.has(scope.id),
        projects: projects
          .filter((project) => project.scope_id === scope.id)
          .map(({ id, name }) => ({ id, name })),
      })),
      people,
      activeScopeIds: active ?? [],
      taskTypes: (types.data?.data ?? [])
        .filter((type) => !active || active.includes(type.scope_id))
        .map((type) => ({ id: type.id, name: type.name, scopeId: type.scope_id })),
    };
  }, [scopes, projects, people, settings, active, types.data]);
  return { context, taskTypes: types };
}
