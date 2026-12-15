---
source: tests/unit/infrastructure/adapters/top-app-frame.test.ts
source_sha256: df6063078aeb30d407838e6eb84ff445c6dade2506738287f317c05aac89defc
context_sha256: 1124d97f8c5410cb2bc6972dba4ab0c6e8f8b877e6500c46734a9740e15ae8ff
generated_at: 2026-12-14T13:44:30.026166+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/top-app-frame.test.ts

## Purpose
Unit tests for `topAppFrame` from `src/infrastructure/adapters/top-app-frame.ts`. The function takes an error stack string and a root directory, and returns the first frame that belongs to the repository's own code. The tests pin down which frames are skipped, how the result is shaped, and what happens when no frame qualifies.

## Key elements
- `ROOT` is the constant `'/app'`, used as the repository root in the synthetic stacks.
- `stackOf(...frames)` builds a fake stack. It starts with `Error: boom` and adds one `    at <frame>` line per argument.
- `describe('topAppFrame')` holds these cases:
  - **Happy path:** a frame whose path is under the root, with line and column numbers, gives an object with a root-relative `filepath`, the `lineno` and the `function` name (for example `createNote` at line 42).
  - **Skipping dependencies and internals:** frames under `node_modules` and `node:internal` are skipped. The first app frame is returned and later ones are ignored.
  - **Skipping files outside the root:** a frame whose path is outside the root is skipped in favor of the next frame inside it.
  - **No result (`it.each`):** the function returns `undefined` for a stack with no frame lines, a stack with only dependency or `node:` frames, and an `undefined` stack.
  - **Anonymous and async frames:** an anonymous frame (a bare path with line and column) returns `{ filepath, lineno }` with no `function` key. An `async run (...)` frame gives `function: 'run'`, so the `async` prefix is stripped.
  - **ESM frames:** a `file://` URL frame is parsed correctly.
  - **Default root:** when the root argument is omitted, it defaults to the working directory.

## Relationships
- It imports `topAppFrame` from `@infrastructure/adapters/top-app-frame`, which is the only module under test. The path alias resolves to `src/infrastructure/adapters/top-app-frame.ts`.

## Notes
- The default-root test passes `new Error('here').stack` and expects `tests/unit/infrastructure/adapters/top-app-frame.test.ts`. It therefore depends on the test runner's working directory being the repository root. It also depends on the test file itself being the first frame that is neither in `node_modules` nor in `node:` internals.
- Stacks are built from strings, so the other tests don't depend on the runtime or on a real filesystem.
