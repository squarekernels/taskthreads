# 003 Add a task checklist to each thread

Status: complete

## Done when

On a phone, add two tasks to a thread and tick one. The header reads “1 of 2 completed”. Close and reopen the app. Both titles and their checked states persist, and another thread shows its own count.

## Steps and acceptance checks

- [x] **Persist tasks.** Migrate the existing SQLite database to version 2. Verify a fresh install and an upgrade containing threads and sessions. Confirm task titles and completion states survive reopening. Delete a parent thread in a storage check and verify only its tasks are removed.
- [x] **Add the checklist to thread detail.** Place Tasks below the session controls. Show the count and Add task even when empty. Add and edit titles inline with Save and Cancel. Reject blank titles and preserve input if saving fails. Keep creation order when toggling or renaming. Offer Edit and Delete in a separate row menu and confirm deletion by title.
- [x] **Add completion feedback.** Use a labeled checkbox with an accessible checked state. Apply a checkmark, strikethrough, and slightly reduced title opacity on completion. Reverse all three when unticked. Install the SDK 58-compatible haptics package with `npx expo install expo-haptics`. Trigger native feedback once after a successful tick.

Run lint and typecheck. For the phone check, pause and ask the user to add, tick, and rename a checked task, then reopen the app. Verify the title, count, styling, and a single subtle haptic on completion. Untick it and verify the count drops silently. Cancel deletion, then confirm it and verify the total drops. Check an empty thread reads “0 of 0 completed” and that task changes leave session-based daily momentum alone. Commit each step after its checks pass.

Automated storage, daily-progress, lint, and typecheck checks pass. The user confirmed that all phone acceptance checks behave as defined.

## Decisions

- [Task storage and completion counts](../decisions/2026-12-02-task-checklist-storage.md)
- [Checklist interactions and feedback](../decisions/2026-12-02-task-checklist-interactions.md)
