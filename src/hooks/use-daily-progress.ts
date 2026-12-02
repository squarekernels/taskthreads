import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { completedBySession, DAILY_PROGRESS_QUERY, type DailyProgress, type DailyThread, localDayWindow, progressCounts } from '@/utils/daily-progress';

export function useDailyProgress() {
  const db = useSQLiteContext();
  const previous = useRef<DailyProgress | null>(null);
  const [progress, setProgress] = useState({ worked: 0, total: 0, fill: 0.01, celebration: 0 });

  useFocusEffect(useCallback(() => {
    let disposed = false;
    let request = 0;
    let midnightTimer: ReturnType<typeof setTimeout>;

    const refresh = async () => {
      const currentRequest = ++request;
      const window = localDayWindow();
      clearTimeout(midnightTimer);
      midnightTimer = setTimeout(() => { void refresh(); }, Math.max(1, window.midnight - Date.now()));
      try {
        const threads = await db.getAllAsync<DailyThread>(DAILY_PROGRESS_QUERY, window.start, window.end);
        if (disposed || currentRequest !== request) return;
        // Ignore an in-flight read that crossed midnight; the scheduled read will replace it.
        if (localDayWindow().start !== window.start) return;
        const next = { day: window.start, threads };
        const celebrate = completedBySession(previous.current, next);
        previous.current = next;
        setProgress((old) => ({ ...progressCounts(threads), celebration: old.celebration + Number(celebrate) }));
      } catch (error) {
        console.error('Unable to read daily thread progress', error);
      }
    };

    void refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    // Also detect device clock/timezone changes while the screen stays open.
    const clockTimer = setInterval(() => {
      if (AppState.currentState === 'active' && previous.current?.day !== localDayWindow().start) void refresh();
    }, 30_000);
    return () => {
      disposed = true;
      clearTimeout(midnightTimer);
      clearInterval(clockTimer);
      subscription.remove();
    };
  }, [db]));

  return progress;
}
