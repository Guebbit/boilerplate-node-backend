---
source: tests/support/process-alive.ts
source_sha256: 2cf19160460ec2cbf2bf50cb679d25f26a8c3c1f3c73f8f6d05701cfb372b64b
context_sha256: 5ba7006bab38be6f43f42c9c3528cec0fb44f026fc48ee8396b1e216e6c4da9f
generated_at: 2026-12-29T06:44:34.459465+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/process-alive.ts

## Purpose
Provides a single helper that reports whether a process with a given pid is still running. It is deliberately alias-free (no `@` imports) because jest's `globalSetup` imports it, and that import chain cannot resolve `@` aliases.

## Key elements
- `isProcessAlive(pid: number): boolean` — calls `process.kill(pid, 0)`, where signal 0 only checks existence and sends nothing. It returns `true` if the call succeeds. If the call throws, it returns `true` only when the error code is `EPERM`, meaning the process exists but belongs to another user. Any other error makes it return a falsy result (the comparison against `'EPERM'` fails).

## Relationships
The neighbors are `tests/support/container-engine.ts`, `tests/support/global-setup.ts` and `tests/unit/support/container-engine.test.ts`. This file imports nothing from them. Its doc comments state that jest's `globalSetup` imports it, which matches `global-setup.ts` being a neighbor. They also say the pid is "read from outside" (a container's owner label or a data directory's name), which fits the container-engine code. The visible content does not show how `container-engine.ts` or the unit test use it.

## Notes
- Keep this file free of `@` alias imports, or `globalSetup` will fail to resolve it.
- The `catch` casts the error to `NodeJS.ErrnoException`, on the assumption that `process.kill` only throws Node system errors that carry `code`.
- The pid comes from external sources, so a stale or recycled pid can report `true`. This is inherent to a pid-existence check.
