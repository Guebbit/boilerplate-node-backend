---
source: tests/unit/infrastructure/http/middlewares/rate-limit.test.ts
generated_at: 2026-12-14T13:49:55.856678+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/rate-limit.test.ts

## Purpose
Unit tests for `src/infrastructure/http/middlewares/rate-limit.ts`, which holds the budgets no single module owns (global brake, api-key budget, upload budget). Module-specific budgets are tested in each module's own rate-limits test. Relationships between a module budget and the global one live in `tests/cross-cutting/rate-limit-budgets.test.ts`. The metrics scrape guard `isMetricsScraper` is tested in the observability module's own `metrics-scraper.test.ts`.

## Key elements
- **`rate limit defaults`**: pins budget relationships. Upload max is under half of the browsing max. The api-key max is above the upload max and below twice the browsing max.
- **`the global budget's skip`**: finds the `'Browsing (global)'` entry in `INFRASTRUCTURE_RATE_LIMITS`. It checks that `skip` exempts `GET /readyz` and `GET /livez` but not other methods on those paths or other GET paths.
- **`addressBlockOf`**: tests the bucketing of callers:
  - IPv4 goes to a `/24`.
  - IPv4-mapped IPv6 (dotted and hex forms) goes to the same `/24` as the plain address.
  - IPv6 goes to a `/48`, which is coarser than the library's default `/56` from `ipKeyGenerator`.
  - A missing address gives `'unknown'`.
- **`identityOf`**: tests the key for credential attempts:
  - The key is a 64-hex digest that is not a bare sha256 of the email, so a Redis dump can't be dictionary-attacked.
  - Email is case-folded and trimmed.
  - `username` is used when `email` is absent.
  - A missing, non-string or blank email falls back to `anon:<address block>`, e.g. `anon:1.2.3.0/24`.
- **`refuseRateLimited`**: tests the refusal handler:
  - Every refusal increments `rateLimitRefusalsTotal`, per budget namespace, audited or not.
  - An audited budget records one failed `SECURITY_RATE_LIMIT_HIT` audit via `recordAudit`, with metadata `{ route, method }`.
  - For `audited: 'first'`, the refusal that takes the key one past its limit is stored with `recordAudit`. Later refusals only go through `recordAuditLine`, still counted and still answered with 429. The limiter's hit count is read from a `rateLimit:<namespace>` property on the request.
- **Helpers**:
  - `requestWith(body, ip)` and `requestFor(method, path)` build request stubs.
  - `blockOf` wraps `addressBlockOf`.
  - `uploaderKey` calls the `'Image uploads'` budget's `keyGenerator`.
  - `refusalsOf(namespace)` reads the metric value for one budget label.
  - `capturingResponse()` returns a response stub plus its `status` and `json` mocks.
  - `routeRequest()` builds a `POST /upload` request.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit.ts`: the code under test. The file imports `addressBlockOf`, `identityOf`, the `DEFAULT_*_MAX` constants, `INFRASTRUCTURE_RATE_LIMITS`, the `KEYED_BY_*` constants, `accountIdOf`, `readBodyField` and `refuseRateLimited`.
- `src/infrastructure/observability/audit.ts`: mocked. Only `recordAudit` and `recordAuditLine` are replaced with mock functions. The rest is kept real via `jest.requireActual`, so the real `SECURITY_RATE_LIMIT_HIT` action name from `coreAuditActions` is used and a rename fails the test.
- `src/infrastructure/observability/metrics-rate-limit.ts`: the real `rateLimitRefusalsTotal` counter is read to assert refusal counts.
- `tests/support/stub.ts`: `asStub` casts partial objects to `Request` and `Response`.
- `src/infrastructure/adapters/logger.ts`, `src/infrastructure/i18n/index.ts` (`t`) and `src/infrastructure/i18n/context.ts`: the file imports `logger` and `t` from the first two. The visible part of the file doesn't show how they are used, and `context.ts` is not visibly imported.

## Notes
- The real middleware is deliberately not exercised here. Proving that a successful request spends the budget needs a real HTTP request through `express-rate-limit`. That counts as an integration concern under `no-restricted-imports`, so a module's integration suite covers it.
- Metric assertions compare against a before-count, not an absolute value, because the counter is shared across tests.
- The `afterEach` calls `jest.restoreAllMocks()` in the `refuseRateLimited` audit suite.
