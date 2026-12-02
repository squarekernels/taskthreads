import type { SparkContext } from './spark';

type Database = {
  getAllAsync<T>(query: string, ...params: number[]): Promise<T[]>;
  getFirstAsync<T>(query: string, ...params: number[]): Promise<T | null>;
};

export type SparkThread = { id: number; name: string };

export async function loadSparkThreads(db: Database): Promise<SparkThread[]> {
  return db.getAllAsync<SparkThread>(`SELECT t.id, t.name FROM threads t
    LEFT JOIN sessions s ON s.thread_id = t.id
    GROUP BY t.id ORDER BY COALESCE(MAX(s.saved_at), t.created_at) DESC, t.id DESC`);
}

export async function loadSparkContext(db: Database, threads: SparkThread[]): Promise<SparkContext> {
  return Promise.all(threads.slice(0, 3).map(async thread => {
    const tasks = await db.getAllAsync<{ title: string; completed: number }>(
      'SELECT title, completed FROM tasks WHERE thread_id = ? ORDER BY completed, id LIMIT 6', thread.id);
    const session = await db.getFirstAsync<{ accomplished: string; blocker: string; next_step: string }>(
      'SELECT accomplished, blocker, next_step FROM sessions WHERE thread_id = ? ORDER BY id DESC LIMIT 1', thread.id);
    return {
      name: thread.name.slice(0, 160),
      tasks: tasks.map(task => ({ title: task.title.slice(0, 280), completed: task.completed === 1 })),
      session: session ? {
        accomplished: session.accomplished.slice(0, 280), blocker: session.blocker.slice(0, 280), next_step: session.next_step.slice(0, 280),
      } : null,
    };
  }));
}
