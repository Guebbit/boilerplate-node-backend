---
source: tests/unit/infrastructure/http/middlewares/rate-limit.test.ts
source_sha256: e122e60029e6625bd2218134ac82b066dca9d4139aa9afc2e363e2641b0cf01b
context_sha256: 5af8bb3612c6c13ae032511012be642f7bd25e745d5f4049658e06ba86b98d4b
generated_at: 2026-12-24T04:36:19.187046+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/rate-limit.test.ts

## Purpose
Unit tests for `src/infrastructure/http/middlewares/rate-limit.ts`, which holds the rate-limit budgets that no single module owns: the global browsing brake, the api-key budget and the upload budget. Budgets that belong to a module are tested in that module's own rate-limits test. Relationships between a module budget and the global one live in `tests/cross-cutting/rate-limit-budgets.test.ts`. Behaviour that needs a real request through `express-rate-limit` (a successful request spending the budget) is left to integration suites, because `no-restricted-imports` treats that as an integration concern.

## Key elements
- **`rate limit defaults`**: pins the budget sizes. The upload max must be below half the browsing max. The api-key max must be above the upload max and below twice the browsing max.
- **`the global budget's skip`**: finds `Browsing (global)` in `INFRASTRUCTURE_RATE_LIMITS` and checks that `skip` exempts `GET /readyz` and `GET /livez`. It checks that other methods on those paths, and other GET paths, are not exempt.
- **`addressBlockOf`**:
  - An IPv4-mapped IPv6 address (dotted or hex form) falls in the same IPv4 `/24` as the plain address.
  - Different IPv4 blocks stay apart.
  - IPv6 is bucketed by `/48`, which is coarser than the `/56` that `ipKeyGenerator` uses by default.
  - A missing IP gives `'unknown'` and does not throw.
- **`identityOf`**:
  - The key is a 64-char hex hash, not a bare sha256 of the email, so a Redis dump can't be dictionary-attacked.
  - Email is case- and whitespace-folded.
  - `username` is used when `email` is absent.
  - A blank, non-string or missing identity falls back to `anon:<address block>`.
- **`refuseRateLimited`**:
  - Every refusal increments `rateLimitRefusalsTotal`, per budget namespace, whether or not the budget is audited.
  - An audited budget records one failed `SECURITY_RATE_LIMIT_HIT` audit with `{ route, method }` metadata.
  - With `audited: 'first'`, only the refusal that takes the key one past its limit (read from `request['rateLimit:<ns>']`) is stored through `recordAudit`.
  - Later refusals only go to `recordAuditLine`. They are still counted and still answered with 429.
- **Helpers**: `requestWith`, `requestFor`, `blockOf`, `uploaderKey`, `refusalsOf` (reads the metric by `budget` label), `capturingResponse` (a response stub that keeps `status` and `json`) and `routeRequest`.

## Relationships
- Tests the exports of `rate-limit.ts`: `addressBlockOf`, `identityOf`, `refuseRateLimited`, `INFRASTRUCTURE_RATE_LIMITS`, the `DEFAULT_*_MAX` constants and the `KEYED_BY_*` constants.
- Mocks `observability/audit`. `recordAudit` and `recordAuditLine` are replaced with mocks, and the rest of the module (including `coreAuditActions`) stays real.
- Reads `rateLimitRefusalsTotal` from `observability/metrics-rate-limit` to check refusal counts.
- Imports `t` from `i18n` and `logger` from `adapters/logger`. The visible part of the file doesn't show how they are used. The `i18n/context` neighbor is likewise not visibly used here.
- Uses `asStub` from `tests/support/stub.ts` to build partial `Request` and `Response` objects.

## Notes
- The audit mock keeps the real action names, so renaming an audit action fails this test.
- Each metric test uses its own namespace (`metric-test-global`, `first-test`) and compares against a before-count, so counters shared across tests don't interfere.
- `uploaderKey` calls `budgetNamed('Image uploads')`, which isn't imported or defined in the visible part of the file.
