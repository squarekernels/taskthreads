import { Link, router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { topicLabels, type Idea, type Topic } from '@/utils/spark';
import { loadSparkContext, loadSparkThreads, type SparkThread } from '@/utils/spark-context';
import { fetchSparkIdea, SparkRequestError, type SparkRequest } from '@/utils/spark-request';

const topics: { key: Topic; description: string }[] = [
  { key: 'learn', description: 'Discover something worth exploring.' },
  { key: 'build', description: 'Find something worth creating.' },
  { key: 'smarter', description: 'Improve the way you get things done.' },
];

export default function SparkScreen() {
  const db = useSQLiteContext();
  const active = useRef<AbortController | null>(null);
  const failedRequest = useRef<SparkRequest | null>(null);
  const saving = useRef(false);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [ideas, setIdeas] = useState<Partial<Record<Topic, Idea>>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<SparkRequestError | null>(null);
  const [threads, setThreads] = useState<SparkThread[]>([]);
  const [choosingThread, setChoosingThread] = useState(false);
  const [saveState, setSaveState] = useState('');
  const [saveError, setSaveError] = useState('');
  const [busySaving, setBusySaving] = useState(false);
  const current = topic ? ideas[topic] : undefined;

  useFocusEffect(useCallback(() => {
    let mounted = true;
    setLoading(false);
    loadSparkThreads(db).then(rows => { if (mounted) setThreads(rows); }).catch(() => {
      if (mounted) setSaveError('Could not load your threads. Try opening Spark again.');
    });
    return () => {
      mounted = false;
      active.current?.abort();
      active.current = null;
    };
  }, [db]));

  useEffect(() => () => { active.current?.abort(); active.current = null; }, []);

  async function requestIdea(next: Topic, retry = false) {
    if (active.current || saving.current) return;
    if (!retry) failedRequest.current = null;
    const controller = new AbortController();
    active.current = controller;
    setTopic(next);
    setLoading(true);
    setError(null);
    setChoosingThread(false);
    setSaveState('');
    setSaveError('');
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      let request = retry && failedRequest.current?.topic === next ? failedRequest.current : null;
      if (!request) {
        // Capture one snapshot; Retry sends this same topic, cursor and context.
        let context;
        try {
          const recent = await loadSparkThreads(db);
          context = await loadSparkContext(db, recent);
          if (active.current !== controller) return;
          setThreads(recent);
        } catch {
          throw new SparkRequestError('local_data', 'Could not read your recent progress. Your threads are still saved; try again.');
        }
        request = { topic: next, context, ...(ideas[next] ? { cursor: ideas[next]!.cursor } : {}) };
      }
      failedRequest.current = request;
      timeout = setTimeout(() => controller.abort(), 25_000);
      const result = await fetchSparkIdea(request, controller.signal);
      if (result.idea === ideas[next]?.idea) throw new SparkRequestError('repeated_response', 'The AI repeated your last idea. Try again for a fresh one.');
      if (active.current === controller) {
        setIdeas(old => ({ ...old, [next]: result }));
        failedRequest.current = null;
      }
    } catch (failure) {
      if (active.current === controller) {
        const problem = failure instanceof SparkRequestError ? failure
          : new SparkRequestError('backend', 'Could not complete this Spark request. Please try again.');
        setError(problem);
        if (__DEV__) console.warn('[Spark request]', { topic: next, kind: problem.kind, status: problem.status });
      }
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) {
        active.current = null;
        setLoading(false);
      }
    }
  }

  async function addToThread(thread: SparkThread) {
    if (!current || saving.current || active.current) return;
    saving.current = true;
    setBusySaving(true);
    setSaveError('');
    try {
      await db.runAsync('INSERT INTO tasks (thread_id, title) VALUES (?, ?)', thread.id, current.idea);
      setSaveState(`Added to ${thread.name}`);
      setChoosingThread(false);
    } catch {
      setSaveError('Could not save this task. Your idea is still here; try again.');
    } finally {
      saving.current = false;
      setBusySaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView testID="spark-scroll" contentInsetAdjustmentBehavior="never" contentContainerStyle={styles.content}>
        <Link href="/" dismissTo accessibilityLabel="Back to Threads" style={styles.back}>‹  Threads</Link>
        <View style={styles.hero}>
          <View style={styles.heroCopy}>
            <ThemedText style={styles.eyebrow}>A LITTLE INSPIRATION</ThemedText>
            <ThemedText accessibilityRole="header" style={styles.title}>Spark</ThemedText>
          </View>
          <View style={styles.mark} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <ThemedText style={styles.markText}>✦</ThemedText>
          </View>
        </View>
        <ThemedText style={styles.intro}>Fresh ideas. Clear direction.{'\n'}Find your next meaningful step.</ThemedText>
        <View style={styles.categories}>
          {topics.map(({ key, description }, index) => {
            const selected = topic === key;
            return (
              <Pressable key={key} testID={`spark-topic-${key}`} accessibilityRole="button" accessibilityLabel={topicLabels[key]}
                accessibilityHint={description} accessibilityState={{ selected, disabled: loading || busySaving }}
                disabled={loading || busySaving} onPress={() => void requestIdea(key)}
                style={({ pressed }) => [styles.topic, selected && styles.selected, pressed && styles.pressed]}>
                <View style={styles.topicCopy}>
                  <ThemedText style={[styles.number, selected && styles.selectedSecondary]}>0{index + 1}</ThemedText>
                  <ThemedText style={[styles.topicText, selected && styles.selectedText]}>{topicLabels[key]}</ThemedText>
                  <ThemedText style={[styles.description, selected && styles.selectedSecondary]}>{description}</ThemedText>
                </View>
                <ThemedText style={[styles.arrow, selected && styles.selectedSecondary]} importantForAccessibility="no">↗</ThemedText>
              </Pressable>
            );
          })}
        </View>
        <ThemedText style={styles.eyebrow}>YOUR SPARK</ThemedText>
        <View testID="spark-response" style={styles.result} accessibilityLiveRegion="polite" accessibilityState={{ busy: loading }}>
          {loading ? (
            <View style={styles.loading}>
              <ActivityIndicator color="#263C35" accessibilityLabel="Generating idea" />
              <View style={styles.flex}>
                <ThemedText style={styles.resultTitle}>Finding your next spark…</ThemedText>
                <ThemedText style={styles.copy}>{topic ? topicLabels[topic] : ''}</ThemedText>
              </View>
            </View>
          ) : error ? (
            <>
              <ThemedText style={styles.resultTitle}>{error.kind === 'empty_response' ? 'No idea came back.' : 'A little interruption.'}</ThemedText>
              <ThemedText selectable accessibilityRole="alert" style={styles.copy}>{error.message}</ThemedText>
              <Pressable testID="spark-retry" accessibilityRole="button" onPress={() => topic && void requestIdea(topic, true)} style={styles.action}>
                <ThemedText style={styles.actionText}>Retry</ThemedText>
              </Pressable>
            </>
          ) : current ? (
            <>
              <ThemedText style={styles.resultTitle}>One idea to move you forward.</ThemedText>
              <ThemedText testID="spark-idea" selectable style={styles.idea}>{current.idea}</ThemedText>
              <View style={styles.actions}>
                {!saveState && <Pressable testID="spark-add" accessibilityRole="button" disabled={busySaving} onPress={() => setChoosingThread(value => !value)} accessibilityState={{ expanded: choosingThread, disabled: busySaving }} style={styles.action}>
                  <ThemedText style={styles.actionText}>＋ Add to thread</ThemedText>
                </Pressable>}
                <Pressable testID="spark-regenerate" accessibilityRole="button" accessibilityLabel="Give me another one" disabled={busySaving} onPress={() => topic && void requestIdea(topic)} style={styles.secondaryAction}>
                  <ThemedText style={styles.secondaryActionText}>↻ Regenerate</ThemedText>
                </Pressable>
              </View>
              {saveState ? <ThemedText accessibilityLiveRegion="polite" style={styles.copy}>{saveState}</ThemedText> : null}
              {choosingThread && (
                <View style={styles.threadChoices}>
                  <ThemedText style={styles.copy}>Save this idea as a task in:</ThemedText>
                  {threads.map(thread => (
                    <Pressable key={thread.id} accessibilityRole="button" disabled={busySaving} onPress={() => void addToThread(thread)} style={styles.threadChoice}>
                      <ThemedText style={styles.secondaryActionText}>{thread.name}</ThemedText>
                    </Pressable>
                  ))}
                  <Pressable accessibilityRole="button" disabled={busySaving} onPress={() => router.push({ pathname: '/create', params: { sparkIdea: current.idea } })} style={styles.threadChoice}>
                    <ThemedText style={styles.secondaryActionText}>＋ Create a new thread</ThemedText>
                  </Pressable>
                  {busySaving && <ActivityIndicator color="#263C35" accessibilityLabel="Saving task" />}
                </View>
              )}
            </>
          ) : (
            <>
              <ThemedText style={styles.resultTitle}>A fresh perspective starts here.</ThemedText>
              <ThemedText style={styles.copy}>Choose a question above to generate an idea. Your recent threads and progress help give it direction.</ThemedText>
            </>
          )}
          {saveError ? <ThemedText selectable accessibilityRole="alert" style={styles.copy}>{saveError}</ThemedText> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FCFCF9' },
  content: { paddingHorizontal: 24, paddingBottom: 24, gap: 16 },
  back: { color: '#263C35', fontSize: 18, fontWeight: '600', paddingVertical: 10, alignSelf: 'flex-start', minHeight: 44 },
  hero: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingTop: 12 },
  heroCopy: { flex: 1, gap: 6 },
  eyebrow: { color: '#718477', fontSize: 10, lineHeight: 16, letterSpacing: 2.2, fontWeight: '700' },
  title: { color: '#1D2D25', fontSize: 48, lineHeight: 54, letterSpacing: -2, fontWeight: '700' },
  mark: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E4EBDD' },
  markText: { color: '#355B47', fontSize: 48, lineHeight: 58 },
  intro: { color: '#6D7B70', fontSize: 16, lineHeight: 23 },
  categories: { gap: 12, paddingTop: 6, paddingBottom: 6 },
  topic: { backgroundColor: '#F0F0E9', paddingHorizontal: 18, paddingVertical: 16, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 10, borderCurve: 'continuous' },
  topicCopy: { flex: 1, gap: 2 },
  number: { color: '#7B8D7E', fontSize: 10, lineHeight: 16, letterSpacing: 2, fontWeight: '700' },
  topicText: { color: '#263C35', fontSize: 18, lineHeight: 25, fontWeight: '700' },
  description: { color: '#718477', fontSize: 13, lineHeight: 19 },
  arrow: { color: '#4B6B56', fontSize: 26, lineHeight: 32 },
  selected: { backgroundColor: '#263C35' },
  selectedText: { color: '#FCFCF9' },
  selectedSecondary: { color: '#C3D4C5' },
  pressed: { opacity: 0.8 },
  result: { backgroundColor: '#EAF0E5', padding: 18, borderRadius: 20, gap: 14, borderCurve: 'continuous' },
  resultTitle: { color: '#263C35', fontSize: 20, lineHeight: 27, fontWeight: '700' },
  idea: { color: '#3D5646', fontSize: 16, lineHeight: 25 },
  copy: { color: '#62776A', fontSize: 15, lineHeight: 23 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  action: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#263C35', borderRadius: 12 },
  actionText: { color: '#FCFCF9', fontSize: 14, lineHeight: 21, fontWeight: '600' },
  secondaryAction: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 10 },
  secondaryActionText: { color: '#42654E', fontSize: 14, lineHeight: 21, fontWeight: '600' },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  threadChoices: { gap: 8 },
  threadChoice: { padding: 12, minHeight: 44, borderWidth: 1, borderColor: '#CCD8C8', borderRadius: 10 },
});
