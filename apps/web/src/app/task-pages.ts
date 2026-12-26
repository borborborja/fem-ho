import { api } from './api.js';
import type { Task, TaskPage } from './types.js';

export async function loadTaskPages(path: string, signal: AbortSignal): Promise<Task[]> {
  const tasks = new Map<string, Task>();
  const cursors = new Set<string>();
  let cursor: string | null = null;
  do {
    const page: TaskPage = await api.get(
      cursor === null ? path : `${path}&cursor=${encodeURIComponent(cursor)}`,
      signal,
    );
    for (const task of page.data) tasks.set(task.id, task);
    cursor = page.next_cursor ?? null;
    if (cursor !== null) {
      if (cursors.has(cursor)) throw new Error('Repeated task cursor');
      cursors.add(cursor);
    }
  } while (cursor !== null);
  return [...tasks.values()];
}
