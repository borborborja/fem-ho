import type { components } from './generated/api.js';
type Project = Pick<components['schemas']['Project'], 'id' | 'scope_id'>;

/** La selecció d'un àmbit no amaga cap tasca dels altres (P7). */
export function projectFilter(projects: Project[], selected: string[]) {
  const active = new Set(selected);
  const byScope = new Map<string, Set<string>>();
  for (const project of projects) {
    if (!active.has(project.id)) continue;
    const ids = byScope.get(project.scope_id) ?? new Set<string>();
    ids.add(project.id);
    byScope.set(project.scope_id, ids);
  }
  return {
    visible: ({
      scope_id,
      project_id,
    }: {
      scope_id: string;
      project_id?: string | null | undefined;
    }) => {
      const ids = byScope.get(scope_id);
      return !ids || (project_id != null && ids.has(project_id));
    },
    // En crear des d'una vista amb un sol projecte, la tasca hi ha de quedar visible.
    defaultFor: (scopeId: string): string | undefined => {
      const ids = byScope.get(scopeId);
      return ids?.size === 1 ? [...ids][0] : undefined;
    },
  };
}
