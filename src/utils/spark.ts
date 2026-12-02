export const topicLabels = {
  learn: 'What should I learn next?',
  build: 'What should I build?',
  smarter: 'How can I work smarter?',
} as const;

export type Topic = keyof typeof topicLabels;
export type Idea = { idea: string; cursor: number };

export function isTopic(value: unknown): value is Topic {
  return typeof value === 'string' && Object.hasOwn(topicLabels, value);
}

export function isCursor(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 65535;
}

export function isIdea(value: unknown): value is Idea {
  if (!value || typeof value !== 'object' || !('idea' in value) || !('cursor' in value)) return false;
  return typeof value.idea === 'string' && value.idea.trim().length > 0 &&
    value.idea.length <= 1200 && isCursor(value.cursor);
}

// The API accepts only bounded progress data, never arbitrary chat prompts.
export type SparkContext = {
  name: string;
  tasks: { title: string; completed: boolean }[];
  session: { accomplished: string; blocker: string; next_step: string } | null;
}[];

export function isSparkContext(value: unknown): value is SparkContext {
  const text = (value: unknown, max: number) => typeof value === 'string' && value.length <= max;
  return Array.isArray(value) && value.length <= 3 && value.every(thread =>
    thread && typeof thread === 'object' && Object.keys(thread).every(key => ['name', 'tasks', 'session'].includes(key)) &&
    text(thread.name, 160) && Array.isArray(thread.tasks) && thread.tasks.length <= 6 &&
    thread.tasks.every((task: SparkContext[number]['tasks'][number]) => task && typeof task === 'object' &&
      Object.keys(task).every(key => key === 'title' || key === 'completed') &&
      text(task.title, 280) && typeof task.completed === 'boolean') &&
    (thread.session === null || (thread.session && typeof thread.session === 'object' &&
      Object.keys(thread.session).every(key => ['accomplished', 'blocker', 'next_step'].includes(key)) &&
      text(thread.session.accomplished, 280) && text(thread.session.blocker, 280) && text(thread.session.next_step, 280)))
  );
}
