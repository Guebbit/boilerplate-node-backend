---
source: tests/support/process-alive.ts
generated_at: 2026-12-19T06:32:37.247836+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/process-alive.ts

## Purpose
Provides a single helper that reports whether a process with a given pid is still running. It is deliberately alias-free (no `@` imports) because jest's `globalSetup` imports it, and that import chain cannot resolve `@` aliases.

## Key elements
- `isProcessAlive(pid: number): boolean` sends signal 0 via `process.kill(pid, 0)`, which checks existence without delivering a signal.
  - It returns `true` if the call succeeds.
  - If the call throws, it returns `true` only when the error code is `EPERM`. That code means the process exists but belongs to another user.
  - Any other thrown error makes it return `false`.
  - The pid is expected to come from outside the process: a container's owner label or a data directory's name.

## Relationships
- The neighbors are `tests/support/container-engine.ts`, `tests/support/global-setup.ts` and `tests/unit/support/container-engine.test.ts`. The file itself only documents that jest's `globalSetup` imports it, which is why it must stay alias-free. `global-setup.ts` is the likely `globalSetup` entry, but that isn't shown here.
- The pid sources named in the doc comment, a container's owner label and a data directory's name, suggest the container-engine support code as the other consumer. The file doesn't show this.
- The unit test for `container-engine` is a graph neighbor, but this file doesn't show how it relates.

## Notes
- Don't add `@`-aliased imports. The file currently has no imports at all.
- `EPERM` counts as alive, so a pid owned by another user is never treated as dead.
- The `catch` casts the error to `NodeJS.ErrnoException`. The code comment says `process.kill` only throws Node system errors, which carry `code`.
