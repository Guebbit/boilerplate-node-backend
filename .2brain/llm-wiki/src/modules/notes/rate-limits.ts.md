---
source: src/modules/notes/rate-limits.ts
source_sha256: b4c94f2597af85585863c1254aa491adf31402e5318df71c1aef447575abb87b
context_sha256: 8d29a354d3327d666fa3ebc7b9315dffae1929e55b98116ac43a491ee4664b2b
generated_at: 2026-12-14T12:01:28.440406+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/rate-limits.ts

## Purpose
Declares the notes module's rate-limit budgets as data and turns them into Express middleware. The module has one budget: a per-account limit on creating notes. The file is a template-style module file. Its header says to delete it if the module needs no budget and no route mount.

## Key elements
- `CREATE_NOTE_BUDGET` (not exported): a `RateLimitBudget` built by spreading `notesRateLimitData.noteCreate` (from `./rate-limits.generated`) and then `ACCOUNT_KEYING`. The limits come from the generated data, and the keying makes the budget per account.
- `createNoteLimiter`: a `RequestHandler` made by `buildRateLimiter(CREATE_NOTE_BUDGET)`. It is the middleware for `POST /notes`.
- `notesRateLimits`: a readonly array holding `CREATE_NOTE_BUDGET`. It is the module's declared budgets, listed on `module.ts`'s `rateLimits`.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit.ts`: provides `buildRateLimiter`, the one shared limiter factory, and `ACCOUNT_KEYING`.
- `src/types/rate-limit-budget.ts` (re-exported via `src/types/index.ts`, imported as `@types`): defines the `RateLimitBudget` type.
- `src/modules/notes/module.ts`: lists `notesRateLimits` as its `rateLimits`.
- `src/modules/notes/routes.ts`: applies `createNoteLimiter` to the `POST /notes` route, as the doc comment indicates.
- `src/modules/notes/tests/unit/manifest.test.ts`: a related unit test in the module's manifest tests. The file content doesn't show how it uses this file.

## Notes
- The budget is keyed on the account, not the address. The route requires sign-in, and an address-keyed budget would let one noisy account starve others behind the same address.
- A successful create spends the budget. The doc comment explains that the abuse being limited is a well-formed write repeated.
- More background is in `docs/understand/security.md#the-rate-limit-budgets`.
