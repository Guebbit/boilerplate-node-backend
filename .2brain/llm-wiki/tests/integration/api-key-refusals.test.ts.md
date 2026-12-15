---
source: tests/integration/api-key-refusals.test.ts
source_sha256: 27a25a5f40467175b73b4237b761dd015bf53b120150c177f4cd3bfc920f10f9
context_sha256: 7389f45d67c05f3509c27a1890c271ab59af39f6af146df40f108da78762c983
generated_at: 2026-12-14T13:05:46.240942+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/api-key-refusals.test.ts

## Purpose
Integration test that pins down what an API key leaves behind when it exceeds its own rate limit. Every refusal yields a 429, an audit log line and a metric count. Only the first refusal of a key per window is stored as an audit row, so a key that keeps hammering doesn't cause a database write per request. It spans the api-keys, audit-logs and rate-limit pieces, so it is treated as a system-level flow test.

## Key elements
- `setupTestDb()` and `apiKeysModule.onRegistered?.()`: set up the test database and install the credential resolver, as a real boot does.
- `withTwoPerWindow()`: uses `withReloadedRateLimits` to load a fresh copy of the rate-limit registry with `NODE_API_KEY_RATE_LIMIT_MAX=2`. It dynamically imports the limiter, audit, metrics and logger modules from that copy and registers the audit log service's `record` as the audit sink. It returns `apiKeyLimiter`, `refusalsTotal` and `auditLogger`.
- `resolveKey(apiKeyLimiter)`: middleware standing in for `getAuth`'s credential branch. It runs the real `resolveCredential` on the bearer token, sets `request.credentialId`, then calls the limiter. If the token doesn't resolve, it calls `next()` without limiting.
- `rowsOf(credentialId)`: counts stored `security.rate_limit_hit` audit rows for a credential.
- `idOf(secret)`: resolves a secret to its credential id and throws if it doesn't resolve.
- The single test, "stores one audit row per key and window, and logs and counts every refusal":
  - Mints two credentials.
  - Sends 6 requests with the first key and expects statuses `[200, 200, 429, 429, 429, 429]`.
  - Expects the `api-key` refusal counter to rise by 4, and 4 `security.rate_limit_hit` calls to `auditLogger.log`.
  - Sends 4 requests with the second key.
  - Expects exactly one stored audit row per key.

## Relationships
- `@infrastructure/http/middlewares/rate-limit` provides `apiKeyLimiter`, the unit under test.
- `@infrastructure/observability/audit` provides `registerAuditSink`, which is wired to the audit log service's `record`.
- `@infrastructure/observability/metrics-rate-limit` provides `rateLimitRefusalsTotal`, read for the `budget: 'api-key'` label.
- `@infrastructure/adapters/logger` provides `auditLogger`, whose `log` method is spied on.
- `@kernel/authentication` provides `resolveCredential`, the real resolver.
- `@modules/api-keys/module` provides the `onRegistered` hook that installs the resolver.
- `@modules/audit-logs/model` supplies the real collection that stored rows are counted in, and `@modules/audit-logs/service` supplies the `record` sink.
- `@modules/users/tests/factories` provides `userRepository`, used to rename the helper's minter user.
- `@tests/credentials`, `@tests/eventually`, `@tests/rate-limit-harness` and `@tests/setup-test-db` supply `credentialHolding`, `eventually`, `appAnswering`/`statusOf`/`withReloadedRateLimits`, and DB setup.

## Notes
- The limiter, counter, audit lines and sink all come from one freshly loaded registry. This file's own static imports of those modules would see nothing, so it only touches them through the object `withTwoPerWindow` returns.
- `credentialHolding` mints its user with a fixed email and username. The test renames that user with `userRepository.updateMany` before minting the second credential.
- Absence can't be polled for. The test waits with `eventually` until each key's first row lands, and only then counts rows to assert exactly one per key.
- The module header notes that the real `getAuth` handing a resolved key to this limiter is covered in `tests/cross-cutting/api-key-authentication.test.ts`. The stand-in approach mirrors `src/modules/api-keys/tests/integration/global-limit-refund.test.ts`. Background: `docs/understand/security.md#the-rate-limit-budgets`.
