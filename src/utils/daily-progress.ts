export function localDayWindow(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return { start: start.toISOString(), end: end.toISOString(), midnight: end.getTime() };
}

export const DAILY_PROGRESS_QUERY = `
  SELECT t.id, EXISTS (
    SELECT 1 FROM sessions s
    WHERE s.thread_id = t.id
      AND julianday(s.saved_at) >= julianday(?)
      AND julianday(s.saved_at) < julianday(?)
  ) AS worked_today FROM threads t
`;

export type DailyThread = { id: number; worked_today: number };
export type DailyProgress = { day: string; threads: DailyThread[] };

export function progressCounts(threads: DailyThread[]) {
  const worked = threads.filter((thread) => thread.worked_today !== 0).length;
  const total = threads.length;
  return { worked, total, fill: total === 0 ? 0.01 : 0.01 + 0.99 * worked / total };
}

export function completedBySession(previous: DailyProgress | null, next: DailyProgress) {
  return previous !== null && previous.day === next.day && next.threads.length > 0
    && next.threads.every((thread) => thread.worked_today !== 0)
    && next.threads.some((thread) => previous.threads.some(
      (old) => old.id === thread.id && old.worked_today === 0 && thread.worked_today !== 0,
    ));
}

export function shouldCelebrateSessionSave(threads: DailyThread[], targetThreadId: number) {
  const target = threads.find((thread) => thread.id === targetThreadId);
  return Boolean(target && target.worked_today === 0
    && threads.length > 0
    && threads.every((thread) => thread.id === targetThreadId || thread.worked_today !== 0));
}
