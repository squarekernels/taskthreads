import { Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { isIdea, topicLabels, type Idea, type Topic } from '@/utils/spark';

export default function SparkScreen() {
  const active = useRef<AbortController | null>(null);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [ideas, setIdeas] = useState<Partial<Record<Topic, Idea>>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const current = topic && ideas[topic];

  useEffect(() => () => {
    active.current?.abort();
    active.current = null;
  }, []);

  async function requestIdea(next: Topic) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const timeout = setTimeout(() => controller.abort(), 20_000);
    setTopic(next);
    setLoading(true);
    setError('');
    try {
      const previous = ideas[next];
      const response = await fetch('/api/ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: next, cursor: previous?.cursor }),
        signal: controller.signal,
      });
      if (response.status === 429) {
        if (active.current === controller) setError('Spark is taking a breather. Try again in a minute.');
        return;
      }
      if (!response.ok) throw new Error();
      const data: unknown = await response.json();
      if (!isIdea(data) || data.idea.trim() === previous?.idea.trim()) throw new Error();
      if (active.current === controller) setIdeas(old => ({ ...old, [next]: data }));
    } catch {
      if (active.current === controller) setError('Couldn’t get an idea. Check your connection and try again.');
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) {
        active.current = null;
        setLoading(false);
      }
    }
  }

  return (
    <ThemedView style={styles.page}>
      <Stack.Screen options={{ title: 'Spark' }} />
      <SafeAreaView edges={['bottom']} style={styles.page}>
        <ScrollView contentContainerStyle={styles.content}>
          {(Object.keys(topicLabels) as Topic[]).map(key => (
            <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: topic === key, disabled: loading }}
              disabled={loading} onPress={() => void requestIdea(key)}
              style={({ pressed }) => [styles.topic, topic === key && styles.selected, pressed && styles.pressed]}>
              <ThemedText style={[styles.topicText, topic === key && styles.selectedText]}>{topicLabels[key]}</ThemedText>
            </Pressable>
          ))}
          {topic && (
            <View style={styles.result}>
              {loading ? (
                <View style={styles.loading} accessibilityLiveRegion="polite">
                  <ActivityIndicator color="#718074" />
                  <ThemedText themeColor="textSecondary">Finding an idea…</ThemedText>
                </View>
              ) : error ? (
                <>
                  <ThemedText accessibilityRole="alert">{error}</ThemedText>
                  <Pressable accessibilityRole="button" onPress={() => void requestIdea(topic)} style={styles.action}>
                    <ThemedText style={styles.actionText}>Retry</ThemedText>
                  </Pressable>
                </>
              ) : current && (
                <>
                  <ThemedText accessibilityLiveRegion="polite" style={styles.idea}>{current.idea}</ThemedText>
                  <Pressable accessibilityRole="button" onPress={() => void requestIdea(topic)} style={styles.action}>
                    <ThemedText style={styles.actionText}>Give me another one</ThemedText>
                  </Pressable>
                </>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: 24, gap: 12 },
  topic: { backgroundColor: '#F3F2EC', paddingHorizontal: 18, paddingVertical: 18, borderRadius: 16 },
  topicText: { color: '#263C35', fontSize: 17, fontWeight: '600' },
  selected: { backgroundColor: '#263C35' },
  selectedText: { color: '#F5F3ED' },
  pressed: { opacity: 0.8 },
  result: { marginTop: 16, gap: 16 },
  idea: { fontSize: 19, lineHeight: 29 },
  action: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, backgroundColor: '#DBE5D8', borderRadius: 14 },
  actionText: { color: '#263C35', fontSize: 15, fontWeight: '600' },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
