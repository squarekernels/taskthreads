# Store threads and sessions in SQLite

Date: 2026-12-02  
Plan: [TaskThreads v1](../plans/001-thread.md)

## Decision

Use the SDK-compatible expo-sqlite package with its default mobile configuration. Store each thread’s ID, name and creation time. Append each session with an increasing integer ID, thread ID, save time and the three text fields. Select the highest saved session ID for that thread, even when two saves share a timestamp. Index by thread and session ID. Use a foreign key with cascading deletion.

## Context and alternatives

Earlier sessions must survive subsequent saves, although v1 only displays the latest. A single JSON document in key-value storage would require rewriting the collection and maintaining its relationships in application code. SQLite provides the relationship, scoped reads and transactional deletion directly. Expo documents both Expo Go inclusion and persistence across restarts. [SDK 58 SQLite](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/)
