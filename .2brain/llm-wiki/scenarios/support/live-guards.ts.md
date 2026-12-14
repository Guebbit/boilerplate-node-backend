---
source: scenarios/support/live-guards.ts
source_sha256: ec95e0207edcbf7f7fa3b05ee0e82b66c4f5a53908300445bb4ee5605a6a4f03
context_sha256: 265c42e4f6ffe33b1535d2522b9980ce72804a6681cc2caaded7169e8cc07e3a
generated_at: 2026-12-14T07:06:00.184030+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/live-guards.ts

## Purpose

Startup guard for the "live entry" (`scenarios/run-live.ts`), which mounts the unauthenticated `/__test/*` control surface over a real Mongo, Redis and RabbitMQ. The file refuses to let that entry start unless three conditions all hold, so it can only run on a CI runner or a laptop, started on purpose and reachable from that host only.

## Key elements

- `assertLiveEntryAllowed()`: collects all failed checks and throws a single `Error` (`live entry refused to start: …`) that lists every refusal at once. The three checks are:
  - `isRelaxedEnvironment()` must be true (`NODE_ENV` is `development` or `test`).
  - `mailConfig().NODE_E2E_RUN` must be set (the message points to `npm run e2e:live`).
  - `serverConfig().NODE_HOST` must be a loopback host.
- `LOOPBACK_HOSTS` (module-private): the allowed `NODE_HOST` values, which are `127.0.0.1`, `::1` and `localhost`.

## Relationships

- `scenarios/run-live.ts`: the live entry that this guard protects.
- `src/infrastructure/runtime/config.ts`: supplies `isRelaxedEnvironment` and `serverConfig` (for `NODE_HOST`).
- `src/infrastructure/adapters/config.ts`: supplies `mailConfig`, read here only for its `NODE_E2E_RUN` flag.
- `tests/unit/scenarios/live-guards.test.ts`: unit tests for this guard.

## Notes

- No single check is sufficient on its own. Relaxed environments include ordinary developer machines, and a non-loopback host with `NODE_E2E_RUN` unset suggests a staging copy.
- An unset `NODE_HOST` is treated as non-loopback (`?? ''` doesn't match the set) and is refused.
- Collecting every refusal before throwing means one start attempt shows everything that needs fixing.
