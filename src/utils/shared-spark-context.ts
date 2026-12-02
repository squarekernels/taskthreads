import type { FunctionReturnType } from 'convex/server';
import type { api } from '../../convex/_generated/api';
import type { SparkContext } from './spark';
export function sharedSparkContext(snapshot: NonNullable<FunctionReturnType<typeof api.workspaces.snapshot>>): SparkContext {
  return snapshot.threads.slice(0, 3).map(thread => {
    const session = snapshot.sessions.filter(s => s.threadId === thread.id).at(-1);
    return {
      name: thread.name.slice(0, 160),
      tasks: snapshot.tasks.filter(t => t.threadId === thread.id).sort((a, b) => a.completed - b.completed).slice(0, 6).map(t => ({ title: t.title.slice(0, 280), completed: t.completed === 1 })),
      session: session ? { accomplished: session.accomplished.slice(0, 280), blocker: session.blocker.slice(0, 280), next_step: session.next_step.slice(0, 280) } : null,
    };
  });
}
