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
    value.idea.length <= 280 && isCursor(value.cursor);
}
