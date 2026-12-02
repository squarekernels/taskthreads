import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';
export default defineSchema({
  workspaces: defineTable({ secretHash: v.string(), inviteCode: v.string() })
    .index('secret', ['secretHash']).index('invite', ['inviteCode']),
  capabilities: defineTable({ secretHash: v.string(), workspace: v.id('workspaces') }).index('secret', ['secretHash']).index('workspace', ['workspace']),
  devices: defineTable({ secretHash: v.string() }).index('secret', ['secretHash']),
  threads: defineTable({ workspace: v.id('workspaces'), name: v.string(), activity: v.number() }).index('workspace', ['workspace']),
  tasks: defineTable({ workspace: v.id('workspaces'), thread: v.id('threads'), title: v.string(), completed: v.boolean() })
    .index('workspace', ['workspace']).index('thread', ['thread']),
  sessions: defineTable({ workspace: v.id('workspaces'), thread: v.id('threads'), accomplished: v.string(), blocker: v.string(), next_step: v.string() })
    .index('workspace', ['workspace']).index('thread', ['thread']),
});
