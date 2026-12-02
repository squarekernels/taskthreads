import type { SQLiteDatabase } from 'expo-sqlite';

export type CelebrationEvent = { id: number; startedAt: number };
type Listener = (event: CelebrationEvent) => void;

const listeners = new Set<Listener>();
let nextEventId = 1;

export function subscribeToDailyCelebration(listener: Listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function publishDailyCelebration() {
  const event = { id: nextEventId++, startedAt: Date.now() };
  listeners.forEach((listener) => listener(event));
}

export async function saveSession(
  db: SQLiteDatabase,
  session: { threadId: number; accomplished: string; blocker: string; nextStep: string },
  now = new Date(),
) {
  await db.runAsync(
    'INSERT INTO sessions (thread_id, saved_at, accomplished, blocker, next_step) VALUES (?, ?, ?, ?, ?)',
    session.threadId, now.toISOString(), session.accomplished, session.blocker, session.nextStep,
  );
}
