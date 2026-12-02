import { Link } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useWorkspace, WorkspaceNotice } from '@/data/workspace';

export default function SettingsScreen() {
  const workspace = useWorkspace();
  const { snapshot, connected } = workspace;
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const guard = useRef(false);
  async function perform(action: () => Promise<unknown>, success = '') {
    if (guard.current) return;
    guard.current = true; setBusy(true); setMessage('');
    try { await action(); setMessage(success); }
    catch (error) { setMessage(error instanceof WorkspaceNotice ? error.message : 'Could not complete this action. Check your connection and retry.'); }
    finally { guard.current = false; setBusy(false); }
  }
  function confirmJoin() {
    Alert.alert('Switch workspace?', 'This device will leave its current workspace. Its shared data will remain available to other devices. Keep the current invite code if you want to return.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Join workspace', onPress: () => void perform(() => workspace.join(code)) },
    ]);
  }
  function confirmLeave() {
    Alert.alert('Leave workspace?', 'Only this device will disconnect. Shared data stays available to other devices. Keep the invite code to return. A new empty workspace will be created.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Leave', onPress: () => void perform(workspace.leave) },
    ]);
  }
  function confirmDelete() {
    Alert.alert('Delete workspace data?', 'All threads, tasks and sessions will be permanently deleted for EVERY connected device. The invite code will stop working. Any device with workspace access can delete this shared data. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete for everyone', style: 'destructive', onPress: () => void perform(workspace.remove) },
    ]);
  }
  return <SafeAreaView style={styles.page}>
    <KeyboardAvoidingView style={styles.page} behavior={process.env.EXPO_OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Link href="/" dismissTo style={styles.back}>‹  Threads</Link>
        <View style={styles.heading}><View><Text style={styles.eyebrow}>YOUR SPACE</Text><Text style={styles.title}>Settings</Text></View><View style={styles.mark}><Text style={styles.gear}>⚙</Text></View></View>
        <Text style={styles.copy}>Make Thread yours. Keep your work connected.</Text>
        <View style={styles.hero}>
          <Text style={[styles.eyebrow, styles.heroMuted]}>YOUR WORKSPACE</Text>
          <Text style={styles.heroTitle}>Personal workspace.</Text>
          <Text accessibilityLiveRegion="polite" style={styles.heroMuted}>{connected ? '● Connected · Live updates enabled' : '○ Disconnected · Data may be out of date'}</Text>
          <View style={styles.stats}>
            {[['Threads', snapshot.threads.length], ['Tasks', snapshot.tasks.length], ['Sessions', snapshot.sessions.length]].map(([label, count]) => <View key={label} style={styles.stat}><Text style={styles.number}>{count}</Text><Text style={styles.heroMuted}>{label}</Text></View>)}
          </View>
        </View>
        <Text style={styles.eyebrow}>SHARING & SYNC</Text>
        <View style={styles.invite}>
          <Text style={styles.cardTitle}>Invite another device.</Text>
          <Text style={styles.copy}>Use this code to access your workspace on another device.</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Copy invite code" disabled={busy} onPress={() => void perform(() => Clipboard.setStringAsync(snapshot.inviteCode, { android: { isSensitive: true } }), 'Invite code copied.')} style={styles.codeRow}>
            <Text selectable style={styles.code}>{snapshot.inviteCode}</Text><Text style={styles.copyIcon}>▢</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={busy} style={styles.button} onPress={() => void perform(() => Share.share({ message: `Join my TaskThreads workspace with invite code ${snapshot.inviteCode}` }))}><Text style={styles.buttonText}>Share invite code</Text></Pressable>
          <Text style={styles.small}>Anyone with this code can access, change and delete all workspace data.</Text>
        </View>
        <View style={styles.card}>
          <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ expanded: joining }} onPress={() => setJoining(v => !v)}><Text style={styles.cardTitle}>Join a workspace.  ↗</Text><Text style={styles.copy}>Already have an invite code? Connect to an existing workspace.</Text></Pressable>
          {joining && <View style={styles.joinForm}>
            <Text style={styles.cardTitle}>Invite code</Text>
            <TextInput accessibilityLabel="Workspace invite code" autoCapitalize="characters" autoCorrect={false} maxLength={10} editable={!busy} value={code} onChangeText={setCode} style={styles.input} placeholder="Enter 10-character code" placeholderTextColor="#718074" />
            <Pressable accessibilityRole="button" disabled={busy || !code.trim()} style={styles.button} onPress={confirmJoin}><Text style={styles.buttonText}>{busy ? 'Awaiting server…' : 'Join workspace'}</Text></Pressable>
          </View>}
        </View>
        <Text style={styles.eyebrow}>MANAGE DATA</Text>
        <View style={styles.card}>
          <Pressable accessibilityRole="button" disabled={busy} onPress={confirmLeave} style={styles.row}><Text style={styles.cardTitle}>Leave workspace  ↪</Text><Text style={styles.copy}>Disconnect only this device.</Text></Pressable>
          <View style={styles.divider} />
          <Pressable accessibilityRole="button" disabled={busy} onPress={confirmDelete} style={styles.row}><Text style={styles.danger}>Delete workspace data  ×</Text><Text style={styles.copy}>Permanently delete data for all devices.</Text></Pressable>
        </View>
        {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
        {busy ? <Text accessibilityLiveRegion="polite" style={styles.copy}>Waiting for confirmation. Keep this screen open.</Text> : null}
        <Text style={styles.small}>No accounts or owners. Every connected device has equal access, including permanent deletion. Keep your invite code private. Workspace access is stored unencrypted on this device.</Text>
        <View style={styles.footer}><Text style={styles.cardTitle}>Thread.</Text><Text style={styles.small}>One step at a time.</Text><Text style={styles.small}>Version 1.0.0</Text></View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FAFAF7' }, content: { paddingHorizontal: 20, paddingBottom: 28, gap: 14 },
  back: { color: '#263C35', fontSize: 15, paddingVertical: 12 }, heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18 },
  eyebrow: { color: '#718777', fontSize: 10, letterSpacing: 2.6, marginTop: 4 }, title: { color: '#1D3C32', fontSize: 25, fontWeight: '600', marginTop: 8 },
  mark: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E1EADB' }, gear: { color: '#456C55', fontSize: 24 },
  copy: { color: '#718777', fontSize: 13, lineHeight: 21, marginTop: 6 }, hero: { borderRadius: 18, backgroundColor: '#1D3C32', padding: 16, gap: 12 },
  heroTitle: { color: '#FAFAF7', fontSize: 18, fontWeight: '600' }, heroMuted: { color: '#BECEBF', fontSize: 12, lineHeight: 18 },
  stats: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#728678', paddingTop: 16, flexDirection: 'row' }, stat: { flex: 1, gap: 6 }, number: { color: '#FAFAF7', fontSize: 22 },
  invite: { borderRadius: 18, backgroundColor: '#E6EEE1', padding: 16, gap: 10 }, cardTitle: { color: '#263C35', fontSize: 16, fontWeight: '600' },
  codeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: 10, backgroundColor: '#FAFAF7', padding: 14, minHeight: 48 },
  code: { color: '#456C55', letterSpacing: 2, fontSize: 16, fontWeight: '700', flexShrink: 1 }, copyIcon: { color: '#456C55', fontSize: 20 },
  button: { minHeight: 48, borderRadius: 10, backgroundColor: '#1D3C32', alignItems: 'center', justifyContent: 'center', padding: 12 }, buttonText: { color: '#FAFAF7', fontSize: 14, fontWeight: '600' },
  small: { color: '#718777', fontSize: 12, lineHeight: 19 }, card: { borderRadius: 18, backgroundColor: '#EFEEE8', padding: 16 }, joinForm: { gap: 12, marginTop: 18 },
  input: { color: '#263C35', borderColor: '#B8C6B5', borderWidth: 1, padding: 14, borderRadius: 10, fontSize: 16, backgroundColor: '#FAFAF7' },
  row: { paddingVertical: 4, minHeight: 48 }, divider: { height: StyleSheet.hairlineWidth, backgroundColor: '#CCD5C7', marginVertical: 14 }, danger: { color: '#B43D32', fontSize: 15 },
  message: { color: '#456C55', fontSize: 14, lineHeight: 22 }, footer: { alignItems: 'center', gap: 6, marginTop: 10 },
});
