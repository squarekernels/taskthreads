import { internalMutation, mutation } from './_generated/server';
import { internal } from './_generated/api';
import { v, ConvexError } from 'convex/values';
import { requireWorkspace, requireThread, text } from './security';
const workspaceArg = { workspaceId: v.string() };
export const createThread = mutation({ args: { ...workspaceArg, name: v.string(), suggestion: v.optional(v.string()) }, handler: async (ctx, args) => {
  const workspace = await requireWorkspace(ctx, args.workspaceId);
  const id = await ctx.db.insert('threads', { workspace: workspace._id, name: text(args.name, 160), activity: Date.now() });
  if (args.suggestion) await ctx.db.insert('tasks', { workspace: workspace._id, thread: id, title: text(args.suggestion), completed: false });
  return id;
}});
export const renameThread = mutation({ args: { ...workspaceArg, threadId: v.id('threads'), name: v.string() }, handler: async (ctx, args) => {
  const workspace = await requireWorkspace(ctx, args.workspaceId);
  await requireThread(ctx, workspace._id, args.threadId);
  await ctx.db.patch(args.threadId, { name: text(args.name, 160) });
}});
export const deleteThread = mutation({ args: { ...workspaceArg, threadId: v.id('threads') }, handler: async (ctx, args) => {
  const workspace = await requireWorkspace(ctx, args.workspaceId);
  await requireThread(ctx, workspace._id, args.threadId);
  await ctx.db.delete(args.threadId);
  await ctx.scheduler.runAfter(0, internal.data.cleanupThread, { workspace: workspace._id, threadId: args.threadId });
}});
export const saveTask = mutation({ args: { ...workspaceArg, threadId: v.id('threads'), taskId: v.optional(v.id('tasks')), title: v.string() }, handler: async (ctx, args) => {
  const workspace = await requireWorkspace(ctx, args.workspaceId);
  await requireThread(ctx, workspace._id, args.threadId);
  const title = text(args.title);
  if (args.taskId) {
    const task = await ctx.db.get(args.taskId);
    if (!task || task.workspace !== workspace._id || task.thread !== args.threadId) throw new ConvexError('Task unavailable');
    await ctx.db.patch(task._id, { title });
  } else await ctx.db.insert('tasks', { workspace: workspace._id, thread: args.threadId, title, completed: false });
}});
export const deleteTask = mutation({ args: { ...workspaceArg, taskId: v.id('tasks') }, handler: async (ctx, args) => {
  const workspace = await requireWorkspace(ctx, args.workspaceId);
  const task = await ctx.db.get(args.taskId);
  if (!task || task.workspace !== workspace._id) throw new ConvexError('Task unavailable');
  await requireThread(ctx, workspace._id, task.thread);
  await ctx.db.delete(task._id);
}});
export const tick = mutation({ args: { ...workspaceArg, taskId: v.id('tasks'), completed: v.boolean() }, handler: async (ctx, args) => {
  const workspace = await requireWorkspace(ctx, args.workspaceId);
  const task = await ctx.db.get(args.taskId);
  if (!task || task.workspace !== workspace._id) throw new ConvexError('Task unavailable');
  await requireThread(ctx, workspace._id, task.thread);
  if (task.completed === args.completed) return { changed: false, celebrate: false };
  await ctx.db.patch(task._id, { completed: args.completed });
  let celebrate = false;
  if (args.completed) {
    const threads = await ctx.db.query('threads').withIndex('workspace', q => q.eq('workspace', workspace._id)).collect();
    const tasks = await ctx.db.query('tasks').withIndex('workspace', q => q.eq('workspace', workspace._id)).collect();
    celebrate = threads.length > 0 && threads.every(t => {
      const checklist = tasks.filter(item => item.thread === t._id);
      return checklist.length > 0 && checklist.every(item => item.completed);
    });
  }
  return { changed: true, celebrate };
}});
export const recordSession = mutation({ args: { ...workspaceArg, threadId: v.id('threads'), accomplished: v.string(), blocker: v.string(), nextStep: v.string() }, handler: async (ctx, args) => {
  const workspace = await requireWorkspace(ctx, args.workspaceId);
  await requireThread(ctx, workspace._id, args.threadId);
  if (args.accomplished.length > 20000 || args.blocker.length > 20000) throw new ConvexError('Notes too long');
  await ctx.db.insert('sessions', { workspace: workspace._id, thread: args.threadId, accomplished: args.accomplished.trim(), blocker: args.blocker.trim(), next_step: text(args.nextStep, 20000) });
  await ctx.db.patch(args.threadId, { activity: Date.now() });
}});

// Private bounded cleanup for a parent already removed by an authorized mutation.
export const cleanupThread = internalMutation({ args: { workspace: v.id('workspaces'), threadId: v.id('threads') }, handler: async (ctx, { workspace, threadId }) => {
  if (await ctx.db.get(threadId)) throw new ConvexError('Thread still active');
  for (const table of ['tasks', 'sessions'] as const) {
    const rows = await ctx.db.query(table).withIndex('thread', q => q.eq('thread', threadId)).take(100);
    for (const row of rows) {
      if (row.workspace !== workspace) throw new ConvexError('Ownership mismatch');
      await ctx.db.delete(row._id);
    }
    if (rows.length === 100) {
      await ctx.scheduler.runAfter(0, internal.data.cleanupThread, { workspace, threadId });
      return;
    }
  }
}});
