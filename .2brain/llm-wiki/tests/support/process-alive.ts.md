---
source: tests/support/process-alive.ts
generated_at: 2026-12-14T13:29:06.277000+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/process-alive.ts

## Purpose
Provides a single helper that reports whether a process with a given pid is still running. It deliberately uses no `@` path aliases, because jest's `globalSetup` imports it and that import chain can't resolve aliases.

## Key elements
- `isProcessAlive(pid: number): boolean`: calls `process.kill(pid, 0)`, where signal 0 only checks that the process exists.
  - It returns `true` if the call succeeds.
  - It returns `true` if the call throws `EPERM`, because the process exists but belongs to another user.
  - It returns `false` for any other thrown error.
  - The `pid` is expected to come from outside the code, for example a container's owner label or a data directory's name.

## Relationships
- Neighbors `tests/support/container-engine.ts` and `tests/support/global-setup.ts` sit in the same support area. The file's own comments name two inputs for the pid: a container's owner label and a data directory's name. They also say jest's `globalSetup` imports this file.
- `tests/unit/support/container-engine.test.ts` is also a neighbor in the dependency graph. The file shows no direct interaction with it.

## Notes
- Keep this file free of alias imports (`@/...`). Adding one would break the `globalSetup` import chain.
- The catch block casts the error to `NodeJS.ErrnoException`, on the assumption that `process.kill` only throws Node system errors that carry a `code`.
- Only existence is checked. The process is never signalled, and pid reuse is not detected.
