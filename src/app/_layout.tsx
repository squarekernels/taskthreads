import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { useColorScheme } from 'react-native';

async function migrateDatabase(db: SQLiteDatabase) {
  const result = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((result?.user_version ?? 0) >= 1) return;

  await db.execAsync(`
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
    PRAGMA user_version = 1;
  `);
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SQLiteProvider databaseName="taskthreads.db" onInit={migrateDatabase}>
        <Stack>
          <Stack.Screen name="index" options={{ title: 'Threads' }} />
          <Stack.Screen name="create" options={{ title: 'New thread', presentation: 'modal' }} />
          <Stack.Screen name="thread/[id]" options={{ title: 'Thread' }} />
        </Stack>
      </SQLiteProvider>
    </ThemeProvider>
  );
}
