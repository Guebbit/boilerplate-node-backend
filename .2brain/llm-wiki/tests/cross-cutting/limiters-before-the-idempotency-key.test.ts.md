---
source: tests/cross-cutting/limiters-before-the-idempotency-key.test.ts
source_sha256: 5c7fe88e48377f9ee45e2c37e23f4881b60addba4ef38f5ccda9f8b70fbe94bd
context_sha256: 0f7599a9ce77716817e52916c44a17a0aa075082f11a6a65e60f2620093e7a5d
generated_at: 2026-12-14T12:56:57.431597+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/limiters-before-the-idempotency-key.test.ts

## Purpose
An app-wide Jest guard with two rules. First, no rate limiter may be mounted after `idempotencyKey` / `requireIdempotencyKey` on any route. Budgets must refuse before the key is claimed. Otherwise the idempotency ledger could store and replay a 429 for its retention window, and a retry would get a stale refusal long after the wait. Second, the `Idempotency-Key` header declared in the OpenAPI spec must match the key middleware actually mounted on each route.

## Key elements
- **Module mocks**: `cache`, `route-flag`, `upload` and `rate-limit` middlewares are replaced with mocks from `@tests/routes` (`cacheMock`, `routeFlagMock`, `storageMock`, `securityMock`). The rate-limit mock overrides `buildRateLimiter`, `rateLimiter`, `apiKeyLimiter` and `uploadLimiter`. Each returns a no-op function tagged with the `Symbol.for('tests.routeLabel')` label `limiter:<namespace>`, so any budget is recognisable by its label prefix without a list to maintain.
- **`KEY_CLAIMS`**: the set `{idempotencyKey, requireIdempotencyKey}`.
- **`keyedRoutes()`**: walks `ROUTED_MODULES`, reads `effectiveRouteTable` and `guardsOn` for each route, and keeps routes whose guards include a key claim. Each entry is `[ "<module> <METHOD> <path>", guards in mount order ]`.
- **Ordering suite** ("every budget refuses before the idempotency key is claimed"):
  - Two sanity tests check that keyed routes exist and that at least one has a `limiter:` guard, so the sweep cannot pass vacuously.
  - A per-route `it.each` asserts that no `limiter:` guard appears after the first key claim.
- **`keyParity`**: for every route from `everyMountedRoute()`, converts `:param` to `{param}` and strips the trailing slash. It then looks up the operation via `readSpec()` and records whether it references `#/components/parameters/IdempotencyKeyHeader` (`OPTIONAL_KEY_REF`) or `#/components/parameters/RequiredIdempotencyKeyHeader` (`REQUIRED_KEY_REF`). It also records whether `idempotencyKey` or any key claim is mounted.
- **Header/middleware suite**:
  - A sanity test requires some optional header declared and some optional key mounted. It requires a required-header declaration to exist exactly when a non-optional key is mounted somewhere.
  - Per route, `IdempotencyKeyHeader` declared ⇔ `idempotencyKey` mounted.
  - Per route, any mounted key middleware implies a declared key header (optional or required).

## Relationships
- `tests/support/routes.ts`: provides `effectiveRouteTable`, `guardsOn` and the mock factories (`cacheMock`, `routeFlagMock`, `storageMock`, `securityMock`) used to replace the middleware modules.
- `tests/support/routed-modules.ts`: provides `ROUTED_MODULES`, the router set walked by `keyedRoutes()`.
- `tests/support/contract-routes.ts`: provides `everyMountedRoute()`, which supplies method, path and guards for the parity check.
- `tests/support/spec-walk.ts`: provides `readSpec()`, the OpenAPI spec the parity check reads.

## Notes
- The tagging uses `Symbol.for`, the shared registry, so the label key matches the one the route-table reader uses.
- The required-header behaviour is only checked here for consistency. The header comment says the required header is swept live in `tests/contract/request-contract.test.ts`.
- Because routes come from the mounted route table, a new keyed route is covered as soon as its module is enabled.
