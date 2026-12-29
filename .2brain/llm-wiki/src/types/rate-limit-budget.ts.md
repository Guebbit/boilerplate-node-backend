---
source: src/types/rate-limit-budget.ts
source_sha256: 7565b465c236fd708969cd955c86cb2950c04c13bf095d957ef8d6bfbc10d436
context_sha256: 875c7189e9b32b7d91ace50c25faaf0dd68bf9534441167aa5813daa9f81678e
generated_at: 2026-12-29T06:41:30.618530+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/rate-limit-budget.ts

## Purpose
Defines `RateLimitBudget`, the plain-data description of one rate-limit budget. Modules declare these on their manifest (`AppModule.rateLimits` in `@kernel/registry`), and `buildRateLimiter` turns each into Express middleware. The file lives in `src/types/` rather than next to `AppModule` because infrastructure builds limiters from this shape but may not import kernel. It may only import downward into `types`, which is erased at compile time.

## Key elements
- **`RateLimitBudget`** (the only export) is an interface with these fields:
  - **Identity and docs:**
    - `name` is the row label in the generated table in `docs/understand/security.md`.
    - `keyedBy` is a one-line description of the bucketing, e.g. "per account", used in the same table.
    - `bounds` is a one-line description of what the budget limits and why. It goes into `rate-limits.generated.ts`, not a docs table.
  - **Limit and window:**
    - `namespace` is the Redis/memory key prefix (see `rate-limit-store.ts`).
    - `environmentVariable` is the env var that overrides `defaultMax`.
    - `defaultMax` is the limit used when that env var is unset.
    - `windowMs` is a number of milliseconds, or `'shared'` to read `NODE_RATE_LIMIT_WINDOW_MS`.
  - **Auditing:**
    - `audited` is a `boolean | 'first'`. `true` stores every refusal as an audit event. `'first'` stores the first refusal per key per window and only logs the rest.
  - **Optional behavior:**
    - `keyGenerator(request)` sets what a request is bucketed by. If omitted, the caller's single address is used.
    - `skipSuccessfulRequests` means only requests that did not succeed spend the budget.
    - `requestWasSuccessful(request, response)` supplies a custom definition of success.
    - `skip(request)` exempts requests from the budget entirely. The global brake uses it for `GET /livez` and `GET /readyz`.
    - `requestPropertyName` is where `express-rate-limit` stores the counter on `request`. A downstream gate reads it back through `rateLimitInfoOf`.
    - `escalation: { doublings }` makes each repeated lockout of the same key last twice as long as the previous one, up to `doublings` doublings. The first lockout lasts `windowMs`. See `escalatingStore`.

## Relationships
- `src/kernel/registry.ts` declares `AppModule.rateLimits` using this type.
- `src/infrastructure/http/middlewares/rate-limit.ts` is where `buildRateLimiter` builds the middleware from a budget.
- `src/modules/account/rate-limits.ts`, `src/modules/notes/rate-limits.ts` and `src/modules/account/mail-budget.ts` are neighbors in the module layer. They are the likely places where module-owned budgets are declared.
- `src/infrastructure/http/config.ts` is a neighbor on the infrastructure side. Infrastructure-owned budgets also go through `buildRateLimiter`.
- `scripts/docs/generate-rate-limit-budgets.ts` is a neighbor. The `name`, `keyedBy` and `bounds` fields are documented as feeding generated output.
- `src/types/index.ts` is a neighbor in the types layer.
- Tests that depend on the shape: `tests/cross-cutting/rate-limit-budgets.test.ts`, `tests/support/rate-limit-budgets.ts`, `tests/unit/infrastructure/http/middlewares/rate-limit-build.test.ts` and `tests/unit/kernel/module-config.test.ts`.

## Notes
- The file holds data only. Behavior lives in `buildRateLimiter`.
- `skip` differs from `skipSuccessfulRequests`. `skip` means the request is never counted. `skipSuccessfulRequests` still counts the request but does not charge it to the budget.
- `escalation` is meant for per-account credential budgets.
- Because the file imports only `Request` and `Response` types from `express`, it adds no runtime dependency.
