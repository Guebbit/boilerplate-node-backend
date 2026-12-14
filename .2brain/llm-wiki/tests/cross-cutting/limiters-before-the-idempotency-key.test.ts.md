---
source: tests/cross-cutting/limiters-before-the-idempotency-key.test.ts
source_sha256: 5c7fe88e48377f9ee45e2c37e23f4881b60addba4ef38f5ccda9f8b70fbe94bd
context_sha256: 0f7599a9ce77716817e52916c44a17a0aa075082f11a6a65e60f2620093e7a5d
generated_at: 2026-12-14T08:29:38.416394+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/limiters-before-the-idempotency-key.test.ts

## Purpose
An app-wide Jest test enforcing that no rate limiter is mounted after `idempotencyKey` / `requireIdempotencyKey` on any route. The idempotency ledger stores and replays whatever a keyed route answers, and budgets are meant to refuse before the key is claimed. A limiter behind the key could cause a stale 429 to be replayed to retries. It also checks that OpenAPI contract operations declare the Idempotency-Key header exactly when the route mounts the key middleware.

## Key elements
- **Jest mocks**: `cache`, `route-flag`, and `upload` middlewares are replaced with mocks from `@tests/routes` (`cacheMock`, `routeFlagMock`, `storageMock`). The `rate-limit` module is replaced with `securityMock()` plus overrides.
- **`tagged(label)`**: builds a no-op middleware carrying the `Symbol.for('tests.routeLabel')` label `limiter:<label>`. It is used for `buildRateLimiter` (labelled by `budget.namespace`), `rateLimiter` (`global`), `apiKeyLimiter` (`api-key`) and `uploadLimiter` (`uploads`). Any budget built later is recognised without a list to maintain.
- **`KEY_CLAIMS`**: set of the two key-claiming middleware names.
- **`keyedRoutes()`**: walks `ROUTED_MODULES`, reads `effectiveRouteTable` and `guardsOn` per route, and keeps routes with a key middleware. Returns `[label, guards]` pairs.
- **Describe "every budget refuses before the idempotency key is claimed"**:
  - Sanity tests: keyed routes exist, and at least one has a `limiter:` guard (avoids vacuous passes).
  - A per-route `it.each` checks that no `limiter:` guard follows the key middleware.
- **`keyParity`**: for each mounted route (`everyMountedRoute()`), converts `:param` to `{param}`, looks up the operation via `readSpec()`, and records whether it references `IdempotencyKeyHeader` or `RequiredIdempotencyKeyHeader`. It also records whether `idempotencyKey` or any key middleware is mounted.
- **Describe "the Idempotency-Key header and the middleware agree"**:
  - A sanity test covers non-vacuity of the optional and required pairings.
  - Per-route checks: the optional `$ref` is present iff `idempotencyKey` is mounted, and any mounted key middleware has either header declared.

## Relationships
- `tests/support/routes.ts`: supplies `effectiveRouteTable`, `guardsOn`, and the `cacheMock` / `routeFlagMock` / `storageMock` / `securityMock` factories. The label symbol matches what `routeTable` reads there.
- `tests/support/routed-modules.ts`: `ROUTED_MODULES` is the set of module routers scanned for keyed routes.
- `tests/support/contract-routes.ts`: `everyMountedRoute()` supplies the method, path and guards for the header-parity checks.
- `tests/support/spec-walk.ts`: `readSpec()` provides the OpenAPI spec for operation parameter lookup.

## Notes
- The route table is read, so new keyed routes are covered once their module is enabled.
- The header comment says the required header is also swept live in `tests/contract/request-contract.test.ts`.
- The required-header check is a loose equivalence: a required ref must exist exactly when some route mounts a key middleware that is not the optional `idempotencyKey`. The comment notes there are none on core.
- Spec paths have a trailing `/` stripped, and route params are converted to `{name}` form before lookup.
