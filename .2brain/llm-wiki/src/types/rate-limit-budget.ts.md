---
source: src/types/rate-limit-budget.ts
source_sha256: aa14d9e97f533150563aeb513c394a96d894c7d990cc24649a29e53f50dae10d
context_sha256: e2540fb10b8c045d27c03bb665b4be52ec7df1f6cdc4bf49f2ee46187ac80db4
generated_at: 2026-12-14T08:21:54.087194+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/rate-limit-budget.ts

## Purpose
Defines `RateLimitBudget`, the plain-data description of one rate-limit budget. Modules declare these on their manifest (`AppModule.rateLimits` in `@kernel/registry`), and `buildRateLimiter` (`@infrastructure/http/middlewares/rate-limit`) turns each one into Express middleware. It lives in `src/types/` because infrastructure must build limiters from this shape but may not import kernel. Imports may only go downward into `types`, which is erased at compile time.

## Key elements
- **`RateLimitBudget`** (the only export, an interface). Fields:
  - Required:
    - `name`: row label for the generated table in `docs/understand/security.md`.
    - `namespace`: Redis/memory key prefix (see `rate-limit-store.ts`).
    - `environmentVariable`: env var that overrides `defaultMax`.
    - `defaultMax`: the cap used when that env var is unset.
    - `windowMs`: a number in ms, or `'shared'` to read `NODE_RATE_LIMIT_WINDOW_MS`.
    - `keyedBy`: one-line description of the bucketing, for the docs table.
    - `bounds`: one line saying what the budget limits and why. It is not shown in a docs table.
    - `audited`: `true` audits every refusal; `'first'` audits the first refusal per key per window and only logs the rest.
  - Optional:
    - `keyGenerator(request)`: custom bucket key. If omitted, the caller's single address is used.
    - `skipSuccessfulRequests`: only failed requests spend the budget.
    - `skip(request)`: requests the budget never applies to. Only the global brake uses it, to exempt `GET /livez` and `GET /readyz`.
    - `requestWasSuccessful(request, response)`: custom success check instead of the response status. The payments decline budget uses it.
    - `requestPropertyName`: where `express-rate-limit` stores the counter on `request`, for downstream gates such as `loginChallengeGate` and `paymentDeclineChallengeGate`.
    - `escalation: { doublings }`: each repeat lockout of a key doubles in length, up to `doublings` times. The first lasts `windowMs`, the next `2 × windowMs`, and so on. Only the per-account credential budget uses it, via `escalatingStore`.

## Relationships
- `src/kernel/registry.ts`: the `AppModule` manifest declared there carries `RateLimitBudget` entries on its `rateLimits` field.
- `src/infrastructure/http/middlewares/rate-limit.ts`: `buildRateLimiter` consumes the shape. It is the one factory for all budgets, module-owned or infrastructure-owned.
- `src/infrastructure/http/config.ts`: infrastructure-owned budgets use the same type.
- `src/modules/notes/rate-limits.ts`: an example of a module declaring budgets.
- `src/types/index.ts`: the types barrel.
- `scripts/docs/generate-rate-limit-budgets.ts`: reads the descriptive fields (`name`, `keyedBy`, `bounds`, and so on) to generate the docs table and generated output.
- Tests that exercise the shape: `tests/cross-cutting/rate-limit-budgets.test.ts`, `tests/unit/infrastructure/http/middlewares/rate-limit-build.test.ts` and `tests/unit/kernel/module-config.test.ts`.

## Notes
- The file has a single type-only import, from `express`. It has no runtime code.
- `skip` and `skipSuccessfulRequests` are different: `skip` exempts a request entirely, while `skipSuccessfulRequests` still counts it, just not against the budget.
- A numeric `windowMs` is for budgets that need a window other than ordinary browsing. The two MFA challenge budgets are sized to the challenge's own lifetime.
