---
source: src/modules/notes/rate-limits.ts
source_sha256: acf22a19bcb17edf6e98ff46a16d493eada5bcf9b3080347e38883d52f2e6a9f
context_sha256: 8d29a354d3327d666fa3ebc7b9315dffae1929e55b98116ac43a491ee4664b2b
generated_at: 2026-12-25T00:23:54.286017+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/rate-limits.ts

## Purpose
Declares the notes module's rate-limit budgets as data and turns them into Express middleware. It exists so the module's limits are listed on `module.ts` (as `rateLimits`) and enforced through the shared `buildRateLimiter` that every module uses. Currently it defines one budget: how many notes a caller may create per window.

## Key elements
- `CREATE_NOTE_BUDGET` (private): a `RateLimitBudget` that spreads the generated `notesRateLimitData.noteCreate` data together with `CREDENTIAL_OR_ACCOUNT_KEYING`.
- `createNoteLimiter`: an Express `RequestHandler` built with `buildRateLimiter(CREATE_NOTE_BUDGET)`. It is the limiter for `POST /notes`.
- `notesRateLimits`: a readonly array of the module's budgets (currently just `CREATE_NOTE_BUDGET`). It is listed on `./module.ts`'s `rateLimits`.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit.ts`: supplies `buildRateLimiter` and `CREDENTIAL_OR_ACCOUNT_KEYING`.
- `src/types/rate-limit-budget.ts` (re-exported via `src/types/index.ts` and imported as `@types`): defines the `RateLimitBudget` type.
- `src/modules/notes/module.ts`: consumes `notesRateLimits` as the module's declared budgets.
- `src/modules/notes/routes.ts`: mounts `createNoteLimiter` on `POST /notes`.
- `src/modules/notes/tests/unit/manifest.test.ts`: a neighbor in the dependency graph. The file doesn't show how the test uses this module.

## Notes
- The budget is keyed on the api-key credential, falling back to the account, and not on the address. The route requires sign-in, and an address-keyed budget would let one noisy caller starve everyone behind the same address.
- A successful create spends the budget. The concern is a well-formed write repeated, not failed requests.
- If the module needs no budget, the file header says to delete this file along with its route mount.
- More background is in `docs/understand/security.md#the-rate-limit-budgets`.
