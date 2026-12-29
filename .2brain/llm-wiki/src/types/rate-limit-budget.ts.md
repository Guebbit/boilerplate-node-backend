---
source: src/types/rate-limit-budget.ts
source_sha256: 7565b465c236fd708969cd955c86cb2950c04c13bf095d957ef8d6bfbc10d436
context_sha256: e2540fb10b8c045d27c03bb665b4be52ec7df1f6cdc4bf49f2ee46187ac80db4
generated_at: 2026-12-29T05:27:52.154219+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/rate-limit-budget.ts

## Purpose
Defines `RateLimitBudget`, the plain-data description of one rate-limit budget. Modules declare these on their manifest (`AppModule.rateLimits` in `@kernel/registry`), and `buildRateLimiter` (`@infrastructure/http/middlewares/rate-limit`) turns each one into an Express middleware. The file is in `src/types/` because infrastructure must build limiters from this shape but may not import from kernel. Types are erased at compile time, so this location avoids that restriction.

## Key elements
- `RateLimitBudget` (the only export) is an interface. Its required fields are:
  - `name`: row label for the generated table in `docs/understand/security.md`.
  - `namespace`: Redis/memory key prefix (see `rate-limit-store.ts`).
  - `environmentVariable`: the env var that overrides `defaultMax`.
  - `defaultMax`: the cap used when that env var is unset.
  - `windowMs`: a number in ms, or `'shared'` to read `NODE_RATE_LIMIT_WINDOW_MS`.
  - `keyedBy`: one-line description of what callers are bucketed by, for the table.
  - `bounds`: one line on what the budget limits and why. It lands in `rate-limits.generated.ts`, not in a docs table.
  - `audited`: `true` stores every refusal as an audit event. `'first'` stores the first refusal per key per window and only logs the rest.
- Optional fields:
  - `keyGenerator(request)`: custom bucketing key. If omitted, the caller's single address is used.
  - `skipSuccessfulRequests`: only requests that did not succeed spend the budget.
  - `skip(request)`: requests the budget never applies to. The global brake uses it to exempt `GET /livez` and `GET /readyz`.
  - `requestWasSuccessful(request, response)`: custom definition of success, for example "an `sk_` key resolved".
  - `requestPropertyName`: where `express-rate-limit` stores the counter on `request`, so a downstream gate can read it through `rateLimitInfoOf`.
  - `escalation: { doublings }`: each repeated lockout of the same key doubles in length, up to `doublings` times. The first lockout lasts `windowMs`, the next `2 × windowMs`, and so on. See `escalatingStore`.

## Relationships
- `src/kernel/registry.ts`: `AppModule.rateLimits` carries these budgets.
- `src/infrastructure/http/middlewares/rate-limit.ts`: `buildRateLimiter` consumes a budget and builds the limiter. Its build test is `tests/unit/infrastructure/http/middlewares/rate-limit-build.test.ts`.
- `src/infrastructure/http/config.ts`: infrastructure-owned budgets, such as the global brake, are built from the same shape.
- `src/modules/notes/rate-limits.ts`: an example of a module declaring its own budgets.
- `scripts/docs/generate-rate-limit-budgets.ts`: generates the docs table and `rate-limits.generated.ts`. This is why `name`, `keyedBy` and `bounds` are descriptive strings.
- `src/types/index.ts`: the types barrel.
- `tests/cross-cutting/rate-limit-budgets.test.ts` and `tests/unit/kernel/module-config.test.ts`: tests that touch these budgets.

## Notes
- This file holds data only. The behavior (middleware construction, audit emission, escalation) lives elsewhere.
- `skip` and `skipSuccessfulRequests` are different. `skip` exempts a request from the budget entirely. `skipSuccessfulRequests` still counts the request, but not against the budget.
- `escalation` is meant for per-account credential budgets.
