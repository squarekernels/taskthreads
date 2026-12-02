# Store tasks in the thread database

Date: 2026-12-02

Plan: [Thread task checklist](../plans/003-thread-task-checklist.md)

## Decision

Add a tasks table to the existing SQLite database through a transactional version 2 migration. Each row holds an integer ID, parent thread ID, title, and completion flag that defaults to unchecked. Enable foreign keys on every connection and cascade deletion from the parent thread. Read tasks in ID order and derive the completed and total counts from the thread’s saved rows.

## Context and alternatives

Tasks can change independently of sessions. A dedicated table lets the app update one task and enforce its ownership. Serializing a checklist into the thread row would require rewriting the list for each edit. Storing a separate completion counter would give every toggle and deletion two values to keep in sync. [SDK 58 SQLite](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/)
