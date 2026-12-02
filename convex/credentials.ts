import { action } from './_generated/server';
import { internal } from './_generated/api';
import { v } from 'convex/values';
// Crypto randomness belongs in actions, never deterministic mutations.
function secret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
}
export const issueDevice = action({ args: {}, handler: async (ctx): Promise<{ device: string } | { error: string; retryAfter: number }> => {
  const device = secret();
  const result = await ctx.runMutation(internal.workspaces.registerDevice, { device });
  return result.ok ? { device } : { error: 'rate_limit', retryAfter: result.retryAfter };
}});
export const create = action({ args: { device: v.string() }, handler: async (ctx, { device }): Promise<{ workspaceId: string } | { error: string; retryAfter: number }> => {
  const workspaceId = secret();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  // 32-character alphabet, unbiased low five bits from cryptographic bytes.
  const inviteCode = Array.from(crypto.getRandomValues(new Uint8Array(10)), n => alphabet[n & 31]).join('');
  const result = await ctx.runMutation(internal.workspaces.create, { device, workspaceId, inviteCode });
  return result.ok ? { workspaceId } : { error: result.error, retryAfter: result.retryAfter };
}});

export const join = action({ args: { device: v.string(), code: v.string() }, handler: async (ctx, { device, code }): Promise<{ workspaceId: string } | { error: string; retryAfter: number }> => {
  const workspaceId = secret();
  const result = await ctx.runMutation(internal.workspaces.exchange, { device, code, workspaceId });
  return 'ok' in result ? { workspaceId } : result;
}});
