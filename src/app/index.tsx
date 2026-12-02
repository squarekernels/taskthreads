import { Link, router, Stack, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { DailyProgressSphere } from '@/components/daily-progress-sphere';
import { useDailyProgress } from '@/hooks/use-daily-progress';

type ThreadRow = { id: number; name: string; next_step: string | null };

export default function ThreadsScreen() {
  const db = useSQLiteContext();
  const [threads, setThreads] = useState<ThreadRow[]>([]);
  const dailyProgress = useDailyProgress();

  const loadThreads = useCallback(async () => {
    const rows = await db.getAllAsync<ThreadRow>(`
      SELECT t.id, t.name, s.next_step
      FROM threads t
      LEFT JOIN sessions s ON s.id = (
        SELECT id FROM sessions WHERE thread_id = t.id ORDER BY id DESC LIMIT 1
      )
      ORDER BY COALESCE(s.id, t.id) DESC
    `);
    setThreads(rows);
  }, [db]);

  useFocusEffect(useCallback(() => { void loadThreads(); }, [loadThreads]));

  return (
    <ThemedView style={styles.page}>
      <Stack.Screen options={{ headerRight: () => <Link href="/spark" style={styles.sparkLink}>Spark</Link> }} />
      <SafeAreaView edges={['bottom']} style={styles.safe}>
        <View style={styles.heading}>
          <View>
            <ThemedText style={styles.eyebrow} themeColor="textSecondary">YOUR WORK, IN CONTEXT</ThemedText>
            <ThemedText type="title" style={styles.title}>Threads</ThemedText>
          </View>
          <Pressable accessibilityRole="button" onPress={() => router.push('/create')} style={styles.addButton}>
            <ThemedText style={styles.addText}>＋</ThemedText>
          </Pressable>
        </View>
        <DailyProgressSphere {...dailyProgress} />
        {threads.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyMark}><ThemedText style={styles.emptyIcon}>↗</ThemedText></View>
            <ThemedText type="subtitle" style={styles.emptyTitle}>Pick up where you left off.</ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.emptyCopy}>Create a thread for something you’re working on. Your notes will be here when you come back.</ThemedText>
            <Pressable accessibilityRole="button" onPress={() => router.push('/create')} style={styles.primaryButton}>
              <ThemedText style={styles.primaryText}>Create your first thread</ThemedText>
              <ThemedText style={styles.primaryArrow}>↗</ThemedText>
            </Pressable>
            <ThemedText style={styles.footnote}>A small step is still progress.</ThemedText>
          </View>
        ) : (
          <FlatList
            data={threads}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.list}
            renderItem={({ item, index }) => (
              <Pressable accessibilityRole="button" onPress={() => router.push(`/thread/${item.id}`)}>
                <ThemedView style={styles.row}>
                  <View style={styles.rowTop}>
                    <ThemedText type="subtitle" style={styles.rowTitle}>{item.name}</ThemedText>
                    <ThemedText themeColor="textSecondary" style={styles.rowArrow}>↗</ThemedText>
                  </View>
                  <ThemedText themeColor="textSecondary" numberOfLines={2} style={styles.preview}>
                    {item.next_step || 'No sessions yet'}
                  </ThemedText>
                  <ThemedText style={styles.rowNumber}>THREAD {String(index + 1).padStart(2, '0')}</ThemedText>
                </ThemedView>
              </Pressable>
            )}
          />
        )}
        {threads.length > 0 && <Link href="/create" style={styles.footerLink}>＋  Start something new</Link>}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24 },
  sparkLink: { color: '#718074', fontSize: 16, fontWeight: '600', paddingVertical: 8 },
  heading: { paddingTop: 28, paddingBottom: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { fontSize: 10, letterSpacing: 2, fontWeight: '700', marginBottom: 12 },
  title: { fontSize: 42, lineHeight: 48, letterSpacing: -1.8, fontWeight: '600' },
  addButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#263C35', alignItems: 'center', justifyContent: 'center' },
  addText: { color: '#F5F3ED', fontSize: 30, lineHeight: 34, fontWeight: '300' },
  empty: { flex: 1, justifyContent: 'center', paddingBottom: 42 },
  emptyMark: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#DBE5D8', alignItems: 'center', justifyContent: 'center', marginBottom: 30 },
  emptyIcon: { color: '#263C35', fontSize: 24 },
  emptyTitle: { fontSize: 30, lineHeight: 36, letterSpacing: -1, fontWeight: '600', maxWidth: 280, marginBottom: 14 },
  emptyCopy: { fontSize: 15, lineHeight: 24, maxWidth: 300, marginBottom: 28 },
  primaryButton: { minHeight: 58, borderRadius: 14, paddingHorizontal: 18, backgroundColor: '#263C35', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  primaryText: { color: '#F5F3ED', fontSize: 15, fontWeight: '600' },
  primaryArrow: { color: '#D8E4D5', fontSize: 20 },
  footnote: { color: '#718074', fontSize: 12, marginTop: 20 },
  list: { gap: 12, paddingBottom: 20 },
  row: { padding: 18, borderRadius: 18, backgroundColor: '#F3F2EC' },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  rowTitle: { fontSize: 22, lineHeight: 28, letterSpacing: -0.5, fontWeight: '600' },
  rowArrow: { fontSize: 18 },
  preview: { fontSize: 14, lineHeight: 21, marginTop: 10 },
  rowNumber: { color: '#718074', fontSize: 9, letterSpacing: 1.5, marginTop: 17, fontWeight: '700' },
  footerLink: { alignSelf: 'center', color: '#263C35', paddingVertical: 16, fontSize: 14, fontWeight: '600' },
});
