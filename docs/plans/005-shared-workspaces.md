# 005 Shared workspaces without accounts

Status: in progress

## Done when

Two independent phones join using the short code and see thread, task and session changes automatically. Relaunch preserves membership. Isolation, rate limits and deletion pass backend checks. Only a successful local tick reaching 100% celebrates. Settings follows the supplied forest, sage and cream reference. Physical-phone verification is mandatory and pending until the user reports results.

## Transition

Start the first Convex workspace EMPTY. Never automatically import local threads, tasks or sessions. Remove SQLite from active screen reads/writes but retain its package, database and historical helpers without opening, migrating or deleting the old database. This explicitly supersedes the active SQLite decisions in 001 and 003, as authorized by this request. Preserve LLM environment variables, Spark API routes, Hosting origin, app branding, SDK 58 and unrelated user edits. Never run another Convex dev process, Expo server, simulator or `eas env:pull`.

## Database schema

- workspaces: SHA-256 digest of a 256-bit server-generated secret workspace ID, unique short invite code, created time. Index secret digest and invite code; never return the database row publicly.
- capabilities: hashed join-issued bearer credential and workspace reference. Index digest and workspace; deleted along with workspace data.
- devices: digest of a server-generated 256-bit installation credential. Its issuance is globally rate limited. This is a bearer credential, not physical device attestation.
- threads: workspace document reference, name and last-activity timestamp. Index workspace.
- tasks: workspace and thread references, title and boolean completion. Index workspace and thread; creation order is Convex creation order.
- sessions: workspace and thread references, accomplished, blocker, next step. Index workspace and thread; append only, latest by creation order.
- rate limiter component owns its internal state. No stored thread completion or aggregate progress counters.

## Security and technical decisions

See [capability and synchronization decision](../decisions/2026-12-02-shared-workspaces.md). Public workspace operations require the secret and validate existence and ownership. Missing snapshot returns null only, enabling automatic replacement. Creation and invite exchange are unavoidable credential-issuance exceptions: only these return a secret, to the requesting device over TLS. Existing credentials must never occur in normal query results, interface, links, analytics or logs. Store digest server-side; AsyncStorage is unencrypted per the explicit requirement.

Server generates credentials in a cryptographic action, then persists through internal mutations. Short invite code uses 10 random unambiguous base32 characters (50 bits), unique via indexed transactional collision check. Join limits: global 60/minute and server-issued credential 5/minute, bounded bursts; issuance global 20/minute. Invalid attempts RETURN typed failures rather than throwing, so consumed limiter tokens commit. Rotating credentials cannot bypass the global limit. This is abuse resistance, not DDoS protection or stable hardware identity. No account owner, roles, audit attribution, recovery, individual revocation or protection against an authorized device deleting everything. Anyone possessing the secret OR invite code can access/change/delete all shared data. Losing both loses access. Public functions must never list workspaces.

Reactive snapshot produces the list, latest sessions, tasks, counts and progress from one transaction. Convex serializable task mutation returns `changed` and `celebrate` only when an actual false-to-true tick reaches all-complete. Only the caller publishes a transient celebration event. Subscription updates never celebrate. Existing sphere shader, springs, tilt and Reduce Motion remain intact.

Deletion invalidates the workspace and code atomically, and schedules bounded internal cleanup batches for associated documents (avoids Convex transaction limits). No data is publicly reachable after invalidation; cleanup is eventual. All connected clients observe null, forget membership and bootstrap an empty workspace. Leaving forgets only this device's secret. Switching confirms before invite exchange and replaces persisted membership only on success. Reset navigation and screen state on membership changes.

Disconnected content is labeled as potentially stale; writes are rejected while disconnected, pending writes explicitly say awaiting server confirmation. No optimistic success or local data fallback. Loading, configuration, query failure, storage failure and retry states are explicit. Queries reconnect automatically; saves preserve drafts on failure.

## Steps and acceptance checks

- [x] 1. Record plan/decisions and environment guard; implement schema, private ownership helpers, server issuance, scoped CRUD, atomic completion decision, limiter and bounded deletion. Automated Convex tests: isolation, guessed IDs, invalid-input attempts consume limits, global limit across credentials, completion/no-op/untick, empty state, full cleanup and code invalidation. Run lint/typecheck, commit after checks pass.
- [x] 2. Replace active SQLite access with persisted workspace bootstrap and reactive Convex data. Adapt Home, detail, create/session and Spark save/context; add thread rename. Retain drafts and server acknowledgment, mark disconnection. Feed snapshot counts into existing sphere. Automated checks plus lint/typecheck; commit after checks pass.
- [x] 3. Add screenshot-consistent safe-area Settings: current counts, connection status, copy/share code, confirmed join, leave and destructive delete. Confirm warnings explain every device loses all data and any member can delete. Automated checks, lint/typecheck; commit after checks pass.
- [ ] 4. STOP for user phone checks. On two devices verify shared CRUD/ticks/sessions, persistence after force quit, isolation from a third workspace, offline drafts and reconnect, local-only confetti, reduce motion/tilt/accessibility, Spark generate/save, canceled confirmations, leave, and deletion recovery. Test wrong invite throttling. Do not claim real synchronization until observed. Record each prompt requirement PASS/FAIL/NOT VERIFIED and remaining blockers. Commit verification after checks pass.

## Research

- [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/), [AsyncStorage](https://docs.expo.dev/versions/v58.0.0/sdk/async-storage/) and [Clipboard](https://docs.expo.dev/versions/v58.0.0/sdk/clipboard/): compatible native modules, persistent unencrypted membership, copy support.
- [Convex React](https://docs.convex.dev/client/react/overview): reactive subscriptions and connection state; [runtime](https://docs.convex.dev/functions/runtimes): server crypto support.
- [Rate limiter component](https://www.convex.dev/components/rate-limiter): transactional limits roll back on errors; return failure results after consuming a token.
- [convex-test](https://docs.convex.dev/testing/convex-test): automated backend simulation is distinct from deployed end-to-end verification.

## Risks and open verification

Public issuance can be abused and a global budget permits denial of service; step 1 bounds it. Short codes reduce secrecy compared with the long capability; step 1 throttles attempts. AsyncStorage is not encrypted; device compromise exposes access. Network is required for initial access and writes; step 2 reports that honestly. Snapshot size is appropriate for this personal app; large workspaces will require pagination before exceeding Convex query limits. Phone/Expo Go module compatibility and deployment remain unverified until step 4. Existing dev process must generate Convex bindings and push functions; never start it here.

Step 1 evidence: five convex-test backend cases pass (mock runtime, not live synchronization); TypeScript and Expo lint pass. Workspace deletion invalidates all alias capabilities; cleanup removes them.

Step 2 evidence: reactive provider and all active screens use Convex; 7 backend tests and 19 regression checks pass; live independent WebSocket clients verify CRUD, ticks, latest-session updates, isolation, persisted server capability reuse and deletion notification. TypeScript, lint and iOS bundle export pass. AsyncStorage and physical app restart remain step 4 checks.

Step 3 evidence: Settings compiles for iOS and Android; TypeScript and lint pass. All dialogs, copy/share controls and states are implemented. Native UI/clipboard/confirmation acceptance remains explicitly pending step 4. [Requirement audit and phone checks](005-shared-workspaces-verification.md).

Live global budget verification also passes against rotated unregistered device values. Both platform exports pass. Remaining work is the physical-phone acceptance checklist; plan remains in progress.
