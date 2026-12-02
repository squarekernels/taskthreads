# Keep checklist rows in place and give feedback on completion

Date: 2026-12-02

Plan: [Thread task checklist](../plans/003-thread-task-checklist.md)

## Decision

Keep tasks in creation order on thread detail. Use inline fields for adding and renaming, a checkbox for completion, and a separate menu for editing or deleting. A checked task retains a visible checkmark and a readable, dimmed, struck-through title. Use iOS selection feedback or Android toggle-on feedback only after the unchecked-to-checked change is saved. If haptics are suppressed, the saved checkmark still confirms completion.

## Context and alternatives

Moving completed tasks to a separate group would make a just-tapped row harder to find and untick. A separate editor screen would interrupt the thread view for a one-field change. Expo Haptics provides the native feedback in the project's Expo Go runtime. [SDK 58 Haptics](https://docs.expo.dev/versions/v58.0.0/sdk/haptics/) · [Expo Go SDK 58 dependencies](https://github.com/expo/expo/blob/sdk-58/apps/expo-go/package.json)
