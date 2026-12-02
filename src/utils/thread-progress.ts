import type { SQLiteDatabase } from 'expo-sqlite';

// MIN is 1 only if every saved flag is 1. An empty checklist yields NULL.
const threadCompletion = `
  SELECT t.id, COALESCE(MIN(task.completed), 0) AS completed,
    COUNT(task.id) AS task_count, COALESCE(SUM(task.completed), 0) AS completed_count
  FROM threads t LEFT JOIN tasks task ON task.thread_id = t.id
  GROUP BY t.id
`;

export type HomeThread = { id: number | string; name: string; next_step: string | null; completed: number; task_count: number; completed_count: number };

export const homeThreadsQuery = `
  WITH checklist AS (${threadCompletion})
  SELECT t.id, t.name, s.next_step, checklist.completed, checklist.task_count, checklist.completed_count
  FROM threads t JOIN checklist ON checklist.id = t.id
  LEFT JOIN sessions s ON s.id = (
    SELECT id FROM sessions WHERE thread_id = t.id ORDER BY id DESC LIMIT 1
  )
  ORDER BY COALESCE(s.id, t.id) DESC
`;

export function progressCounts(threads: Pick<HomeThread, 'completed'>[]) {
  const total = threads.length;
  const completed = threads.filter((thread) => thread.completed === 1).length;
  const fraction = total ? completed / total : 0;
  return { completed, total, percent: fraction * 100, fill: 0.01 + 0.99 * fraction };
}

export async function setTaskCompletion(
  db: SQLiteDatabase,
  threadId: number,
  taskId: number,
  completed: 0 | 1,
  onAllCompleted: () => void,
) {
  let changed = false;
  let celebrate = false;
  async function update(txn: SQLiteDatabase) {
    const result = await txn.runAsync(
      'UPDATE tasks SET completed = ? WHERE thread_id = ? AND id = ? AND completed <> ?',
      completed, threadId, taskId, completed,
    );
    changed = result.changes === 1;
    if (changed && completed === 1) {
      // The changed task proves its thread was incomplete immediately before this tick.
      const row = await txn.getFirstAsync<{ all_complete: number }>(
        `SELECT COALESCE(MIN(completed), 0) AS all_complete FROM (${threadCompletion})`,
      );
      celebrate = row?.all_complete === 1;
    }
  }
  if (process.env.EXPO_OS === 'web') {
    await db.withTransactionAsync(() => update(db));
  } else {
    await db.withExclusiveTransactionAsync(update);
  }
  if (celebrate) onAllCompleted();
  return changed;
}
