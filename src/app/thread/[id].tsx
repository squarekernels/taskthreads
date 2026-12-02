import { Link, router, useLocalSearchParams } from 'expo-router';
import { useWorkspace, type SharedTask as Task } from '@/data/workspace';
import { useEffect, useRef, useState } from 'react';
import { AppState, Alert, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TaskProgressBar } from '@/components/task-progress-bar';

import { publishDailyCelebration } from '@/utils/daily-celebration';

export default function ThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const workspace = useWorkspace();
  const thread = workspace.snapshot.threads.find(t => t.id === id);
  const tasks = workspace.snapshot.tasks.filter(t => t.threadId === id);
  const session = workspace.snapshot.sessions.filter(s => s.threadId === id).at(-1);
  const [showCompleted, setShowCompleted] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const savingRef = useRef(false);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);

  const completedCount = tasks.filter((task) => task.completed === 1).length;

  function startAdd() {
    setEditingId('new');
    setTitle('');
    setError('');
  }

  function startEdit(task: Task) {
    setEditingId(task.id);
    setTitle(task.title);
    setError('');
  }

  async function saveTask() {
    if (savingRef.current || editingId === null) return;
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Task title can’t be blank.');
      return;
    }
    savingRef.current = true;
    setBusy(true);
    try {
      await workspace.saveTask(id, trimmed, editingId === 'new' ? undefined : editingId);
      Keyboard.dismiss();
      setEditingId(null);
      setTitle('');
      setError('');
    } catch {
      setError('Could not save this task. Your text is still here; try again.');
    } finally {
      savingRef.current = false;
      setBusy(false);
    }
  }

  async function toggleTask(task: Task) {
    if (savingRef.current) return;
    savingRef.current = true;
    setBusy(true);
    const completed = task.completed === 1 ? 0 : 1;
    try {
      const { changed, celebrate } = await workspace.tick(task.id, completed === 1);
      if (celebrate && active.current && AppState.currentState === 'active') publishDailyCelebration();
      if (changed && completed === 1) {
        try {
          if (process.env.EXPO_OS === 'android') await Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Toggle_On);
          else if (process.env.EXPO_OS === 'ios') await Haptics.selectionAsync();
        } catch (hapticError) {
          console.warn('Task completion haptics unavailable', hapticError);
        }
      }
    } catch {
      setError('Could not update this task. Please try again.');
    } finally { savingRef.current = false; setBusy(false); }
  }

  function confirmDelete(task: Task) {
    Alert.alert('Delete task?', `“${task.title}” will be removed from this thread.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { void deleteTask(task); } },
    ]);
  }

  async function deleteTask(task: Task) {
    try {
      await workspace.deleteTask(task.id);
    } catch {
      setError('Could not delete this task. Please try again.');
    }
  }

  function renderTask(task: Task) {
    return (
      <View key={task.id} style={styles.taskRow}>
        <Pressable accessibilityRole="checkbox" disabled={busy} accessibilityState={{ checked: task.completed === 1, disabled: busy }} accessibilityLabel={task.title} onPress={() => { void toggleTask(task); }} style={[styles.checkbox, task.completed === 1 && styles.checkboxChecked]}>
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
    );
  }

  return (
    <ThemedView style={styles.page}>
      <SafeAreaView style={styles.safe}>
        {/* One avoidance boundary resizes the list while reserving the full composer. */}
        <KeyboardAvoidingView style={styles.keyboard} behavior={process.env.EXPO_OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            contentInsetAdjustmentBehavior="never"
            automaticallyAdjustKeyboardInsets={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            <Link href="/" dismissTo style={styles.back}>‹  Threads</Link>
            {thread ? (
              <>
                <View style={styles.hero}>
                  <ThemedText style={styles.eyebrow} themeColor="textSecondary">YOUR THREAD</ThemedText>
                  <ThemedText type="title" style={styles.title}>{thread.name}</ThemedText>
                  <Pressable accessibilityRole="button" onPress={() => { setName(thread.name); setRenaming(true); }}><ThemedText style={styles.copy}>Rename thread</ThemedText></Pressable>
                  {renaming && <View>
                    <TextInput accessibilityLabel="Thread name" value={name} onChangeText={setName} style={styles.input} />
                    <Pressable accessibilityRole="button" disabled={busy} onPress={async () => { setBusy(true); try { await workspace.renameThread(id, name); setRenaming(false); setError(''); } catch { setError('Could not rename thread. Check the name and connection, then retry.'); } finally { setBusy(false); } }}><ThemedText>Save name</ThemedText></Pressable>
                    <Pressable accessibilityRole="button" onPress={() => setRenaming(false)}><ThemedText>Cancel</ThemedText></Pressable>
                  </View>}
                  <Pressable accessibilityRole="button" onPress={() => Alert.alert('Delete thread?', `“${thread.name}” and its tasks and sessions will be deleted for every connected device.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { try { await workspace.deleteThread(id); router.replace('/'); } catch { setError('Could not delete thread. Please try again.'); } } }])}><ThemedText style={styles.error}>Delete thread</ThemedText></Pressable>

                </View>
                {session ? (
                  <View style={styles.emptyCard}>
                    <ThemedText style={[styles.eyebrow, styles.cardLabel]}>YOUR NEXT STEP</ThemedText>
                    <ThemedText style={styles.emptyTitle}>{session.next_step}</ThemedText>
                    {session.accomplished ? <ThemedText style={styles.copy}>Accomplished: {session.accomplished}</ThemedText> : null}
                    {session.blocker ? <ThemedText style={styles.copy}>Blockers: {session.blocker}</ThemedText> : null}
                  </View>
                ) : (
                  <View style={styles.emptyCard}>
                    <View style={styles.mark}><ThemedText style={styles.markText}>✳</ThemedText></View>
                    <ThemedText type="subtitle" style={styles.emptyTitle}>A fresh start.</ThemedText>
                    <ThemedText themeColor="textSecondary" style={styles.copy}>Capture your progress and next step.</ThemedText>
                  </View>
                )}
                <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/session', params: { threadId: id } })} style={styles.button}>
                  <ThemedText style={styles.buttonText}>Record session</ThemedText>
                  <ThemedText style={styles.buttonArrow}>↗</ThemedText>
                </Pressable>
                <View style={styles.tasks}>
                  <View style={styles.tasksHeading}>
                    <View>
                      <ThemedText type="subtitle" style={styles.tasksTitle}>Tasks</ThemedText>
                    </View>
                    <ThemedText style={styles.count}>{completedCount} of {tasks.length} completed</ThemedText>
                  </View>
                  <TaskProgressBar completed={completedCount} total={tasks.length} />
                  {tasks.length > 0 && completedCount === tasks.length && (
                    <View style={styles.completionCard}>
                      <ThemedText style={styles.completionTitle}>✓ All tasks completed!</ThemedText>
                      <ThemedText style={styles.completionCopy}>Great progress. Keep it moving.</ThemedText>
                    </View>
                  )}
                  <View style={styles.activeTasks}>{tasks.filter((task) => task.completed !== 1).map(renderTask)}</View>
                  {completedCount > 0 && (
                    <>
                      <Pressable accessibilityRole="button" accessibilityState={{ expanded: showCompleted }} onPress={() => setShowCompleted((value) => !value)} style={styles.completedToggle}>
                        <ThemedText themeColor="textSecondary">Completed tasks ({completedCount})</ThemedText>
                        <ThemedText themeColor="textSecondary">{showCompleted ? '⌃' : '⌄'}</ThemedText>
                      </Pressable>
                      {showCompleted && tasks.filter((task) => task.completed === 1).map(renderTask)}
                    </>
                  )}
                  {editingId === null && (
                    <Pressable accessibilityRole="button" onPress={startAdd} style={styles.addTask}>
                      <ThemedText style={styles.addTaskPlus}>＋</ThemedText><ThemedText style={styles.addTaskText}>Add task</ThemedText>
                    </Pressable>
                  )}
                  {editingId === null && error ? <ThemedText accessibilityRole="alert" style={styles.error}>{error}</ThemedText> : null}
                </View>
              </>
            ) : <ThemedText>This thread is no longer available.</ThemedText>}
          </ScrollView>
          {thread && editingId !== null && (
            <View style={styles.composer}>
              <View style={styles.editor}>
                <ThemedText style={styles.inputLabel}>{editingId === 'new' ? 'New task' : 'Edit task'}</ThemedText>
                <TextInput accessibilityLabel="Task title" autoFocus editable={!busy} submitBehavior="submit" value={title} onChangeText={(value) => { setTitle(value); setError(''); }} placeholder="What needs to get done?" placeholderTextColor="#89938A" onSubmitEditing={() => { void saveTask(); }} returnKeyType="done" style={styles.input} />
                {error ? <ThemedText accessibilityRole="alert" style={styles.error}>{error}</ThemedText> : null}
                <View style={styles.editorActions}>
                  <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setEditingId(null); setTitle(''); setError(''); Keyboard.dismiss(); }} style={styles.cancelButton}><ThemedText style={styles.cancelText}>Cancel</ThemedText></Pressable>
                  <Pressable accessibilityRole="button" disabled={busy} onPress={() => { void saveTask(); }} style={styles.saveButton}><ThemedText style={styles.saveText}>{busy ? 'Saving…' : editingId === 'new' ? 'Add task' : 'Save'}</ThemedText></Pressable>
                </View>
              </View>
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safe: { flex: 1 },
  keyboard: { flex: 1 },
  scroll: { flex: 1 },
  composer: { flexShrink: 0, paddingHorizontal: 24, paddingVertical: 12 },
  content: { paddingHorizontal: 24, paddingBottom: 24, gap: 20 },
  hero: { paddingTop: 0 },
  eyebrow: { fontSize: 10, letterSpacing: 1.8, fontWeight: '700', marginBottom: 16 },
  cardLabel: { color: '#687A6E' },
  title: { fontSize: 40, lineHeight: 46, letterSpacing: -1.5, fontWeight: '600' },
  emptyCard: { padding: 22, borderRadius: 22, backgroundColor: '#F3F2EC' },
  mark: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#DBE5D8', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  markText: { color: '#263C35', fontSize: 19 },
  emptyTitle: { color: '#1D2D25', fontSize: 26, lineHeight: 32, letterSpacing: -0.6, fontWeight: '600', marginBottom: 10 },
  copy: { color: '#687A6E', fontSize: 14, lineHeight: 22 },
  button: { minHeight: 58, borderRadius: 14, paddingHorizontal: 18, backgroundColor: '#263C35', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  buttonText: { color: '#F5F3ED', fontSize: 15, fontWeight: '600' },
  buttonArrow: { color: '#D8E4D5', fontSize: 20 },
  back: { alignSelf: 'flex-start', color: '#456C55', paddingVertical: 12, fontSize: 18, fontWeight: '600' },
  tasks: { marginTop: 8, paddingBottom: 8 },
  tasksHeading: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 12 },
  activeTasks: { marginTop: 8 },
  completionCard: { marginTop: 18, padding: 18, borderRadius: 16, backgroundColor: '#EDF2E8', gap: 4 },
  completionTitle: { color: '#355B40', fontSize: 18, fontWeight: '600' },
  completionCopy: { color: '#607B65', fontSize: 14 },
  completedToggle: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  tasksTitle: { fontSize: 30, lineHeight: 36, letterSpacing: -0.5, fontWeight: '600' },
  count: { color: '#59685F', fontSize: 14, paddingBottom: 4 },
  taskRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#DFE2DB' },
  checkbox: { width: 24, height: 24, borderWidth: 1.5, borderColor: '#839187', borderRadius: 7, marginRight: 12, alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: '#263C35', borderColor: '#263C35' },
  checkmark: { color: '#F5F3ED', fontSize: 16, lineHeight: 20, fontWeight: '700' },
  taskText: { flex: 1, fontSize: 15, lineHeight: 22 },
  taskDone: { opacity: 0.58, textDecorationLine: 'line-through' },
  menuButton: { width: 38, height: 40, alignItems: 'center', justifyContent: 'center' },
  menuDots: { color: '#718074', fontSize: 23, lineHeight: 28, letterSpacing: 1 },
  addTask: { marginTop: 12, minHeight: 54, borderWidth: 1.5, borderColor: '#B8C9B9', borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  addTaskPlus: { color: '#263C35', fontSize: 21, marginRight: 10 },
  addTaskText: { color: '#263C35', fontSize: 14, fontWeight: '600' },
  editor: { padding: 14, borderRadius: 14, backgroundColor: '#F3F2EC' },
  inputLabel: { color: '#1D2D25', fontSize: 12, fontWeight: '600', marginBottom: 8 },
  input: { minHeight: 48, borderWidth: 1, borderColor: '#D8DCD5', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: '#202B25', backgroundColor: '#FAFAF7' },
  error: { color: '#A94336', fontSize: 12, marginTop: 8 },
  editorActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 12 },
  cancelButton: { minHeight: 40, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: '#58675E', fontSize: 13, fontWeight: '600' },
  saveButton: { minHeight: 40, paddingHorizontal: 18, borderRadius: 10, backgroundColor: '#263C35', alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#F5F3ED', fontSize: 13, fontWeight: '600' },
});
