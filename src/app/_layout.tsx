import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { SQLiteProvider, type SQLiteDatabase } from "expo-sqlite";
import { useColorScheme } from "react-native";

import { DailyConfettiOverlay } from "@/components/daily-confetti-overlay";

async function migrateDatabase(db: SQLiteDatabase) {
  await db.execAsync("PRAGMA foreign_keys = ON;");
  const result = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version",
  );
  const version = result?.user_version ?? 0;
  if (version >= 2) return;

  await db.execAsync("PRAGMA journal_mode = WAL;");

  await db.withExclusiveTransactionAsync(async (txn) => {
    if (version === 0) {
      await txn.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE threads (
          id INTEGER PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE sessions (
          id INTEGER PRIMARY KEY NOT NULL,
          thread_id INTEGER NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
          saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          accomplished TEXT NOT NULL DEFAULT '',
          blocker TEXT NOT NULL DEFAULT '',
          next_step TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX sessions_by_thread ON sessions(thread_id, id DESC);
      `);
    }
    await txn.execAsync(`
      CREATE TABLE tasks (
        id INTEGER PRIMARY KEY NOT NULL,
        thread_id INTEGER NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1))
      );
      CREATE INDEX tasks_by_thread ON tasks(thread_id, id);
      PRAGMA user_version = 2;
    `);
  });
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <SQLiteProvider databaseName="taskthreads.db" onInit={migrateDatabase}>
        <>
          <Stack>
            <Stack.Screen name="spark" options={{ title: "Spark", headerShown: false }} />
            <Stack.Screen name="index" options={{ title: "Threads", headerShown: false }} />
            <Stack.Screen
              name="create"
              options={{ title: "New thread", presentation: "modal" }}
            />
            <Stack.Screen name="thread/[id]" options={{ title: "Thread", headerShown: false }} />
            <Stack.Screen name="session" options={{ title: "Record session", headerShown: false }} />
          </Stack>
          <DailyConfettiOverlay />
        </>
      </SQLiteProvider>
    </ThemeProvider>
  );
}
