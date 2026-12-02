import type { SQLiteDatabase } from 'expo-sqlite';

import { localDayWindow } from '@/utils/daily-progress';

export type CelebrationEvent = { id: number; startedAt: number };
type Listener = (event: CelebrationEvent) => void;

const listeners = new Set<Listener>();
let nextEventId = 1;

export function subscribeToDailyCelebration(listener: Listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function publishDailyCelebration(startedAt: number) {
  const event = { id: nextEventId++, startedAt };
  listeners.forEach((listener) => listener(event));
}

export async function saveSessionAndCheckDailyCompletion(
  db: SQLiteDatabase,
  session: { threadId: number; accomplished: string; blocker: string; nextStep: string },
  now = new Date(),
) {
  const window = localDayWindow(now);
  let qualifies = false;

  await db.withExclusiveTransactionAsync(async (txn) => {
    const before = await txn.getAllAsync<{ id: number; worked_today: number }>(`
      SELECT t.id, EXISTS (
        SELECT 1 FROM sessions s
        WHERE s.thread_id = t.id
          AND julianday(s.saved_at) >= julianday(?)
          AND julianday(s.saved_at) < julianday(?)
      ) AS worked_today
      FROM threads t
    `, window.start, window.end);
    const target = before.find((thread) => thread.id === session.threadId);
    if (!target) throw new Error('This thread no longer exists.');

    const savedAt = now.toISOString();
    await txn.runAsync(
      'INSERT INTO sessions (thread_id, saved_at, accomplished, blocker, next_step) VALUES (?, ?, ?, ?, ?)',
      session.threadId, savedAt, session.accomplished, session.blocker, session.nextStep,
    );
    qualifies = before.length > 0 && before.every((thread) => thread.id === session.threadId
      ? true
      : thread.worked_today !== 0);
    qualifies = qualifies && target.worked_today === 0;
  });

  if (qualifies) publishDailyCelebration(now.getTime());
}
