import { Link, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

type Thread = { id: number; name: string };
type Task = { id: number; title: string; completed: number };

export default function ThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const [thread, setThread] = useState<Thread | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const completedCount = tasks.filter((task) => task.completed === 1).length;

  const loadThread = useCallback(async () => {
    const row = await db.getFirstAsync<Thread>('SELECT id, name FROM threads WHERE id = ?', Number(id));
    setThread(row ?? null);
    const rows = await db.getAllAsync<Task>('SELECT id, title, completed FROM tasks WHERE thread_id = ? ORDER BY id', Number(id));
    setTasks(rows);
  }, [db, id]);

  useFocusEffect(useCallback(() => { void loadThread(); }, [loadThread]));

  function startAdd() {
    setEditingId(-1);
    setTitle('');
    setError('');
  }

  function startEdit(task: Task) {
    setEditingId(task.id);
    setTitle(task.title);
    setError('');
  }

  async function saveTask() {
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Task title can’t be blank.');
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      if (editingId === -1) {
        await db.runAsync('INSERT INTO tasks (thread_id, title) VALUES (?, ?)', Number(id), trimmed);
      } else if (editingId !== null) {
        await db.runAsync('UPDATE tasks SET title = ? WHERE id = ? AND thread_id = ?', trimmed, editingId, Number(id));
      }
      Keyboard.dismiss();
      setEditingId(null);
      setTitle('');
      setError('');
      await loadThread();
    } catch {
      setError('Could not save this task. Your text is still here; try again.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleTask(task: Task) {
    const completed = task.completed === 1 ? 0 : 1;
    try {
      await db.runAsync('UPDATE tasks SET completed = ? WHERE id = ? AND thread_id = ?', completed, task.id, Number(id));
      await loadThread();
      if (completed === 1) {
        try {
          if (process.env.EXPO_OS === 'android') await Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Toggle_On);
          else if (process.env.EXPO_OS === 'ios') await Haptics.selectionAsync();
        } catch (hapticError) {
          console.warn('Task completion haptics unavailable', hapticError);
        }
      }
    } catch {
      setError('Could not update this task. Please try again.');
    }
  }

  function confirmDelete(task: Task) {
    Alert.alert('Delete task?', `“${task.title}” will be removed from this thread.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { void deleteTask(task); } },
    ]);
  }

  async function deleteTask(task: Task) {
    try {
      await db.runAsync('DELETE FROM tasks WHERE id = ? AND thread_id = ?', task.id, Number(id));
      await loadThread();
    } catch {
      setError('Could not delete this task. Please try again.');
    }
  }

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
            <View style={styles.tasks}>
              <View style={styles.tasksHeading}>
                <View>
                  <ThemedText style={styles.tasksLabel}>KEEP IT MOVING</ThemedText>
                  <ThemedText type="subtitle" style={styles.tasksTitle}>Tasks</ThemedText>
                </View>
                <ThemedText style={styles.count}>{completedCount} of {tasks.length} completed</ThemedText>
              </View>
              {tasks.map((task) => (
                <View key={task.id} style={styles.taskRow}>
                  <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: task.completed === 1 }} accessibilityLabel={task.title} onPress={() => { void toggleTask(task); }} style={[styles.checkbox, task.completed === 1 && styles.checkboxChecked]}>
                    {task.completed === 1 && <ThemedText style={styles.checkmark}>✓</ThemedText>}
                  </Pressable>
                  <ThemedText style={[styles.taskText, task.completed === 1 && styles.taskDone]}>{task.title}</ThemedText>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Edit or delete ${task.title}`} onPress={() => Alert.alert(task.title, undefined, [
                    { text: 'Edit', onPress: () => startEdit(task) },
                    { text: 'Delete', style: 'destructive', onPress: () => confirmDelete(task) },
                    { text: 'Cancel', style: 'cancel' },
                  ])} style={styles.menuButton}>
                    <ThemedText style={styles.menuDots}>···</ThemedText>
                  </Pressable>
                </View>
              ))}
              {editingId !== null ? (
                <View style={styles.editor}>
                  <ThemedText style={styles.inputLabel}>{editingId === -1 ? 'New task' : 'Edit task'}</ThemedText>
                  <TextInput accessibilityLabel="Task title" autoFocus value={title} onChangeText={(value) => { setTitle(value); setError(''); }} placeholder="What needs to get done?" placeholderTextColor="#89938A" onSubmitEditing={() => { void saveTask(); }} returnKeyType="done" style={styles.input} />
                  {error ? <ThemedText accessibilityRole="alert" style={styles.error}>{error}</ThemedText> : null}
                  <View style={styles.editorActions}>
                    <Pressable accessibilityRole="button" onPress={() => { setEditingId(null); setTitle(''); setError(''); Keyboard.dismiss(); }} style={styles.cancelButton}><ThemedText style={styles.cancelText}>Cancel</ThemedText></Pressable>
                    <Pressable accessibilityRole="button" disabled={busy} onPress={() => { void saveTask(); }} style={styles.saveButton}><ThemedText style={styles.saveText}>{busy ? 'Saving…' : 'Save'}</ThemedText></Pressable>
                  </View>
                </View>
              ) : (
                <Pressable accessibilityRole="button" onPress={startAdd} style={styles.addTask}>
                  <ThemedText style={styles.addTaskPlus}>＋</ThemedText><ThemedText style={styles.addTaskText}>Add task</ThemedText>
                </Pressable>
              )}
              {editingId === null && error ? <ThemedText accessibilityRole="alert" style={styles.error}>{error}</ThemedText> : null}
            </View>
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
  tasks: { marginTop: 28, paddingBottom: 20 },
  tasksHeading: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 12 },
  tasksLabel: { color: '#718074', fontSize: 9, letterSpacing: 1.6, fontWeight: '700', marginBottom: 6 },
  tasksTitle: { fontSize: 24, lineHeight: 30, letterSpacing: -0.5, fontWeight: '600' },
  count: { color: '#59685F', fontSize: 12, paddingBottom: 4 },
  taskRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#DFE2DB' },
  checkbox: { width: 24, height: 24, borderWidth: 1.5, borderColor: '#839187', borderRadius: 7, marginRight: 12, alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: '#263C35', borderColor: '#263C35' },
  checkmark: { color: '#F5F3ED', fontSize: 16, lineHeight: 20, fontWeight: '700' },
  taskText: { flex: 1, fontSize: 15, lineHeight: 22 },
  taskDone: { opacity: 0.58, textDecorationLine: 'line-through' },
  menuButton: { width: 38, height: 40, alignItems: 'center', justifyContent: 'center' },
  menuDots: { color: '#718074', fontSize: 23, lineHeight: 28, letterSpacing: 1 },
  addTask: { minHeight: 50, flexDirection: 'row', alignItems: 'center' },
  addTaskPlus: { color: '#263C35', fontSize: 21, marginRight: 10 },
  addTaskText: { color: '#263C35', fontSize: 14, fontWeight: '600' },
  editor: { marginTop: 10, padding: 14, borderRadius: 14, backgroundColor: '#F3F2EC' },
  inputLabel: { fontSize: 12, fontWeight: '600', marginBottom: 8 },
  input: { minHeight: 48, borderWidth: 1, borderColor: '#D8DCD5', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: '#202B25', backgroundColor: '#FAFAF7' },
  error: { color: '#A94336', fontSize: 12, marginTop: 8 },
  editorActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 12 },
  cancelButton: { minHeight: 40, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: '#58675E', fontSize: 13, fontWeight: '600' },
  saveButton: { minHeight: 40, paddingHorizontal: 18, borderRadius: 10, backgroundColor: '#263C35', alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#F5F3ED', fontSize: 13, fontWeight: '600' },
});
