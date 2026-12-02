# Accountless capability workspaces with Convex

Date: 2026-12-02
Plan: [Shared workspaces](../plans/005-shared-workspaces.md)

## Decision

Replace active SQLite persistence with Convex subscriptions. Preserve the old SQLite file without importing it. This supersedes the active storage choices in thread-storage and task-checklist-storage under explicit user authorization. Retain checklist-derived completion and the existing presentation/animation behavior.

Use a 256-bit cryptographic secret as workspace capability, persisted in AsyncStorage as requested, with only its SHA-256 digest indexed in Convex. An internal document ID is never sufficient authorization. Return secrets only at creation/invite exchange; never in snapshots. Every child access checks workspace and parent ownership. No public enumeration.

Use server-issued installation capabilities and the Convex rate-limiter component for per-installation and global invite budgets. Credential issuance is globally limited too. Invalid attempts return typed results to commit consumption. No accountless scheme guarantees stable physical-device identity; global throttling remains essential. Ten-character codes balance entry convenience and 50-bit search space.

Use one reactive snapshot for consistent checklist counts/progress and an atomic mutation result for local-only celebration. Invalidate deleted workspace/code immediately, then perform bounded internal cleanup so large deletion cannot exceed one mutation's limits.

## Options considered

- SQLite plus bidirectional sync: rejected because user requests Convex as source of truth, and two authorities add conflicts and migration complexity.
- Accounts/roles or device attestation: rejected because the requested experience has no sign-in and must run in Expo Go. No false claim of hardware identity is made.
- Client-chosen device ID alone: rejected because attackers can rotate it freely. Server-issued credentials plus global issuance/join budgets constrain rotation.
- IP headers accepted from clients: rejected because ordinary Convex calls do not provide a trusted client IP, and client-supplied headers can be forged.
- Six-character invite: rejected for its smaller brute-force space. Unthrottled short-code lookup is not exposed.
- SecureStore instead of AsyncStorage: stronger at rest, but contradicts explicit requested persistence. Document unencrypted storage rather than silently substituting.
- Separate completion flags: rejected because they can diverge from task checklists.

## Limitations

Every holder has equal authority including permanent deletion. There is no per-device revocation, ownership, recovery or durable offline writes. Invite code disclosure grants full access. AsyncStorage and clipboard are device-readable. Platform operational logs may contain function arguments; restrict dashboard access and never intentionally log credentials. This is suitable for trusted personal devices, not confidential multi-tenant collaboration requiring identity or audit guarantees.

Sources: [Convex React](https://docs.convex.dev/client/react/overview), [rate limiter](https://www.convex.dev/components/rate-limiter), [Expo SDK 58 AsyncStorage](https://docs.expo.dev/versions/v58.0.0/sdk/async-storage/).
