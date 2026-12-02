import { internalMutation, mutation, query } from './_generated/server';
import { components, internal } from './_generated/api';
import { v, ConvexError } from 'convex/values';
import { RateLimiter, MINUTE } from '@convex-dev/rate-limiter';
import { digest, findWorkspace, requireWorkspace } from './security';
const limits = new RateLimiter(components.rateLimiter, {
  issuance: { kind: 'token bucket', rate: 20, period: MINUTE, capacity: 20 },
  creation: { kind: 'token bucket', rate: 20, period: MINUTE, capacity: 20 },
  invites: { kind: 'token bucket', rate: 60, period: MINUTE, capacity: 60 },
  device: { kind: 'token bucket', rate: 5, period: MINUTE, capacity: 5 },
});
export const registerDevice = internalMutation({ args: { device: v.string() }, handler: async (ctx, { device }) => {
  const result = await limits.limit(ctx, 'issuance');
  if (!result.ok) return { ok: false as const, retryAfter: result.retryAfter };
  await ctx.db.insert('devices', { secretHash: await digest(device) });
  return { ok: true as const };
}});
export const create = internalMutation({ args: { device: v.string(), workspaceId: v.string(), inviteCode: v.string() }, handler: async (ctx, args) => {
  const budget = await limits.limit(ctx, 'creation');
  if (!budget.ok) return { ok: false as const, error: 'rate_limit', retryAfter: budget.retryAfter };
  const hash = await digest(args.device);
  const device = await ctx.db.query('devices').withIndex('secret', q => q.eq('secretHash', hash)).unique();
  if (!device) return { ok: false as const, error: 'device', retryAfter: 0 };
  const collision = await ctx.db.query('workspaces').withIndex('invite', q => q.eq('inviteCode', args.inviteCode)).unique();
  if (collision) return { ok: false as const, error: 'retry', retryAfter: 0 };
  await ctx.db.insert('workspaces', { secretHash: await digest(args.workspaceId), inviteCode: args.inviteCode });
  return { ok: true as const };
}});
// No public code lookup query: all attempts consume persisted global and device budgets.
// The secret is returned only by this credential exchange (and creation).
// Store encrypted capability material separately from normal public snapshot data.
export const exchange = internalMutation({ args: { device: v.string(), code: v.string(), workspaceId: v.string() }, handler: async (ctx, { device, code, workspaceId }) => {
  const global = await limits.limit(ctx, 'invites');
  if (!global.ok) return { error: 'rate_limit', retryAfter: global.retryAfter };
  const hash = await digest(device);
  const registered = await ctx.db.query('devices').withIndex('secret', q => q.eq('secretHash', hash)).unique();
  if (!registered) return { error: 'device', retryAfter: 0 };
  const perDevice = await limits.limit(ctx, 'device', { key: registered._id });
  if (!perDevice.ok) return { error: 'rate_limit', retryAfter: perDevice.retryAfter };
  if (!/^[A-HJ-NP-Z2-9]{10}$/.test(code)) return { error: 'invalid_code', retryAfter: 0 };
  const workspace = await ctx.db.query('workspaces').withIndex('invite', q => q.eq('inviteCode', code)).unique();
  if (!workspace) return { error: 'invalid_code', retryAfter: 0 };
  // A successful exchange grants a new independent bearer capability for this workspace.
  await ctx.db.insert('capabilities', { secretHash: await digest(workspaceId), workspace: workspace._id });
  return { ok: true as const };
}});
export const snapshot = query({ args: { workspaceId: v.string() }, handler: async (ctx, { workspaceId }) => {
  const workspace = await findWorkspace(ctx, workspaceId);
  if (!workspace) return null;
  const threads = await ctx.db.query('threads').withIndex('workspace', q => q.eq('workspace', workspace._id)).collect();
  const threadIds = new Set(threads.map(t => t._id));
  const tasks = await ctx.db.query('tasks').withIndex('workspace', q => q.eq('workspace', workspace._id)).collect();
  const sessions = await ctx.db.query('sessions').withIndex('workspace', q => q.eq('workspace', workspace._id)).collect();
  return {
    inviteCode: workspace.inviteCode,
    threads: threads.sort((a, b) => b.activity - a.activity).map(t => {
      const checklist = tasks.filter(task => task.thread === t._id);
      const latest = sessions.filter(s => s.thread === t._id).at(-1);
      const completed_count = checklist.filter(task => task.completed).length;
      return { id: t._id, name: t.name, next_step: latest?.next_step ?? null, task_count: checklist.length, completed_count, completed: Number(checklist.length > 0 && completed_count === checklist.length) };
    }),
    tasks: tasks.filter(t => threadIds.has(t.thread)).map(t => ({ id: t._id, threadId: t.thread, title: t.title, completed: Number(t.completed) })),
    sessions: sessions.filter(s => threadIds.has(s.thread)).map(s => ({ id: s._id, threadId: s.thread, accomplished: s.accomplished, blocker: s.blocker, next_step: s.next_step })),
  };
}});
export const remove = mutation({ args: { workspaceId: v.string() }, handler: async (ctx, { workspaceId }) => {
  const workspace = await requireWorkspace(ctx, workspaceId);
  await ctx.db.delete(workspace._id);
  await ctx.scheduler.runAfter(0, internal.workspaces.cleanup, { workspace: workspace._id });
}});
export const cleanup = internalMutation({ args: { workspace: v.id('workspaces') }, handler: async (ctx, { workspace }) => {
  if (await ctx.db.get(workspace)) throw new ConvexError('Workspace still active');
  for (const table of ['tasks', 'sessions', 'threads', 'capabilities'] as const) {
    const rows = await ctx.db.query(table).withIndex('workspace', q => q.eq('workspace', workspace)).take(100);
    for (const row of rows) await ctx.db.delete(row._id);
    if (rows.length === 100) {
      await ctx.scheduler.runAfter(0, internal.workspaces.cleanup, { workspace });
      return;
    }
  }
}});
