# Capture and resume flow

Date: 2026-12-02  
Plan: [TaskThreads v1](../plans/001-thread.md)

## Decision

Use one Threads list with a next-step preview, a thread detail screen and focused creation and session forms. Show recently active threads first, using creation time until the first session. Trim names and reject empty names. Require a next step for a saved session. Accomplishments and blockers are optional so a stalled or trouble-free session is easy to record.

## Context and alternatives

Displaying all three full answers in every row would make other threads harder to scan. The next-step preview answers the resume question immediately, and one tap reveals the remaining context. Requiring every field would force placeholder text on ordinary sessions. Allowing a completely blank next step would leave a thread without the cue the home screen is designed to show.
