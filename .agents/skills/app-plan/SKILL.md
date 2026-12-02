---
name: app-plan
description: Plan an app or a feature before it is built. Settles open questions from the docs and the code, orders the steps riskiest first, writes the plan to docs/plans/, and records each decision in docs/decisions/. Use when the user asks for a plan, says "plan this", or describes an app idea to research before building. Planning only, never implementation.
---

# App plan

You own the plan, not the code. Do not build the app or the feature, and do not build prototypes, start simulators or emulators, or run the app. Stop when the plan is written and presented.

Until the user approves the plan, only read: files, docs and the web. This lets the skill run in an agent's plan mode. Write the files after the user approves.

## Files

```
docs/
  plans/NNN-short-title.md               # One file per plan, numbered 001, 002, ...
  decisions/YYYY-MM-DD-short-title.md    # One file per decision
```

Create the folders when they do not exist.

## Steps

1. **Read what exists.** Read the README, `AGENTS.md` or `CLAUDE.md`, every file in `docs/decisions/`, and any plan in `docs/plans/` that overlaps this one. Past decisions are binding. To change one, ask the user, then write a new decision that names the old one it replaces.
2. **Frame before you explore.** Write "done" as a check that a person can make on the running app, for example: "On an iPhone, a new user adds a habit, closes the app, opens it again, and the habit is still there." Give the scope in screens and steps. Do not estimate time: with an agent doing the work, days and hours mean little. Choose the rigor: a choice that is hard to undo, such as data storage, sign-in, navigation structure, or a native module, gets research and a source. A choice that is easy to undo gets less.
3. **Settle open questions by reading, not running.** If a question is about whether an API or library works on a platform, read the docs for the version the project uses, the library's README, and any installed agent skills. Record the source for each answer. Ask the user only a product or preference question that the docs cannot answer, and give two to four concrete options. When the docs cannot settle a question, write it into the plan as an assumption, and make the first step that builds that part prove it on a device.
4. **Explore the code.** Find the conventions, the tests, and the commands that check a change, such as the type check, the tests, and the build.
5. **Present the plan, then write it.** Show the plan to the user and wait for approval. Then write it to `docs/plans/NNN-short-title.md`, with the next free number. Use the template below. Check each part:
   - Every step names its evidence: what you run or look at to prove that the step works.
   - A check on a device uses a real phone with Expo Go. Use a simulator, an emulator, or a development build only when Expo Go cannot run that part, such as a custom native module, and say why.
   - The steps go riskiest unknown first, then the scaffold and the checks, then the features. Each step works on its own.
   - Every option you compared is named, with the reason it lost. No reason, no mention.
   - Every assumption names the step that proves it.
   - Every risk names the step where it is handled.
   - The plan contains no code. Name files, components, and libraries.
6. **Record the decisions.** Write one file in `docs/decisions/` for each choice that had real options: a library, a data model, a platform limit that the docs show, or a product call that the user made. Skip choices with no real alternative. Link each decision from the plan.
7. **Keep decisions after the plan.** If `AGENTS.md` does not tell agents to record decisions, offer to add this line: "Record each decision with real options in `docs/decisions/`, in the format that the app-plan skill uses." Add it only if the user agrees.

End with a short summary: what "done" means, the steps, what the research settled, what stays open, and the paths of the plan and the decision files.

## Plan template

```markdown
# NNN Title

Status: planned

## Done when

The check that a person makes on the running app.

## Research

- Question: the answer, and its source.

## Steps

- [ ] 1. Step. Evidence: what proves that it works.
- [ ] 2. ...

## Risks

- Risk. Handled in step N.

## Assumptions and open questions

## Decisions

- [Title](../decisions/YYYY-MM-DD-short-title.md)
```

Change `Status:` to `in progress` when work starts and to `done` when the "done when" check passes. Tick each step when its evidence passes.

## Decision template

```markdown
# Title

Date: YYYY-MM-DD
Plan: [NNN Title](../plans/NNN-short-title.md)

## Decision

What was decided, in one or two sentences.

## Context

What made the decision necessary.

## Options considered

- Option: why it lost.

## Why this option

The reasons, with the source when there is one.
```

Leave out `Plan:` for a decision made outside a plan.
