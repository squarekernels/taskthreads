This app is a local-first personal continuity app that remembers where I left off across my projects and learning activities. Instead of managing endless to-do lists, it helps me capture my progress and resume work without losing context.

This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

- When a step needs a check on the phone, stop and ask me to do it, and say exactly what to look for.
- Do not start a simulator or emulator unless I ask.
- Do not start the dev server (`npx expo start`) unless I ask, because I run it myself in my own terminal so I can scan the QR code.
- Commit after each plan step whose checks pass.

## Conventions

When adding or revising a plan in `docs/plans/`, update the feature summary below and link to the plan. Each plan tracks its implementation status and acceptance checks.

## Planned features

### Shared Convex workspaces

- Accountless shared workspaces replace active SQLite persistence without importing or deleting legacy local data. Secret membership persists in AsyncStorage; limited invite exchange enables reactive collaboration. Preserve checklist progress, local-action confetti and the existing visual language. [Shared workspaces plan](docs/plans/005-shared-workspaces.md)


### Thread capture and resume

- Create a thread with a nonblank name for a project or learning activity.
- Record a session with three prompts. Accomplishments and blockers are optional. A next step is required. Each successful save appends a session and returns to the thread. A failed save preserves the form contents.
- Show threads by recent activity. Each row previews the latest next step or shows “No sessions yet”. Opening a thread shows its full latest session with the next step first.
- Persist threads and all saved sessions in on-device SQLite across app restarts. Confirm deletion by naming the thread, then delete it and its sessions together. [Thread plan](docs/plans/001-thread.md)

### Checklist momentum and celebration

- Mark a thread complete on Home only when its checklist has at least one task and every task is checked. Derive the row indicator and sphere counts from the same SQLite result.
- Weight threads equally. Use the unrounded completed/total fraction for percentage and spring the liquid to 0.01 + 0.99 × fraction. With zero threads the fraction is zero. Announce “2 of 3 threads completed” using the actual counts.
- Celebrate only when a committed task tick brings all threads to completion. Adding, deleting, restoring, recording sessions, and changes of date never trigger a burst. This replaces the session-based trigger in the original confetti plan.
- Coordinate screen-wide Skia confetti and the momentum sphere’s bubbles on one 2.4-second timeline. Animate forest, sage, and warm cream flecks with Reanimated, varying their size, rotation, and sideways drift. Navigating back during the burst shows only the time remaining.
- Keep taps, scrolling, navigation, and accessibility focus available throughout. Skip confetti with Reduce Motion enabled. Stop on backgrounding or a change to Reduce Motion, and release animation resources on completion or unmount. [Daily momentum confetti plan](docs/plans/002-daily-momentum-confetti.md)

### Thread task checklist

- Add, rename, tick, untick, and delete tasks on thread detail. Keep tasks in creation order, confirm deletion by title, and show the saved count, including “0 of 0 completed”.
- Use a checked indicator, strikethrough, and slightly dimmed text for completed tasks. Play one subtle native haptic after a successful tick. Unticking is silent.
- Persist each thread’s checklist in the existing local SQLite database. Checklist completion drives home momentum independently of work sessions. [Thread task checklist plan](docs/plans/003-thread-task-checklist.md)

### Spark

- Open Spark from Home and choose “What should I learn next?”, “What should I build?” or “How can I work smarter?”. All three categories and generated responses scroll within the safe area. Retry preserves the failed request; regeneration stays on the selected topic. Save an idea as a task in an existing or new thread.
- Use the fixed-topic server API and keep all provider configuration server-side. The generator calls the configured OpenAI-compatible LLM using server-only environment variables and bounded recent thread, task and session context. Show distinct configuration, provider, empty-response and network errors; never substitute sample ideas. Follow the verification and production Hosting steps in the [Spark plan](docs/plans/004-spark.md).

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

Never run `eas env:pull`, because it replaces `.env.local` and removes the Convex settings.

## Deploying

The production API runs at [https://taskthreads.expo.app](https://taskthreads.expo.app). Deploy by exporting only the API routes and uploading that export to Expo Hosting. Hosting runs the routes at the production URL and supplies environment variables from the EAS `production` environment.

```bash
npx expo export --platform web --api-only
eas deploy --prod --environment production
```

Never deploy the app's web side for now; deploy only the API routes.

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
