import { ConvexError } from 'convex/values';
import type { QueryCtx } from './_generated/server';
import type { Id } from './_generated/dataModel';
export async function digest(secret: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
}
export async function findWorkspace(ctx: QueryCtx, secret: string) {
  if (!/^[a-f0-9]{64}$/.test(secret)) return null;
  const hash = await digest(secret);
  const root = await ctx.db.query('workspaces').withIndex('secret', q => q.eq('secretHash', hash)).unique();
  if (root) return root;
  const capability = await ctx.db.query('capabilities').withIndex('secret', q => q.eq('secretHash', hash)).unique();
  return capability ? ctx.db.get(capability.workspace) : null;
}

export async function requireWorkspace(ctx: QueryCtx, secret: string) {
  const workspace = await findWorkspace(ctx, secret);
  if (!workspace) throw new ConvexError('Workspace unavailable');
  return workspace;
}
export async function requireThread(ctx: QueryCtx, workspace: Id<'workspaces'>, id: Id<'threads'>) {
  const thread = await ctx.db.get(id);
  if (!thread || thread.workspace !== workspace) throw new ConvexError('Thread unavailable');
  return thread;
}
export function text(value: string, max = 1200) {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) throw new ConvexError('Text is blank or too long');
  return trimmed;
}
