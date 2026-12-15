---
source: tests/unit/scenarios/live-guards.test.ts
source_sha256: a6eef7b52f79bb5951146554bcf099c9749c9daeaf32786791f1dc026786406c
context_sha256: 0655d2002b01f19223f02ce27f42cbc919fe57db34aeddab1d0039a6527e0593
generated_at: 2026-12-14T14:03:08.995622+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/live-guards.test.ts

## Purpose
Unit tests for `assertLiveEntryAllowed`, the guard that decides whether the "live" scenario entry may start. The live entry mounts an unauthenticated control surface over real services, so each of three environment conditions must be able to block it independently. The tests verify that removing any single condition causes a refusal.

## Key elements
- `ALLOWED` — baseline environment for a permitted start: `NODE_ENV: 'development'`, `NODE_E2E_RUN: '1'`, `NODE_HOST: '127.0.0.1'`. Each refusal case overrides exactly one of these.
- Allowed-start test (`it.each`) — with `NODE_HOST` set to `127.0.0.1`, `::1`, or `localhost`, `assertLiveEntryAllowed()` does not throw.
- Refusal tests (`it.each`) — each expects a throw whose message names the offending variable:
  - `NODE_ENV` is `production` → names `NODE_ENV`
  - `NODE_ENV` unset → names `NODE_ENV`
  - `NODE_E2E_RUN` unset → names `NODE_E2E_RUN`
  - `NODE_HOST` is `0.0.0.0` → names `NODE_HOST`
  - `NODE_HOST` unset → names `NODE_HOST`
- "Names every refusal at once" — with all three conditions violated, the thrown message matches `/NODE_ENV.*NODE_E2E_RUN.*NODE_HOST/`.

## Relationships
- `scenarios/support/live-guards.ts` — the module under test; this file imports `assertLiveEntryAllowed` from it (via the `@scenarios/support/live-guards` alias).
- `tests/support/environment.ts` — supplies `setEnvironment`, imported via the `@tests/environment` alias. The tests use it to set the environment variables before each call. Passing `undefined` for a key is how the tests model an unset variable.

## Notes
- The error is expected to mention the variable names in the order `NODE_ENV`, `NODE_E2E_RUN`, `NODE_HOST`, and to report all failing conditions in a single error rather than stopping at the first.
- Only `NODE_HOST` values `127.0.0.1`, `::1`, and `localhost` are tested as permitted. `0.0.0.0` and an unset host are the tested refusals.
- This file does not show how `setEnvironment` handles cleanup between tests.
