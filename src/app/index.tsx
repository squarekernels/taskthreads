import { Link, router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { AppState, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TaskProgressBar } from '@/components/task-progress-bar';
import { homeThreadsQuery, type HomeThread } from '@/utils/thread-progress';

export default function ThreadsScreen() {
  const db = useSQLiteContext();
  const [threads, setThreads] = useState<HomeThread[]>([]);
  const latest = threads[0];

  useFocusEffect(useCallback(() => {
    let request = 0;
    async function refresh() {
      const current = ++request;
      try {
        const rows = await db.getAllAsync<HomeThread>(homeThreadsQuery);
        if (current === request) setThreads(rows);
      } catch (error) {
        console.error('Unable to load threads', error);
      }
    }
    void refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      request++;
      subscription.remove();
    };
  }, [db]));

  return (
    <ThemedView style={styles.page}>
      <SafeAreaView style={styles.safe}>
        <FlatList
          data={threads}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          contentInsetAdjustmentBehavior="never"
          ListHeaderComponent={
            <>
              <View style={styles.heading}>
                <View style={styles.headingCopy}>
                  <ThemedText style={styles.eyebrow} themeColor="textSecondary">YOUR WORK, IN CONTEXT</ThemedText>
                  <ThemedText type="title" style={styles.title}>Threads</ThemedText>
                </View>
                <Link href="/spark" accessibilityLabel="Open Spark" style={styles.sparkLink}>✦</Link>
              </View>
              <Pressable accessibilityRole="button" onPress={() => router.push(latest ? `/thread/${latest.id}` : '/create')} style={styles.continueCard}>
                <ThemedText style={styles.continueLabel}>PICK UP WHERE YOU LEFT OFF</ThemedText>
                <ThemedText style={styles.continueTitle}>{latest ? 'Continue your work.' : 'Start something new.'}</ThemedText>
                <View style={styles.continueBottom}>
                  <ThemedText numberOfLines={2} style={styles.continueCopy}>{latest?.next_step || 'One step at a time.'}</ThemedText>
                  <ThemedText style={styles.continueArrow}>↗</ThemedText>
                </View>
              </Pressable>
              <View style={styles.sectionHeading}>
                <ThemedText style={styles.sectionTitle}>Your threads</ThemedText>
                <ThemedText themeColor="textSecondary" style={styles.sectionCount}>{threads.length} {threads.length === 1 ? 'thread' : 'threads'}</ThemedText>
              </View>
            </>
          }
          ListEmptyComponent={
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
          }
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" onPress={() => router.push(`/thread/${item.id}`)}>
              <ThemedView style={styles.row}>
                <View style={styles.rowTop}>
                  <ThemedText type="subtitle" style={styles.rowTitle}>{item.name}</ThemedText>
                  <ThemedText themeColor="textSecondary" accessibilityLabel={item.completed ? "Completed" : undefined} style={styles.rowArrow}>{item.completed ? "✓" : "↗"}</ThemedText>
                </View>
                <ThemedText themeColor="textSecondary" numberOfLines={2} style={styles.preview}>
                  {item.next_step || 'No sessions yet'}
                </ThemedText>
                <View style={styles.rowProgress}><TaskProgressBar completed={item.completed_count} total={item.task_count} /></View>
                <ThemedText style={styles.rowCount}>{item.completed ? '✓ ' : ''}{item.completed_count} of {item.task_count} tasks completed</ThemedText>
              </ThemedView>
            </Pressable>
          )}
        />
        <View style={styles.footer}>
          <Link href="/create" asChild>
            <Pressable style={styles.newThread}><ThemedText style={styles.primaryText}>＋ New thread</ThemedText></Pressable>
          </Link>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safe: { flex: 1 },
  sparkLink: { color: '#304F3E', backgroundColor: '#EDF1E9', width: 48, height: 48, borderRadius: 24, textAlign: 'center', lineHeight: 48, fontSize: 32 },
  heading: { paddingTop: 16, paddingBottom: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headingCopy: { flex: 1, marginRight: 12 },
  eyebrow: { fontSize: 10, letterSpacing: 2, fontWeight: '700', marginBottom: 12 },
  title: { fontSize: 42, lineHeight: 48, letterSpacing: -1.8, fontWeight: '600' },
  continueCard: { backgroundColor: '#263C35', borderRadius: 24, padding: 22, marginTop: 8, marginBottom: 28, gap: 12 },
  continueLabel: { color: '#C4D3C5', fontSize: 10, letterSpacing: 2, fontWeight: '600' },
  continueTitle: { color: '#FAFAF7', fontSize: 26, lineHeight: 32, fontWeight: '600', letterSpacing: -0.6 },
  continueBottom: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  continueCopy: { flex: 1, color: '#D5E0D4', fontSize: 15, lineHeight: 22 },
  continueArrow: { color: '#FAFAF7', fontSize: 28, lineHeight: 34 },
  sectionHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  sectionTitle: { fontSize: 24, lineHeight: 30, fontWeight: '600', letterSpacing: -0.5 },
  sectionCount: { fontSize: 14 },
  empty: { paddingTop: 24, paddingBottom: 24 },
  emptyMark: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#DBE5D8', alignItems: 'center', justifyContent: 'center', marginBottom: 30 },
  emptyIcon: { color: '#263C35', fontSize: 24 },
  emptyTitle: { fontSize: 30, lineHeight: 36, letterSpacing: -1, fontWeight: '600', maxWidth: 280, marginBottom: 14 },
  emptyCopy: { fontSize: 15, lineHeight: 24, maxWidth: 300, marginBottom: 28 },
  primaryButton: { minHeight: 58, borderRadius: 14, paddingHorizontal: 18, backgroundColor: '#263C35', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  primaryText: { color: '#F5F3ED', fontSize: 15, fontWeight: '600' },
  primaryArrow: { color: '#D8E4D5', fontSize: 20 },
  footnote: { color: '#718074', fontSize: 12, marginTop: 20 },
  list: { gap: 12, paddingHorizontal: 24, paddingBottom: 24 },
  row: { padding: 22, borderRadius: 22, backgroundColor: '#F3F2EC' },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  rowTitle: { color: '#1D2D25', flex: 1, marginRight: 12, fontSize: 22, lineHeight: 28, letterSpacing: -0.5, fontWeight: '600' },
  rowArrow: { color: '#718074', fontSize: 18 },
  preview: { color: '#687A6E', fontSize: 14, lineHeight: 21, marginTop: 10 },
  rowProgress: { marginTop: 22 },
  rowCount: { color: '#456C55', fontSize: 14, marginTop: 12 },
  footer: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 12 },
  newThread: { minHeight: 58, paddingVertical: 16, borderRadius: 18, backgroundColor: '#263C35', alignItems: 'center', justifyContent: 'center' },
});
