---
source: src/modules/notes/rate-limits.ts
source_sha256: acf22a19bcb17edf6e98ff46a16d493eada5bcf9b3080347e38883d52f2e6a9f
context_sha256: 8d29a354d3327d666fa3ebc7b9315dffae1929e55b98116ac43a491ee4664b2b
generated_at: 2026-12-24T04:27:09.782833+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/rate-limits.ts

## Purpose
Declares the notes module's rate-limit budgets as data and turns them into Express middleware. It currently defines a single budget: how many notes one caller may create per window. The file is marked as deletable if the module needs no budget (and its route mount).

## Key elements
- `CREATE_NOTE_BUDGET` (module-private): a `RateLimitBudget`. It spreads `notesRateLimitData.noteCreate` (imported from `./rate-limits.generated`), then `CREDENTIAL_OR_ACCOUNT_KEYING`.
- `createNoteLimiter`: a `RequestHandler` built with `buildRateLimiter(CREATE_NOTE_BUDGET)`. It is the budget for `POST /notes`.
- `notesRateLimits`: a `readonly RateLimitBudget[]` containing `CREATE_NOTE_BUDGET`. It is the module's declared list of budgets.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit.ts`: supplies `buildRateLimiter`, the shared builder every module uses, and `CREDENTIAL_OR_ACCOUNT_KEYING`.
- `src/types/rate-limit-budget.ts` (via `src/types/index.ts`, imported as `@types`): defines the `RateLimitBudget` type.
- `src/modules/notes/module.ts`: lists `notesRateLimits` on its `rateLimits`.
- `src/modules/notes/routes.ts`: this is where the `POST /notes` route would use `createNoteLimiter`. The file's docs say the limiter is for that route.
- `src/modules/notes/tests/unit/manifest.test.ts`: a neighbor in the dependency graph. The file doesn't show how it is used.

## Notes
- Keying is on the api-key credential, else the account, not the IP address. The route requires sign-in, and an address-keyed budget would let one noisy caller starve everyone behind the same address.
- A successful create spends the budget, because the abuse being guarded against is a well-formed write repeated.
- The limits themselves (the `noteCreate` data) live in the generated file, not here.
- More background is in `docs/understand/security.md#the-rate-limit-budgets`.
