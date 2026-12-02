/// <reference types="vite/client" />
import { convexTest } from 'convex-test';
import rateLimiter from '@convex-dev/rate-limiter/test';
import { describe, it, expect } from 'vitest';
import schema from './schema';
import { api } from './_generated/api';
const modules = import.meta.glob('./**/*.ts');
function setup() {
  const t = convexTest(schema, modules);
  rateLimiter.register(t);
  return t;
}
async function create(t: ReturnType<typeof setup>) {
  const device = await t.action(api.credentials.issueDevice, {});
  if (!('device' in device)) throw Error('issuance failed');
  const result = await t.action(api.credentials.create, device);
  if (!('workspaceId' in result)) throw Error('creation failed');
  return { ...device, ...result };
}
describe('workspace capabilities', () => {
  it('starts empty, joins by code with independent capability, keeps secrets out of snapshots', async () => {
    const t = setup(); const a = await create(t);
    expect(a.workspaceId).toMatch(/^[a-f0-9]{64}$/);
    const first = await t.query(api.workspaces.snapshot, { workspaceId: a.workspaceId });
    expect(first?.threads).toEqual([]);
    expect(JSON.stringify(first)).not.toContain(a.workspaceId);
    const joined = await t.action(api.credentials.join, { device: a.device, code: first!.inviteCode });
    if (!('workspaceId' in joined)) throw Error('join failed');
    expect(joined.workspaceId).not.toBe(a.workspaceId);
    await t.mutation(api.data.createThread, { workspaceId: joined.workspaceId, name: 'Shared' });
    expect((await t.query(api.workspaces.snapshot, { workspaceId: a.workspaceId }))?.threads[0].name).toBe('Shared');
  });
  it('rejects workspace and cross-parent access, preserves sessions and scopes deletion', async () => {
    const t = setup(); const a = await create(t); const b = await create(t);
    const threadId = await t.mutation(api.data.createThread, { workspaceId: a.workspaceId, name: 'A' });
    await expect(t.mutation(api.data.renameThread, { workspaceId: b.workspaceId, threadId, name: 'stolen' })).rejects.toThrow();
    await expect(t.mutation(api.data.recordSession, { workspaceId: b.workspaceId, threadId, accomplished: '', blocker: '', nextStep: 'stolen' })).rejects.toThrow();
    await expect(t.mutation(api.data.createThread, { workspaceId: 'a'.repeat(64), name: 'bad' })).rejects.toThrow();
    await t.mutation(api.data.saveTask, { workspaceId: a.workspaceId, threadId, title: 'task' });
    const taskId = (await t.query(api.workspaces.snapshot, { workspaceId: a.workspaceId }))!.tasks[0].id;
    await expect(t.mutation(api.data.tick, { workspaceId: b.workspaceId, taskId, completed: true })).rejects.toThrow();
    await expect(t.mutation(api.data.deleteTask, { workspaceId: b.workspaceId, taskId })).rejects.toThrow();
    const second = await t.mutation(api.data.createThread, { workspaceId: a.workspaceId, name: 'second' });
    await expect(t.mutation(api.data.saveTask, { workspaceId: a.workspaceId, threadId: second, taskId, title: 'bad parent' })).rejects.toThrow();
    for (const nextStep of ['first', 'latest']) await t.mutation(api.data.recordSession, { workspaceId: a.workspaceId, threadId, accomplished: '', blocker: '', nextStep });
    expect((await t.query(api.workspaces.snapshot, { workspaceId: a.workspaceId }))!.threads.find(x => x.id === threadId)?.next_step).toBe('latest');
    await t.mutation(api.data.deleteThread, { workspaceId: a.workspaceId, threadId });
    const result = await t.query(api.workspaces.snapshot, { workspaceId: a.workspaceId });
    expect(result?.threads).toHaveLength(1); expect(result?.tasks).toEqual([]); expect(result?.sessions).toEqual([]);
  });
  it('derives completion and celebrates only changed tick to all complete', async () => {
    const t = setup(); const a = await create(t);
    const threadId = await t.mutation(api.data.createThread, { workspaceId: a.workspaceId, name: 'A' });
    expect((await t.query(api.workspaces.snapshot, { workspaceId: a.workspaceId }))!.threads[0].completed).toBe(0);
    await t.mutation(api.data.saveTask, { workspaceId: a.workspaceId, threadId, title: 'task' });
    const taskId = (await t.query(api.workspaces.snapshot, { workspaceId: a.workspaceId }))!.tasks[0].id;
    expect(await t.mutation(api.data.tick, { workspaceId: a.workspaceId, taskId, completed: true })).toEqual({ changed: true, celebrate: true });
    expect(await t.mutation(api.data.tick, { workspaceId: a.workspaceId, taskId, completed: true })).toEqual({ changed: false, celebrate: false });
    expect(await t.mutation(api.data.tick, { workspaceId: a.workspaceId, taskId, completed: false })).toEqual({ changed: true, celebrate: false });
    await t.mutation(api.data.createThread, { workspaceId: a.workspaceId, name: 'Empty' });
    expect((await t.mutation(api.data.tick, { workspaceId: a.workspaceId, taskId, completed: true })).celebrate).toBe(false);
  });
  it('consumes failed attempts and enforces per-device and global limits across devices', async () => {
    const t = setup(); const a = await create(t);
    for (let i = 0; i < 5; i++) expect(await t.action(api.credentials.join, { device: a.device, code: 'invalid' })).toMatchObject({ error: 'invalid_code' });
    expect(await t.action(api.credentials.join, { device: a.device, code: 'invalid' })).toMatchObject({ error: 'rate_limit' });
    // Even bogus/rotated device credentials consume the global budget.
    for (let i = 0; i < 54; i++) await t.action(api.credentials.join, { device: `forged-${i}`, code: 'invalid' });
    expect(await t.action(api.credentials.join, { device: 'another', code: 'invalid' })).toMatchObject({ error: 'rate_limit' });
  });
  it('invalidates all capabilities and invite on deletion and cleans associated data', async () => {
    const t = setup(); const a = await create(t);
    const first = (await t.query(api.workspaces.snapshot, { workspaceId: a.workspaceId }))!;
    const b = await t.action(api.credentials.join, { device: a.device, code: first.inviteCode });
    if (!('workspaceId' in b)) throw Error('join failed');
    await t.mutation(api.data.createThread, { workspaceId: a.workspaceId, name: 'delete', suggestion: 'task' });
    await t.mutation(api.workspaces.remove, { workspaceId: b.workspaceId });
    expect(await t.query(api.workspaces.snapshot, { workspaceId: a.workspaceId })).toBeNull();
    expect(await t.action(api.credentials.join, { device: a.device, code: first.inviteCode })).toMatchObject({ error: 'invalid_code' });
    await t.finishAllScheduledFunctions(() => {});
    await t.run(async ctx => {
      for (const table of ['threads', 'tasks', 'sessions', 'capabilities'] as const) expect(await ctx.db.query(table).collect()).toEqual([]);
    });
  });
  it('bounds server-issued device credential rotation', async () => {
    const t = setup();
    for (let i = 0; i < 20; i++) expect(await t.action(api.credentials.issueDevice, {})).toHaveProperty('device');
    expect(await t.action(api.credentials.issueDevice, {})).toMatchObject({ error: 'rate_limit' });
  });
  it('cleans more than one deletion batch without touching another workspace', async () => {
    const t = setup(); const a = await create(t); const b = await create(t);
    const threadId = await t.mutation(api.data.createThread, { workspaceId: a.workspaceId, name: 'Many' });
    await t.mutation(api.data.createThread, { workspaceId: b.workspaceId, name: 'Keep', suggestion: 'Keep task' });
    await t.run(async ctx => {
      const thread = await ctx.db.get(threadId);
      for (let i = 0; i < 205; i++) {
        await ctx.db.insert('tasks', { workspace: thread!.workspace, thread: threadId, title: `Task ${i}`, completed: false });
        await ctx.db.insert('sessions', { workspace: thread!.workspace, thread: threadId, accomplished: '', blocker: '', next_step: `Next ${i}` });
      }
    });
    await t.mutation(api.workspaces.remove, { workspaceId: a.workspaceId });
    await t.finishAllScheduledFunctions(() => {});
    const kept = await t.query(api.workspaces.snapshot, { workspaceId: b.workspaceId });
    expect(kept?.tasks).toHaveLength(1); expect(kept?.threads).toHaveLength(1);
    await t.run(async ctx => { expect(await ctx.db.query('tasks').collect()).toHaveLength(1); expect(await ctx.db.query('sessions').collect()).toEqual([]); });
  });

});
