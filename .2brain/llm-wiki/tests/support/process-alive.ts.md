---
source: tests/support/process-alive.ts
source_sha256: 2cf19160460ec2cbf2bf50cb679d25f26a8c3c1f3c73f8f6d05701cfb372b64b
context_sha256: 5ba7006bab38be6f43f42c9c3528cec0fb44f026fc48ee8396b1e216e6c4da9f
generated_at: 2026-12-14T08:49:33.223765+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/process-alive.ts

## Purpose
Provides a single helper that reports whether a process with a given pid is still running. It is deliberately free of `@` path aliases because jest's `globalSetup` imports it, and that import chain cannot resolve aliases.

## Key elements
- `isProcessAlive(pid: number): boolean`: calls `process.kill(pid, 0)`, where signal 0 only checks that the process exists. It returns `true` if the call succeeds. If the call throws, it returns `true` only when the error code is `EPERM` (the process exists but belongs to another user). Any other error code makes it return a falsy result, since the comparison to `'EPERM'` is not met.

## Relationships
The graph lists `tests/support/container-engine.ts`, `tests/support/global-setup.ts` and `tests/unit/support/container-engine.test.ts` as neighbors. This file's own content does not show how any of them use it, so no further interactions are documented here. The module comment confirms that jest's `globalSetup` imports it. The `pid` parameter docs say the value is read from outside the process, either from a container's owner label or from a data directory's name.

## Notes
- Because of the alias-free constraint, any imports added to this file must use relative paths.
- The `catch` block casts the error to `NodeJS.ErrnoException`. Its comment says `process.kill` only throws Node system errors, which carry `code`.
