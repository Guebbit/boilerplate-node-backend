---
source: src/types/rate-limit-budget.ts
source_sha256: aa14d9e97f533150563aeb513c394a96d894c7d990cc24649a29e53f50dae10d
context_sha256: 875c7189e9b32b7d91ace50c25faaf0dd68bf9534441167aa5813daa9f81678e
generated_at: 2026-12-14T12:47:12.703444+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/rate-limit-budget.ts

## Purpose
Defines `RateLimitBudget`, the plain-data description of one rate-limit budget. A module declares it on its manifest (`AppModule.rateLimits` in `@kernel/registry`), and `buildRateLimiter` turns it into Express middleware. The file sits in `src/types/` instead of beside `AppModule` because infrastructure builds limiters from this shape and may not import kernel. Infrastructure can import downward into `types`, which is erased at compile time.

## Key elements
- **`RateLimitBudget`** (the only export, an interface). Its fields fall into two groups.
  - Required fields:
    - `name`: row label for the generated table in `docs/understand/security.md`.
    - `namespace`: Redis/memory key prefix (see `rate-limit-store.ts`).
    - `environmentVariable`: env var that overrides `defaultMax`.
    - `defaultMax`: the cap used when that env var is unset.
    - `windowMs`: a number in ms, or `'shared'`, which reads `NODE_RATE_LIMIT_WINDOW_MS`. A literal number is for budgets sized to something other than ordinary browsing, such as the two MFA challenge budgets.
    - `keyedBy`: one-line description of the bucket for the docs table, e.g. "per account".
    - `bounds`: one line on what the budget bounds and why. It lands in a generated rate-limits file, not in a docs table.
    - `audited`: `true` stores every refusal as an audit event. `'first'` stores the first refusal per key per window and only logs the rest.
  - Optional fields:
    - `keyGenerator(request)`: the bucketing key. If omitted, the caller's single address is used.
    - `skipSuccessfulRequests`: only failed requests spend the budget (see `credentialLimiters`).
    - `skip(request)`: requests the budget never applies to. Only the global brake uses it, to exempt `GET /livez` and `GET /readyz`.
    - `requestWasSuccessful(request, response)`: custom outcome check instead of the response status. The payments decline budget uses it.
    - `requestPropertyName`: where `express-rate-limit` stores the counter on `request`, for downstream gates such as `loginChallengeGate` and `paymentDeclineChallengeGate`.
    - `escalation: { doublings }`: each repeated lockout of a key doubles in length, up to `doublings` times. The first lockout lasts `windowMs`, the next `2 × windowMs`, and so on. Only the per-account credential budget uses it (see `escalatingStore`).

## Relationships
- `src/kernel/registry.ts`: the `AppModule` manifest there holds `RateLimitBudget` entries under its `rateLimits` field.
- `src/infrastructure/http/middlewares/rate-limit.ts`: `buildRateLimiter` consumes the budgets and builds the limiters.
- `src/infrastructure/http/config.ts`: infrastructure-owned budgets are built from the same factory.
- `src/modules/account/rate-limits.ts`, `src/modules/account/mail-budget.ts` and `src/modules/notes/rate-limits.ts`: module-owned budgets declared with this shape.
- `scripts/docs/generate-rate-limit-budgets.ts`: the docs generator. Its table is where `name`, `keyedBy` and the other doc-facing fields appear.
- `src/types/index.ts`: the types barrel.
- Tests: `tests/cross-cutting/rate-limit-budgets.test.ts`, `tests/support/rate-limit-budgets.ts`, `tests/unit/infrastructure/http/middlewares/rate-limit-build.test.ts` and `tests/unit/kernel/module-config.test.ts` exercise or build budgets of this shape.

## Notes
- The file is types only and holds no behavior. The semantics of each field live in `buildRateLimiter` and the stores.
- `skip` differs from `skipSuccessfulRequests`. `skip` exempts the request entirely, while `skipSuccessfulRequests` still counts the request but not against the budget.
- `name` and `keyedBy` feed the generated docs table, and `bounds` feeds a generated rate-limits file.
