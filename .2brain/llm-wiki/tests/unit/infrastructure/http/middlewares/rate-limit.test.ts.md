---
source: tests/unit/infrastructure/http/middlewares/rate-limit.test.ts
source_sha256: 510c17cc529fd8328efd126dcb65f19a7f5ee0e19947e59cd3ad3663a4439eba
context_sha256: 5af8bb3612c6c13ae032511012be642f7bd25e745d5f4049658e06ba86b98d4b
generated_at: 2026-12-19T06:36:10.729936+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/rate-limit.test.ts

## Purpose
Unit tests for `src/infrastructure/http/middlewares/rate-limit.ts`, covering the budgets no single module owns: the global brake, the api-key budget and the upload budget. Module-specific budgets are tested in each module's own rate-limits test. Cross-module budget relationships live in `tests/cross-cutting/rate-limit-budgets.test.ts`. The `isMetricsScraper` guard is tested in the observability module's own test. The tests that send real requests through `express-rate-limit` are left to integration suites.

## Key elements
- **Module mock**: `@infrastructure/observability/audit` is mocked so that `recordAudit` and `recordAuditLine` are `jest.fn()`. The real module is spread in, so `coreAuditActions` names stay real and a rename breaks the test.
- **Helpers**:
  - `requestWith(body, ip)` and `requestFor(method, path)` build stub `Request`s with `asStub`.
  - `blockOf(ip)` calls `addressBlockOf`.
  - `uploaderKey` runs the key generator of the budget named "Image uploads". It uses `budgetNamed`, which is not defined in the visible part of the file.
  - `refusalsOf(namespace)` reads `rate_limit_refusals_total` for one budget label.
  - `capturingResponse()` returns a stub `Response` plus `status` and `json` mocks.
  - `routeRequest()` builds a `POST /upload` request from `1.2.3.4`.
- **`rate limit defaults`**:
  - The upload max must be less than half the browsing max.
  - The api-key max must be above the upload max and below twice the browsing max.
- **`the global budget's skip`**: Looks up `"Browsing (global)"` in `INFRASTRUCTURE_RATE_LIMITS`. It checks that `GET /readyz` and `GET /livez` are skipped, that `POST` on those paths is not, and that `GET /products` is not.
- **`addressBlockOf`**:
  - IPv4-mapped IPv6 addresses (dotted and hex spellings) fall into the IPv4 /24.
  - Different IPv4 blocks stay apart.
  - IPv6 addresses bucket by /48. This is coarser than `ipKeyGenerator`'s /56 default.
  - A missing address gives `'unknown'` and does not throw.
- **`identityOf`**:
  - The key is a 64-character hex digest that differs from a bare sha256 of the email. The aim is that a Redis dump cannot be attacked with a dictionary.
  - Case and whitespace in the email are folded.
  - `username` is used when `email` is absent.
  - A non-string, blank or missing email falls back to `anon:<address block>`.
- **`refuseRateLimited`**:
  - Every refusal increments the refusal metric for its namespace, whether audited or not. Counts are kept per namespace.
  - An audited budget records one failed `SECURITY_RATE_LIMIT_HIT` audit through `recordAudit`, with `{ route, method }` metadata.
  - A budget audited `'first'` stores via `recordAudit` only the refusal that took the key one past its limit. This is read from a `rateLimit:<namespace>` property on the request. Later refusals go to `recordAuditLine`, are still counted, and still answer 429.

## Relationships
- Tests `src/infrastructure/http/middlewares/rate-limit.ts` directly. It imports `addressBlockOf`, `identityOf`, `refuseRateLimited`, the default max constants, `INFRASTRUCTURE_RATE_LIMITS` and the `KEYED_BY_*` constants. It also imports `accountIdOf` and `readBodyField`.
- Mocks `src/infrastructure/observability/audit.ts` (`recordAudit`, `recordAuditLine`) and uses its real `coreAuditActions`.
- Reads `rateLimitRefusalsTotal` from `src/infrastructure/observability/metrics-rate-limit.ts` to check the refusal counts.
- Imports `asStub` from `tests/support/stub.ts` to build partial `Request` and `Response` objects.
- Imports `t` from `src/infrastructure/i18n/index.ts` and `logger` from `src/infrastructure/adapters/logger.ts`. Neither is used in the visible part of the file. `src/infrastructure/i18n/context.ts` is also a graph neighbor, but nothing visible touches it.

## Notes
- The file compares `ipKeyGenerator` from `express-rate-limit` against `addressBlockOf` to pin that the block stays the wider of the two keys.
- The `refuseRateLimited` suite calls `jest.restoreAllMocks()` in `afterEach`.
