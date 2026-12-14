---
source: tests/unit/infrastructure/http/middlewares/rate-limit.test.ts
source_sha256: 95eca1ba64caaa715e11a7351152bbaf0005e35a9fc5cff603973d03b5fd15dc
context_sha256: 5af8bb3612c6c13ae032511012be642f7bd25e745d5f4049658e06ba86b98d4b
generated_at: 2026-12-14T09:06:54.996741+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/rate-limit.test.ts

## Purpose
Unit tests for `src/infrastructure/http/middlewares/rate-limit.ts`, covering the budgets no single module owns (global brake, api-key budget, upload budget). Per-module budgets are tested in each module's own rate-limits test. Cross-cutting relationships between a module's budget and the global one live in `tests/cross-cutting/rate-limit-budgets.test.ts`. The behavioural property (a successful request spending the budget) is deliberately left to integration suites, because it needs a real `express-rate-limit` request.

## Key elements
- **`rate limit defaults`**: asserts budget ordering. The upload max is under half the browsing max. The api-key max is above the upload max and below twice the browsing max.
- **`the global budget's skip`**: finds the `'Browsing (global)'` entry in `INFRASTRUCTURE_RATE_LIMITS`. It checks that `GET /readyz` and `GET /livez` are skipped, while other methods and other paths (e.g. `/products`) are not.
- **`addressBlockOf`**:
  - IPv4 callers bucket into a `/24`.
  - IPv4-mapped IPv6 (dotted and hex forms) maps to the same IPv4 `/24`.
  - IPv6 callers bucket into a `/48`, which is coarser than the library's default `/56` from `ipKeyGenerator`.
  - A missing IP yields `'unknown'`.
- **`identityOf`**:
  - The key is a 64-char hex digest that is not a bare sha256 of the email, so a Redis dump can't be dictionary-attacked.
  - Email is case- and whitespace-folded.
  - `username` is used when `email` is absent.
  - Non-string, blank or missing identities fall back to `anon:<address block>`.
- **`refuseRateLimited`**:
  - Increments `rateLimitRefusalsTotal` per budget namespace, whether audited or not.
  - Counts are kept separate per namespace.
  - For `audited: true` it calls `recordAudit` once with `SECURITY_RATE_LIMIT_HIT`, outcome `failure` and `{ route, method }` metadata.
  - For `audited: 'first'`, only the refusal at `limit + 1` is stored with `recordAudit`. Later refusals only call `recordAuditLine`, are still counted, and still answer 429.
- **Helpers**:
  - `requestWith` and `requestFor` build stub requests.
  - `blockOf` wraps `addressBlockOf`.
  - `uploaderKey` calls the `'Image uploads'` budget's `keyGenerator`. It calls `budgetNamed`, which is not defined in the visible part of the file.
  - `refusalsOf` reads the metric by `budget` label.
  - `capturingResponse` is a stub response that records `status` and `json` calls.
  - `routeRequest` is a `POST /upload` stub request.

## Relationships
- **`src/infrastructure/http/middlewares/rate-limit.ts` (under test)**: imports `addressBlockOf`, `identityOf`, the `DEFAULT_*_RATE_LIMIT_MAX` constants, `INFRASTRUCTURE_RATE_LIMITS`, the `KEYED_BY_*` constants, `accountIdOf`, `readBodyField` and `refuseRateLimited`.
- **`src/infrastructure/observability/audit.ts`**: mocked in this test. `recordAudit` and `recordAuditLine` are replaced with Jest mock functions, while the real module's other exports are kept, including `coreAuditActions`.
- **`src/infrastructure/observability/metrics-rate-limit.ts`**: the real `rateLimitRefusalsTotal` counter is read to verify refusal counts.
- **`tests/support/stub.ts`**: `asStub` builds partial `Request` and `Response` objects.
- **`src/infrastructure/i18n/index.ts`, `src/infrastructure/i18n/context.ts` and `src/infrastructure/adapters/logger.ts`**: `t` and `logger` are imported from the i18n index and the logger. Their use is not visible in the shown portion.
- **`express-rate-limit`**: `ipKeyGenerator` is used as the reference for the default IPv6 mask.

## Notes
- The audit mock keeps the real action names, so renaming an action fails the test.
- Metric tests use unique namespaces such as `metric-test-global` and compare against a `before` reading, so the counter is never assumed to start at zero.
- `afterEach` calls `jest.restoreAllMocks()`.
- The IPv4-mapped handling fixes a past bug where dual-stack Node callers (`::ffff:a.b.c.d`) escaped the `/24` mask and got a bucket per address.
