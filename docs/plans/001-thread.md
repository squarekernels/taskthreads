# TaskThreads v1 — Thread

Status: planned

## Done when

On your phone, create “Learn piano” and “Website”. Save two sessions for piano and one for the website. Fully close Expo Go, reopen the same project, and read each thread’s own latest session. Delete piano, reopen the project again, and confirm the website and its session are still there.

## Experience

Threads is the home screen. Each row shows the thread name and the next step from its latest session, with recent activity first. A new thread shows “No sessions yet”. Tap a row to read the full latest session, with “What should I do next?” first. “Record session” opens a form with three multiline fields in capture order: “What did I accomplish?”, “Where did I get stuck?”, and “What should I do next?”. Save returns to the thread.

Use a single native navigation stack, system typography, light and dark appearance, and visible form labels. Creation needs just a name. Deletion lives on the thread detail screen and requires confirmation naming the thread and its sessions. All reads and writes are local to this one user.

## Project and research

The existing npm project uses Expo ~58.1.0, Expo Router, and starter tabs in src/app/. Keep SDK 58. Expo lists SQLite as bundled in Expo Go on mobile and documents persistence across restarts. The first phone check verifies the store-installed client on your device. [SDK 58 SQLite](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/) · [SDK 58 Router stack](https://docs.expo.dev/versions/v58.0.0/sdk/router/stack/)

## Implementation steps

At each step run lint and typecheck. For each phone check, pause and ask you to run your dev server and verify the named behavior in Expo Go. Commit the step after its checks pass.

- [ ] 1. Deliver durable thread creation. Install expo-sqlite with Expo’s version resolver, initialize a versioned database, and replace starter navigation with the Threads list, a name form, and the empty thread detail. Keep storage outside src/app/. Phone check: dismiss creation, reject a blank name, then create “Learn piano”. Fully quit and reopen the same project. Its name and empty-session state must survive.
- [ ] 2. Record and resume. Append one session per successful save. Keep the form open with its contents if saving fails. Show the latest next step on the home row and all recorded fields on detail. Phone check: create “Website”, save distinct notes to both threads, then save a second piano session with the blocker blank. Reopen and verify both previews and detail screens. Check that a long next step is readable in full and that Save is reachable with the keyboard open. Storage check: verify both piano session rows remain after reopening the database.
- [ ] 3. Delete a thread. Enable foreign-key enforcement on opening the database and remove the thread and its sessions atomically. Phone check: cancel deletion and confirm both threads remain. Confirm deletion of piano, reopen, and check the website session is intact. Delete the final thread and verify the empty list offers creation. Storage check: verify the deleted thread leaves zero associated sessions.

## Decisions and assumptions

- [Store threads and sessions in SQLite](../decisions/2026-12-02-thread-storage.md)
- [Capture and resume flow](../decisions/2026-12-02-capture-and-resume.md)

Step 1 verifies device compatibility and persistence before session work starts. Step 2 verifies the proposed field requirements and newest-session selection. Step 3 verifies the destructive action is scoped to the selected thread.

The baseline typecheck reports a ref mismatch in the starter web tabs at src/components/app-tabs.web.tsx line 38. Resolve it when replacing starter navigation in step 1. Expo lint also needs initial ESLint setup in that step.
