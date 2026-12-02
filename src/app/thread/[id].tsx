import { Link, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

type Thread = { id: number; name: string };

export default function ThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const [thread, setThread] = useState<Thread | null>(null);

  const loadThread = useCallback(async () => {
    const row = await db.getFirstAsync<Thread>('SELECT id, name FROM threads WHERE id = ?', Number(id));
    setThread(row ?? null);
  }, [db, id]);

  useFocusEffect(useCallback(() => { void loadThread(); }, [loadThread]));

  return (
    <ThemedView style={styles.page}>
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        {thread ? (
          <>
            <View style={styles.hero}>
              <ThemedText style={styles.eyebrow} themeColor="textSecondary">YOUR THREAD</ThemedText>
              <ThemedText type="title" style={styles.title}>{thread.name}</ThemedText>
            </View>
            <View style={styles.emptyCard}>
              <View style={styles.mark}><ThemedText style={styles.markText}>✳</ThemedText></View>
              <ThemedText type="subtitle" style={styles.emptyTitle}>A fresh start.</ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.copy}>Your first session will give you a clear next step to come back to.</ThemedText>
            </View>
            <Pressable accessibilityRole="button" style={styles.button}>
              <ThemedText style={styles.buttonText}>Record session</ThemedText>
              <ThemedText style={styles.buttonArrow}>↗</ThemedText>
            </Pressable>
          </>
        ) : null}
        <Link href="/" style={styles.back}>←  All threads</Link>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24, justifyContent: 'space-between' },
  hero: { paddingTop: 34 },
  eyebrow: { fontSize: 10, letterSpacing: 1.8, fontWeight: '700', marginBottom: 16 },
  title: { fontSize: 40, lineHeight: 46, letterSpacing: -1.5, fontWeight: '600' },
  emptyCard: { padding: 22, borderRadius: 20, backgroundColor: '#F3F2EC' },
  mark: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#DBE5D8', alignItems: 'center', justifyContent: 'center', marginBottom: 22 },
  markText: { color: '#263C35', fontSize: 19 },
  emptyTitle: { fontSize: 26, lineHeight: 32, letterSpacing: -0.6, fontWeight: '600', marginBottom: 10 },
  copy: { fontSize: 14, lineHeight: 22 },
  button: { minHeight: 58, borderRadius: 14, paddingHorizontal: 18, backgroundColor: '#263C35', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  buttonText: { color: '#F5F3ED', fontSize: 15, fontWeight: '600' },
  buttonArrow: { color: '#D8E4D5', fontSize: 20 },
  back: { alignSelf: 'center', color: '#58675E', paddingVertical: 16, fontSize: 14, fontWeight: '600' },
});
