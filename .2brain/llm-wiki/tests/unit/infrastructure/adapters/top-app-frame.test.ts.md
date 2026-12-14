---
source: tests/unit/infrastructure/adapters/top-app-frame.test.ts
source_sha256: df6063078aeb30d407838e6eb84ff445c6dade2506738287f317c05aac89defc
context_sha256: 1124d97f8c5410cb2bc6972dba4ab0c6e8f8b877e6500c46734a9740e15ae8ff
generated_at: 2026-12-14T09:02:04.105748+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/top-app-frame.test.ts

## Purpose
Unit tests for `topAppFrame`, which extracts the first stack frame belonging to the repository's own code from an error stack string. The tests pin down which frames are skipped, how the result is shaped, and how the root directory is handled.

## Key elements
- `ROOT` (`'/app'`): the repository root used by most tests.
- `stackOf(...frames)`: helper that builds a stack string, `Error: boom` followed by one `    at <frame>` line per argument.
- `describe('topAppFrame')` cases:
  - **Basic frame**: returns `{ filepath, lineno, function }`, with `filepath` relative to the root (line 42 in a fixture frame under `/app/src/`).
  - **Skipping**: ignores `node_modules` frames and `node:internal` frames, and takes the next app frame, not a later one.
  - **Outside the root**: frames whose path is not under the root are skipped.
  - **No result**: `undefined` when there is no frame, when only dependency or internal frames exist, or when the stack is `undefined` (via `it.each`).
  - **Anonymous and async frames**: an anonymous frame yields no `function` key (checked with `toEqual`). A leading `async ` is stripped from the function name.
  - **ESM**: `file:///app/src/a.ts:8:2` frames are parsed.
  - **Default root**: with no second argument, the root is the working directory. A real `new Error().stack` from this test file resolves to `tests/unit/infrastructure/adapters/top-app-frame.test.ts`.

## Relationships
- Imports `topAppFrame` from `src/infrastructure/adapters/top-app-frame.ts` through the `@infrastructure/adapters/top-app-frame` alias. That module is the only code under test.

## Notes
- The default-root test depends on the test process's current working directory being the repository root. Run from elsewhere, the expected relative path would not match.
- The other tests pass `ROOT` explicitly, so they do not depend on the working directory.
