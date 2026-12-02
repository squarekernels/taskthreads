import { Link, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { saveSession } from '@/utils/daily-celebration';

export default function RecordSessionScreen() {
  const { threadId } = useLocalSearchParams<{ threadId: string }>();
  const db = useSQLiteContext();
  const [accomplished, setAccomplished] = useState('');
  const [blocker, setBlocker] = useState('');
  const [nextStep, setNextStep] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  async function submit() {
    if (savingRef.current) return;
    if (!nextStep.trim()) {
      setError('Add a next step to come back to.');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      await saveSession(db, { threadId: Number(threadId), accomplished: accomplished.trim(), blocker: blocker.trim(), nextStep: nextStep.trim() });
      router.dismissTo(`/thread/${threadId}`);
    } catch {
      setError('Could not save your session. Your notes are still here; try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <ThemedView style={styles.page}>
      <SafeAreaView style={styles.page}>
        <KeyboardAvoidingView style={styles.page} behavior={process.env.EXPO_OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="never" automaticallyAdjustKeyboardInsets={false}>
            <Link href={`/thread/${threadId}`} dismissTo style={styles.back}>‹ Back to thread</Link>
            <ThemedText type="title" style={styles.title}>Record session</ThemedText>
            <ThemedText themeColor="textSecondary">Leave a little context for your next visit.</ThemedText>
            <ThemedText style={styles.label}>What did you accomplish? (optional)</ThemedText>
            <TextInput accessibilityLabel="Accomplishments" multiline editable={!saving} value={accomplished} onChangeText={setAccomplished} style={styles.input} />
            <ThemedText style={styles.label}>What got in the way? (optional)</ThemedText>
            <TextInput accessibilityLabel="Blockers" multiline editable={!saving} value={blocker} onChangeText={setBlocker} style={styles.input} />
            <ThemedText style={styles.label}>What’s your next step?</ThemedText>
            <TextInput accessibilityLabel="Next step, required" multiline editable={!saving} value={nextStep} onChangeText={(value) => { setNextStep(value); setError(''); }} style={styles.input} />
            {error ? <ThemedText accessibilityRole="alert" style={styles.error}>{error}</ThemedText> : null}
          </ScrollView>
          <View style={styles.footer}>
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => { void submit(); }} style={styles.button}>
              <ThemedText style={styles.buttonText}>{saving ? 'Saving…' : 'Save session'}</ThemedText>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { paddingHorizontal: 24, paddingBottom: 24, gap: 12 },
  back: { color: '#456C55', paddingVertical: 12, fontSize: 16 },
  title: { fontSize: 32, lineHeight: 40, letterSpacing: -1 },
  label: { fontSize: 14, fontWeight: '600', marginTop: 12 },
  input: { minHeight: 88, borderWidth: 1, borderColor: '#D8DCD5', borderRadius: 14, padding: 14, textAlignVertical: 'top', backgroundColor: '#F3F2EC', color: '#1D2D25', fontSize: 16 },
  error: { color: '#A94336', fontSize: 14 },
  footer: { paddingHorizontal: 24, paddingVertical: 12 },
  button: { minHeight: 56, borderRadius: 16, backgroundColor: '#263C35', alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#FAFAF7', fontSize: 16, fontWeight: '600' },
});
