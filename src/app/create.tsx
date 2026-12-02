import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

export default function CreateThreadScreen() {
  const db = useSQLiteContext();
  const { sparkIdea } = useLocalSearchParams<{ sparkIdea?: string }>();
  const suggestion = typeof sparkIdea === 'string' ? sparkIdea.slice(0, 1200) : '';
  const [name, setName] = useState(suggestion.slice(0, 80));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  async function createThread() {
    if (savingRef.current) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Give this thread a name to continue.');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      let threadId = 0;
      await db.withExclusiveTransactionAsync(async txn => {
        const result = await txn.runAsync('INSERT INTO threads (name) VALUES (?)', trimmedName);
        threadId = result.lastInsertRowId;
        if (suggestion) await txn.runAsync('INSERT INTO tasks (thread_id, title) VALUES (?, ?)', threadId, suggestion);
      });
      router.replace(`/thread/${threadId}`);
    } catch {
      setError('Could not save this thread. Please try again.');
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <ThemedView style={styles.page}>
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <View style={styles.form}>
          <ThemedText style={styles.eyebrow} themeColor="textSecondary">A PLACE TO RETURN TO</ThemedText>
          <ThemedText type="subtitle" style={styles.title}>What are you working on?</ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.copy}>Name a project, a skill, or anything you want to keep moving.</ThemedText>
          <ThemedText accessibilityRole="text" style={styles.label}>Thread name</ThemedText>
          <TextInput
            accessibilityLabel="Thread name"
            autoFocus
            autoCapitalize="sentences"
            returnKeyType="done"
            onSubmitEditing={() => { void createThread(); }}
            value={name}
            onChangeText={(value) => { setName(value); setError(''); }}
            placeholder="e.g. Learn piano"
            placeholderTextColor="#89938A"
            style={styles.input}
          />
          {error ? <ThemedText accessibilityRole="alert" style={styles.error}>{error}</ThemedText> : null}
        </View>
        <Pressable accessibilityRole="button" disabled={saving} onPress={() => { void createThread(); }} style={[styles.button, saving && styles.disabled]}>
          <ThemedText style={styles.buttonText}>{saving ? 'Creating…' : 'Create thread'}</ThemedText>
          <ThemedText style={styles.buttonArrow}>↗</ThemedText>
        </Pressable>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24, justifyContent: 'space-between' },
  form: { paddingTop: 34 },
  eyebrow: { fontSize: 10, letterSpacing: 1.8, fontWeight: '700', marginBottom: 16 },
  title: { fontSize: 30, lineHeight: 36, letterSpacing: -0.8, fontWeight: '600', maxWidth: 300 },
  copy: { fontSize: 15, lineHeight: 23, marginTop: 12, marginBottom: 34 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 9 },
  input: { borderWidth: 1, borderColor: '#D8DCD5', borderRadius: 12, paddingHorizontal: 15, paddingVertical: 15, fontSize: 16, color: '#202B25', backgroundColor: '#FAFAF7' },
  error: { color: '#A94336', fontSize: 13, marginTop: 9 },
  button: { minHeight: 58, borderRadius: 14, paddingHorizontal: 18, backgroundColor: '#263C35', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  disabled: { opacity: 0.65 },
  buttonText: { color: '#F5F3ED', fontSize: 15, fontWeight: '600' },
  buttonArrow: { color: '#D8E4D5', fontSize: 20 },
});
