---
source: tests/integration/api-key-refusals.test.ts
source_sha256: 521350b6110f80f7445da5cf9083e55430b02b9f9e9fd8efff005a1778f2755f
context_sha256: 7389f45d67c05f3509c27a1890c271ab59af39f6af146df40f108da78762c983
generated_at: 2026-12-25T00:46:28.743328+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/api-key-refusals.test.ts

## Purpose
Integration test for what an api key leaves behind when it exceeds its own rate limit. Every refusal yields a 429, a log line and a counter increment, but only the first refusal of a key per window is stored as an audit row. This keeps a key that keeps hammering from turning each request into a database write. It covers the api-keys, audit-logs and rate-limit pieces together, so it lives at system level.

## Key elements
- `withTwoPerWindow()` loads the rate-limit registry fresh through `withReloadedRateLimits`, with `NODE_API_KEY_RATE_LIMIT_MAX=2`. From that one copy it returns `apiKeyLimiter`, `rateLimitRefusalsTotal` and `auditLogger`. It also registers the audit log service's `record` as the audit sink on that copy.
- `resolveKey(apiKeyLimiter)` is Express middleware that stands in for `getAuth`'s credential branch. It reads the Bearer token and calls the real `resolveCredential('api_key', token)`. On success it sets `request.credentialId` and `request.credentialKind`, then runs the limiter. If the token does not resolve, it calls `next()` without running the limiter.
- `rowsOf(credentialId)` counts stored `security.rate_limit_hit` audit rows for a credential through `auditLogModel`.
- `idOf(secret)` resolves a secret to its credential id, and throws if it does not resolve.
- The single test, `stores one audit row per key and window, and logs and counts every refusal`:
  - It mints two keys with `credentialHolding(['readAll:Locale'])`, and renames the first minter's user in between because the helper uses a fixed email and username.
  - It sends 6 requests with the first key and expects statuses `[200, 200, 429, 429, 429, 429]`.
  - It expects the `api-key` budget refusal counter to rise by 4, and 4 `security.rate_limit_hit` calls on `auditLogger.log`.
  - It then sends 4 requests with the second key.
  - It expects exactly one stored row for each key, `[1, 1]`.

## Relationships
- Uses `tests/support/rate-limit-harness.ts` (`appAnswering`, `statusOf`, `withReloadedRateLimits`), `tests/support/credentials.ts` (`credentialHolding`), `tests/support/eventually.ts` and `tests/support/setup-test-db.ts` (`setupTestDb`).
- Dynamically imports `src/infrastructure/http/middlewares/rate-limit.ts` (limiter), `src/infrastructure/observability/audit.ts` (`registerAuditSink`), `src/infrastructure/observability/metrics-rate-limit.ts` (`rateLimitRefusalsTotal`) and `src/infrastructure/adapters/logger.ts` (`auditLogger`).
- Uses `resolveCredential` from `src/kernel/authentication.ts`.
- Uses `src/modules/api-keys/module.ts`, which is invoked at load time so the credential resolver is installed, as a real boot does.
- Uses `auditLogModel` from `src/modules/audit-logs/model.ts` and `auditLogService` from `src/modules/audit-logs/service.ts` for the real storage path.
- Uses `userRepository`, imported via `src/modules/users/tests/factories.ts`, to rename the first minted user.

## Notes
- The counter, audit lines and sink belong to the freshly loaded registry copy. This file's own static imports of those modules would see nothing, so use the objects returned by `withTwoPerWindow()`.
- The test cannot poll for an absent row. It waits with `eventually` until each key's first row exists, then counts rows exactly.
- The limiter is placed behind a stand-in rather than the real app, so this test does not exercise `getAuth` itself.
