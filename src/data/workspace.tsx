import AsyncStorage from '@react-native-async-storage/async-storage';
import { ConvexProvider, ConvexReactClient, useConvexConnectionState, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Component, createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';

const WORKSPACE_KEY = 'taskthreads.workspace.v1';
const DEVICE_KEY = 'taskthreads.device.v1';
// No application logs: Convex errors may otherwise contain function arguments.
const url = process.env.EXPO_PUBLIC_CONVEX_URL;
const client = url ? new ConvexReactClient(url, { logger: false }) : null;
type Snapshot = NonNullable<FunctionReturnType<typeof api.workspaces.snapshot>>;
export type SharedTask = Snapshot['tasks'][number];
export type SharedThread = Snapshot['threads'][number];
type Context = {
  snapshot: Snapshot; connected: boolean;
  createThread(name: string, suggestion?: string): Promise<Id<'threads'>>;
  renameThread(threadId: string, name: string): Promise<void>;
  deleteThread(threadId: string): Promise<void>;
  saveTask(threadId: string, title: string, taskId?: string): Promise<void>;
  deleteTask(taskId: string): Promise<void>;
  tick(taskId: string, completed: boolean): Promise<{ changed: boolean; celebrate: boolean }>;
  recordSession(session: { threadId: string; accomplished: string; blocker: string; nextStep: string }): Promise<void>;
  join(code: string): Promise<void>; leave(): Promise<void>; remove(): Promise<void>;
};
export class WorkspaceNotice extends Error {}
const WorkspaceContext = createContext<Context | null>(null);
export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error('Workspace is not ready');
  return value;
}
function Status({ message, retry }: { message: string; retry?: () => void }) {
  return <View style={styles.status}><Text style={styles.statusText}>{message}</Text>{retry ? <Pressable accessibilityRole="button" onPress={retry} style={styles.button}><Text style={styles.buttonText}>Retry</Text></Pressable> : <ActivityIndicator color="#456C55" />}</View>;
}
class QueryBoundary extends Component<{ children: ReactNode; retry: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <Status message="Could not load your workspace. Check your connection and retry." retry={this.props.retry} /> : this.props.children; }
}
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const homeAfterSwitch = useRef(false);
  const working = useRef(false);
  const resetting = useRef(false);
  const deviceRef = useRef<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const device = useCallback(async () => {
    if (deviceRef.current) return deviceRef.current;
    const saved = await AsyncStorage.getItem(DEVICE_KEY);
    if (saved) { deviceRef.current = saved; return saved; }
    const result = await client!.action(api.credentials.issueDevice, {});
    if (!('device' in result)) throw new Error('Too many device registrations. Wait a minute and retry.');
    await AsyncStorage.setItem(DEVICE_KEY, result.device);
    deviceRef.current = result.device;
    return result.device;
  }, []);
  const bootstrap = useCallback(async (fresh = false) => {
    if (!client || working.current) return;
    working.current = true;
    resetting.current = fresh;
    await Promise.resolve();
    setError('');
    try {
      if (fresh) { await AsyncStorage.removeItem(WORKSPACE_KEY); setWorkspaceId(null); }
      const saved = await AsyncStorage.getItem(WORKSPACE_KEY);
      if (saved) { if (mounted.current) setWorkspaceId(saved); return; }
      const result = await client.action(api.credentials.create, { device: await device() });
      if (!('workspaceId' in result)) throw new Error('Workspace could not be created. Wait a minute and retry.');
      await AsyncStorage.setItem(WORKSPACE_KEY, result.workspaceId);
      if (mounted.current) setWorkspaceId(result.workspaceId);
    } catch {
      if (mounted.current) setError('Could not open or save your workspace. Check your connection and device storage, then retry.');
    } finally { working.current = false; }
  }, [device]);
  useEffect(() => { void Promise.resolve().then(() => bootstrap()); }, [bootstrap]);
  if (!client) return <Status message="Convex is not configured. Set EXPO_PUBLIC_CONVEX_URL and restart your Expo server." />;
  if (error || !workspaceId) return <Status message={error || 'Opening your workspace… An internet connection is required.'} retry={error ? () => void bootstrap(resetting.current) : undefined} />;
  return <ConvexProvider client={client}><QueryBoundary key={`${workspaceId}:${revision}`} retry={() => setRevision(n => n + 1)}><ConnectedWorkspace workspaceId={workspaceId} replace={async secret => {
    await AsyncStorage.setItem(WORKSPACE_KEY, secret);
    homeAfterSwitch.current = true;
    setWorkspaceId(secret);
  }} reset={async () => { homeAfterSwitch.current = true; await bootstrap(true); }} device={device}><NavigateAfterSwitch pending={homeAfterSwitch} />{children}</ConnectedWorkspace></QueryBoundary></ConvexProvider>;
}
function NavigateAfterSwitch({ pending }: { pending: { current: boolean } }) {
  useEffect(() => {
    if (!pending.current) return;
    const frame = requestAnimationFrame(() => { pending.current = false; router.replace('/'); });
    return () => cancelAnimationFrame(frame);
  }, [pending]);
  return null;
}
function ConnectedWorkspace({ workspaceId, replace, reset, device, children }: { workspaceId: string; replace(secret: string): Promise<void>; reset(): Promise<void>; device(): Promise<string>; children: ReactNode }) {
  const snapshot = useQuery(api.workspaces.snapshot, { workspaceId });
  const connection = useConvexConnectionState();
  const recovering = useRef(false);
  useEffect(() => {
    if (snapshot === null && !recovering.current) { recovering.current = true; void reset(); }
  }, [snapshot, reset]);
  function online() {
    if (!client!.connectionState().isWebSocketConnected) throw new Error('Disconnected. Reconnect before saving.');
  }
  if (!snapshot) return <Status message={snapshot === null ? 'This workspace was deleted. Creating a new empty workspace…' : connection.isWebSocketConnected ? 'Loading shared data…' : 'Connecting… Shared data is not available yet.'} />;
  const context: Context = {
    snapshot, connected: connection.isWebSocketConnected,
    async createThread(name, suggestion) { online(); return client!.mutation(api.data.createThread, { workspaceId, name, suggestion }); },
    async renameThread(threadId, name) { online(); await client!.mutation(api.data.renameThread, { workspaceId, threadId: threadId as Id<'threads'>, name }); },
    async deleteThread(threadId) { online(); await client!.mutation(api.data.deleteThread, { workspaceId, threadId: threadId as Id<'threads'> }); },
    async saveTask(threadId, title, taskId) { online(); await client!.mutation(api.data.saveTask, { workspaceId, threadId: threadId as Id<'threads'>, title, taskId: taskId as Id<'tasks'> | undefined }); },
    async deleteTask(taskId) { online(); await client!.mutation(api.data.deleteTask, { workspaceId, taskId: taskId as Id<'tasks'> }); },
    async tick(taskId, completed) { online(); return client!.mutation(api.data.tick, { workspaceId, taskId: taskId as Id<'tasks'>, completed }); },
    async recordSession(session) { online(); await client!.mutation(api.data.recordSession, { workspaceId, ...session, threadId: session.threadId as Id<'threads'> }); },
    async join(code) {
      online();
      const result = await client!.action(api.credentials.join, { device: await device(), code: code.trim().toUpperCase() });
      if (!('workspaceId' in result)) throw new WorkspaceNotice(result.error === 'rate_limit' ? `Too many invite attempts. Try again in ${Math.max(1, Math.ceil(result.retryAfter / 1000))} seconds.` : 'Invite code not found. Check the code and retry.');
      await replace(result.workspaceId);
    },
    async leave() { online(); await reset(); },
    async remove() { online(); await client!.mutation(api.workspaces.remove, { workspaceId }); await reset(); },
  };
  return <WorkspaceContext.Provider value={context}><View style={styles.container}>{!context.connected || connection.hasInflightRequests ? <View accessibilityLiveRegion="polite" style={styles.banner}><Text style={styles.bannerText}>{!context.connected ? 'Disconnected · showing last received data. Changes are not confirmed.' : 'Waiting for server confirmation…'}</Text></View> : null}{children}</View></WorkspaceContext.Provider>;
}
const styles = StyleSheet.create({
  container: { flex: 1 }, status: { flex: 1, backgroundColor: '#FAFAF7', padding: 28, justifyContent: 'center', gap: 20 },
  statusText: { color: '#263C35', fontSize: 17, lineHeight: 26 }, button: { padding: 16, borderRadius: 14, backgroundColor: '#263C35', alignItems: 'center' }, buttonText: { color: '#FAFAF7' },
  banner: { backgroundColor: '#E7EDE2', paddingHorizontal: 24, paddingVertical: 10 }, bannerText: { color: '#263C35', fontSize: 13 },
});
