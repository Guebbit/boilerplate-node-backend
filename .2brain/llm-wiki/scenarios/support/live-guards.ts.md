---
source: scenarios/support/live-guards.ts
source_sha256: ec95e0207edcbf7f7fa3b05ee0e82b66c4f5a53908300445bb4ee5605a6a4f03
context_sha256: 265c42e4f6ffe33b1535d2522b9980ce72804a6681cc2caaded7169e8cc07e3a
generated_at: 2026-12-14T09:54:41.425620+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/live-guards.ts

## Purpose

Startup guard for the "live entry" (`scenarios/run-live.ts`), which mounts the unauthenticated `/__test/*` control surface over a real Mongo, Redis and RabbitMQ. The file refuses to let that entry start unless three conditions hold together. Together they mean "a CI runner or a laptop, started on purpose, reachable by this host only".

## Key elements

- `assertLiveEntryAllowed()`: the only export. It collects a refusal message for each failed check and throws one `Error` if any failed. The message is `live entry refused to start: <refusals joined by "; ">.` Reporting every refusal at once lets a single restart fix them all.
- `LOOPBACK_HOSTS` (private): the set of accepted `NODE_HOST` values: `127.0.0.1`, `::1`, `localhost`.

The three checks:
1. `isRelaxedEnvironment()` must be true, meaning `NODE_ENV` is `development` or `test`.
2. `mailConfig().NODE_E2E_RUN` must be set. The refusal message points to `npm run e2e:live`.
3. `serverConfig().NODE_HOST` must be in `LOOPBACK_HOSTS`. An unset host is treated as `''` and therefore refused.

## Relationships

- `scenarios/run-live.ts`: the live entry that this guard protects, as described in the module doc.
- `src/infrastructure/adapters/config.ts`: provides `mailConfig`, read here for `NODE_E2E_RUN`.
- `src/infrastructure/runtime/config.ts`: provides `isRelaxedEnvironment` and `serverConfig` (for `NODE_HOST`).
- `tests/unit/scenarios/live-guards.test.ts`: the unit test for this module.

## Notes

- No single check is enough on its own. A developer machine is also a "relaxed" environment, and a host bound to `0.0.0.0` with `NODE_E2E_RUN` unset is likely someone's staging copy.
- `NODE_HOST` must be set explicitly to a loopback value, because an undefined host fails the check.
