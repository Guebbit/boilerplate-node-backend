---
source: tests/unit/scenarios/live-guards.test.ts
source_sha256: a6eef7b52f79bb5951146554bcf099c9749c9daeaf32786791f1dc026786406c
context_sha256: 0655d2002b01f19223f02ce27f42cbc919fe57db34aeddab1d0039a6527e0593
generated_at: 2026-12-14T09:18:05.793159+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/live-guards.test.ts

## Purpose
Unit tests for `assertLiveEntryAllowed`, the guard that protects the live scenario entry. Per the file's header comment, that entry mounts an unauthenticated control surface over real services, so each of three missing conditions must independently stop it from starting.

## Key elements
- `ALLOWED` — a baseline environment of `NODE_ENV: 'development'`, `NODE_E2E_RUN: '1'` and `NODE_HOST: '127.0.0.1'`. Each refusal case overrides exactly one of these.
- **Allowed hosts test** — runs `it.each` over `127.0.0.1`, `::1` and `localhost` and expects `assertLiveEntryAllowed()` not to throw.
- **Refusal tests** — an `it.each` table where each row removes or changes one condition and expects a throw naming the offending variable:
  - `NODE_ENV` set to `production`, or unset: the error names `NODE_ENV`.
  - `NODE_E2E_RUN` unset: the error names `NODE_E2E_RUN`.
  - `NODE_HOST` set to `0.0.0.0`, or unset: the error names `NODE_HOST`.
- **"names every refusal at once"** — with all three conditions bad, the thrown message matches `/NODE_ENV.*NODE_E2E_RUN.*NODE_HOST/`. The error therefore reports every failure together, in that order.

## Relationships
- Imports `assertLiveEntryAllowed` from `@scenarios/support/live-guards` (`scenarios/support/live-guards.ts`), which is the code under test.
- Imports `setEnvironment` from `@tests/environment` (`tests/support/environment.ts`). Every test uses it to set the process environment before calling the guard. A key set to `undefined` is how the tests represent an unset variable.

## Notes
- The message order in the combined test (`NODE_ENV`, `NODE_E2E_RUN`, `NODE_HOST`) is part of the asserted contract.
- This file does not show whether `setEnvironment` restores the environment between tests. That behavior lives in the support module.
