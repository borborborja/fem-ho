import { useEffect, useState } from 'react';
import { api } from './api.js';
import type { Task, TaskPage } from './types.js';

interface Results {
  query: string;
  tasks: Task[];
  next: string | null;
  failed: boolean;
}

/**
 * La paleta i el cercador han de descartar les opcions velles tan aviat com
 * canvia el text. Fins i tot durant l'espera, Enter podria obrir la tasca anterior.
 */
export function useTaskSearch(text: string, limit: number, revision = 0) {
  const query = text.trim();
  const [results, setResults] = useState<Results>();
  const [request, setRequest] = useState<{ query: string; cursor: string | null }>();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setRequest(undefined);
    if (query.length < 2) {
      setResults(undefined);
      setPending(false);
      return;
    }
    const timer = setTimeout(() => setRequest({ query, cursor: null }), 250);
    return () => clearTimeout(timer);
  }, [query, revision]);

  useEffect(() => {
    if (request === undefined || request.query !== query) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ q: query, limit: String(limit) });
    const { cursor } = request;
    if (cursor !== null) params.set('cursor', cursor);
    setPending(true);
    void api.get<TaskPage>(`/api/v1/search?${params.toString()}`, controller.signal).then(
      (page) => {
        if (controller.signal.aborted) return;
        setResults((previous) => {
          const earlier = cursor !== null && previous?.query === query ? previous.tasks : [];
          const unique = new Map([...earlier, ...page.data].map((task) => [task.id, task]));
          return {
            query,
            tasks: [...unique.values()],
            next: page.next_cursor ?? null,
            failed: false,
          };
        });
        setPending(false);
      },
      () => {
        if (controller.signal.aborted) return;
        setResults((previous) => ({
          query,
          tasks: cursor !== null && previous?.query === query ? previous.tasks : [],
          next: cursor,
          failed: true,
        }));
        setPending(false);
      },
    );
    return () => controller.abort();
  }, [query, limit, request]);

  const current = results?.query === query ? results : undefined;
  const loading = query.length >= 2 && (pending || current === undefined);
  return {
    tasks: current?.tasks ?? [],
    loading,
    failed: !loading && current?.failed === true,
    hasMore: current?.next != null,
    loadMore: () => setRequest({ query, cursor: current?.next ?? null }),
  };
}
