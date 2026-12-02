# Shared workspace requirement audit

Date: 2026-12-02. Implementation is awaiting mandatory physical-phone acceptance. PASS below names its evidence; it does not imply a phone end-to-end check. No known failing automated check. Plan: [005](005-shared-workspaces.md).

## Automated checks

- PASS — `npx vitest run`: 7 Convex mock-backend tests. Covers empty bootstrap, distinct capability exchange, workspace and parent isolation, malformed/failed invite consumption, device and global limits, credential issuance limits, task-derived completion, no-op/untick behavior, session ordering, deletion/code invalidation and multi-batch cleanup of 205 tasks and sessions without touching another workspace.
- PASS — Node regression suite: 19 tests across Spark provider/client/context, legacy SQLite helpers, tilt and shader. SQLite checks cover retained historical logic, not the active Convex path.
- PASS — `npx tsc --noEmit` and `npx expo lint`.
- PASS — iOS and Android exports bundled the application successfully, without starting a development server or simulator.
- PASS — `git diff --check`.

## Live backend checks

`scripts/check-convex-live.mjs` uses the configured development backend through separate Convex WebSocket clients. It creates fresh disposable workspaces, never uses an existing workspace credential, and removes its test workspaces afterward. It logs only outcomes.

- PASS — Two independent clients automatically received thread creation/rename/delete, task add/rename/delete, tick/untick, recorded sessions and derived thread completion, without polling or refresh.
- PASS — A third workspace stayed empty and its cross-workspace tick/rename attempts were rejected.
- PASS — A brand-new client reused the saved capability and read the same workspace. This proves server credential persistence, not AsyncStorage or app restart behavior.
- PASS — Failed invite attempts triggered the live per-device limit.
- PASS — `node scripts/check-convex-live.mjs --global-only` verified the singleton invite limit with rotating unregistered device values. The probe allows for token refill during round trips. It can briefly exhaust the development invite budget; wait a minute before manual join checks.
- PASS — Workspace deletion notified the second client with a null snapshot and invalidated the old invite.
- NOT VERIFIED — Physical app automatic bootstrap after that deletion; the backend signal is verified.

## Prompt requirement checklist

| Requirement | Status | Evidence / remaining check |
| --- | --- | --- |
| Plan, schema, technical/security decisions before implementation | PASS | Plan 005 and dated decision were written before feature code |
| Inspect AGENTS, structure, storage, data model | PASS | Direct screen SQLite reads, schema migrations, old plans/decisions inspected |
| Official Convex and matching Expo docs | PASS | SDK 58 references, runtime/client/limiter/test documentation linked in plan |
| No sign-in; 256-bit cryptographically random workspace secret | PASS | Server action uses Web Crypto; live issuance/exchange works |
| First launch without membership creates workspace | NOT VERIFIED | Implemented; first physical app launch pending |
| Persist secret in AsyncStorage on creation and join | NOT VERIFIED | Implemented; actual device storage/relaunch pending |
| Start EMPTY; no automatic import | PASS | Live empty-workspace assertion; active screens never open SQLite |
| Preserve legacy local threads/tasks/sessions | PASS | No database delete/import/migration; old SQLite dependency/helpers remain |
| Convex source of truth for all thread/task/session fields | PASS | All active screens use shared provider; live CRUD/session checks |
| Unique short invite code stored per workspace | PASS | 10-character random code; indexed transactional collision rejection |
| View/copy invite in Settings | NOT VERIFIED | Implemented accessible copy control; native clipboard phone check pending |
| Another device joins without account and sees same data | PASS | Independent live client exchanged code and received changes; phone flow pending |
| Per-device Convex rate limiter | PASS | Server-issued credential, persisted component limit; automated and live checks |
| Global limit independent of client device ID | PASS | Automated and live singleton budget checks with rotated values |
| Automatic synchronization without manual refresh | PASS | Two independent live WebSocket clients; phone UI subscription integration pending |
| Thread create/edit/delete | PASS | Live changes arrived on the other client |
| Task add/edit/delete and tick/untick | PASS | Live changes arrived on the other client |
| Work sessions/accomplishments/blockers/next steps | PASS | Backend preserves fields; latest next step arrived remotely; phone form pending |
| Thread completion only from a nonempty all-checked checklist | PASS | Backend tests and live completion updates; no separate completion column |
| Overall progress completed / total, zero fraction when empty | PASS | Shared snapshot and existing progressCounts; unrounded spring input retained |
| Sphere reacts through existing shader/spring | NOT VERIFIED | Connected to reactive counts; shader tests/export pass; native rendering pending |
| Preserve tilt, accessibility and Reduce Motion | NOT VERIFIED | Existing components/hooks retained; tilt/shader automated checks pass; phone check pending |
| Confetti only for local successful tick reaching 100% | NOT VERIFIED | Atomic decision tested; only local tick publishes; actual remote silence/local effect pending |
| No confetti on open/join/remote sync | NOT VERIFIED | No subscription/bootstrap publishing path; physical checks pending |
| Workspace secret required and verified for reads/writes | PASS | All public data operations use capability resolver; snapshot null only when missing |
| Every accessed child belongs to that workspace and parent | PASS | Scoped snapshot and explicit ownership guards; cross-workspace/parent tests |
| Secret never exposed through ordinary responses/logs/UI | PASS | Normal snapshot omits secrets/hashes/parent workspace IDs; logging disabled; only creation/join returns a fresh credential over TLS |
| No public workspace/data enumeration | PASS | No unscoped public query; code lookup internal and rate limited |
| Accountless security limitations documented | PASS | Plan, decision and Settings warn of equal authority, deletion and unencrypted storage |
| Settings current counts/invite/join/leave/delete | NOT VERIFIED | Implemented using forest/sage/cream reference; physical visual/scroll checks pending |
| Leaving forgets local membership only and creates empty workspace | NOT VERIFIED | Implemented; phone flow pending |
| Confirm before joining away from current workspace | NOT VERIFIED | Native confirmation implemented; cancel/switch phone check pending |
| Destructive confirmation explains all-device permanent deletion | NOT VERIFIED | Explicit message implemented; native dialog phone check pending |
| Delete workspace and associated data; invalidate code | PASS | Live access invalidation and code rejection; automated multi-batch physical cleanup |
| Deleting device forgets membership | NOT VERIFIED | Implemented reset with retry on storage/network failure; phone check pending |
| Other devices automatically create empty workspace after deletion | NOT VERIFIED | Null signal live-verified; app handler implemented; physical app check pending |
| Explain any workspace member can delete all data | PASS | Explicit warning in Settings, confirmation, plan and decision |
| Do not start convex dev / Expo dev server / simulator | PASS | None started; exports use a finite bundling process only |
| Add exact eas env:pull prohibition to AGENTS | PASS | Added requested instruction |
| Preserve LLM variables, Spark API, Hosting and unrelated work | PASS | No edits to env files/server API/Hosting config; existing user app.json/branding changes left unstaged; Spark regression tests pass |
| Keep design language and SDK | PASS | SDK remains ~58.1.0; screenshot palette/card structure used; phone visual fidelity unverified |
| Loading/connection/error/retry; no false sync success | NOT VERIFIED | Explicit states and server-acknowledged writes implemented; disconnect/failure phone check pending |
| Preserve drafts on failed save | NOT VERIFIED | Forms clear only after success; physical offline/retry check pending |
| Run tests, lint, typecheck; distinguish test scopes | PASS | Commands and scopes listed above |
| Real two-device/app-instance verification | NOT VERIFIED | Live independent backend clients verified; physical app instances still pending |
| Persist across actual app launches | NOT VERIFIED | Requires phone force-quit/reopen check |
| Existing Spark and other app flows on device | NOT VERIFIED | Automated provider/client tests pass; actual generate/save/navigation pending |
| Report blockers honestly | PASS | Mandatory phone verification pending; feature is not declared complete |

The creation/invite exchange functions are credential issuance, so they necessarily return a fresh secret only to that caller. Private cleanup functions operate on already-invalidated workspace/parent references and are not callable by clients; normal public data functions always require the secret. Deletion immediately removes access and the code, then permanently purges associated records in bounded scheduled batches.

## Phone acceptance checklist — user action required

Use two physical devices with your own Expo and Convex development processes. No simulator or extra server is needed. Do these with disposable data, because the deletion check permanently removes its shared workspace.

1. Open the app on both devices. First workspace must be empty despite legacy SQLite data. In Settings, copy A's invite code; join from B. Cancel once and verify B stays in its old workspace, then confirm. Settings counts and code must match.
2. On A create a thread and add two tasks. On B watch both appear automatically; rename the thread and a task. A must update without refresh. Tick/untick across devices and verify counts, row indicator and sphere fraction match. Add an empty second thread and verify it prevents 100%.
3. Record a session on B with accomplishments, blockers and a next step. A must show the correct latest session and preview. Save another session with optional fields blank; earlier sessions stay stored. Delete one task/thread and verify only its own data disappears on both devices.
4. Force quit and reopen both apps. Membership, code, tasks and sessions must persist. Use a separate unjoined workspace to confirm it never shows these records.
5. Leave one unchecked task as the final blocker to workspace completion. Tick it on A. A alone should celebrate; B must update to 100% quietly. Reopen at 100% and join from another device: neither should celebrate. Untick/tick on B: B alone celebrates. Verify tilt and spring behavior; repeat with Reduce Motion enabled and confirm no confetti. Check VoiceOver/TalkBack announces actual counts and controls, and large text can reach every Settings action.
6. Disconnect A. Its status must say disconnected; saving must not report success. Draft session/task text must remain on failure. Reconnect and retry; B must receive exactly the successful saved change. If connection drops during an in-flight request, wait for the explicit server confirmation; never treat pending as saved.
7. Open Spark, try all topics, regenerate/retry, and save an idea to existing and newly created threads. The task must appear on the other device; API provider configuration stays unchanged.
8. On B leave the workspace: A keeps shared data and B receives a new empty workspace. Rejoin with A's retained code. In Settings cancel deletion once; data must remain. Then confirm deletion. Both devices must get new empty workspaces and the old invite must fail. Confirm the dialog explicitly states permanent deletion for every connected device.

## Remaining blockers

Physical-phone acceptance has not been performed. Native AsyncStorage/clipboard compatibility, restart persistence, screenshot fidelity, connection/draft handling, haptics/confetti/tilt/Reduce Motion and automatic post-deletion app recovery cannot be claimed from backend tests or bundling. No production deployment was performed. Large-workspace snapshot pagination is a future scale concern, documented in plan 005.
