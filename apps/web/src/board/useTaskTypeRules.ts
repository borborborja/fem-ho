import { useCallback, useMemo, useState } from 'react';
import { ApiError } from '../app/api.js';
import type { ScopeSettingsPage } from '../app/types.js';

/** La configuració de l'àmbit pot haver canviat mentre s'escrivia. Un rebuig
 * explícit del servidor ja permet oferir el selector sense perdre l'esborrany. */
export function useTaskTypeRules(settings: ScopeSettingsPage['data'], reload: () => void) {
  const [requested, setRequested] = useState<string[]>([]);
  const required = useMemo(() => {
    const ids = new Set(requested);
    for (const row of settings) {
      if (row.task_types_enabled && row.task_type_required) ids.add(row.scope_id);
    }
    return ids;
  }, [settings, requested]);

  const recover = useCallback(
    (error: unknown) => {
      if (!(error instanceof ApiError) || !error.problem?.type?.endsWith('/task-type-required'))
        return false;
      const id = error.problem.params?.scope_id;
      if (typeof id !== 'string') return false;
      setRequested((ids) => (ids.includes(id) ? ids : [...ids, id]));
      reload();
      return true;
    },
    [reload],
  );
  return { required, recover };
}
