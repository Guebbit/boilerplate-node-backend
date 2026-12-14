---
source: src/modules/notes/rate-limits.ts
source_sha256: b4c94f2597af85585863c1254aa491adf31402e5318df71c1aef447575abb87b
context_sha256: 8d29a354d3327d666fa3ebc7b9315dffae1929e55b98116ac43a491ee4664b2b
generated_at: 2026-12-14T08:15:16.935580+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/rate-limits.ts

## Purpose
Declares the notes module's rate-limit budgets as data and turns them into Express middleware using the shared `buildRateLimiter`. Currently it defines a single budget: a per-account limit on creating notes.

## Key elements
- `CREATE_NOTE_BUDGET` (module-private): a `RateLimitBudget` built by spreading `notesRateLimitData.noteCreate` (from `./rate-limits.generated`) and then `ACCOUNT_KEYING`. The data supplies the limit values, and the keying makes it per-account.
- `createNoteLimiter`: a `RequestHandler` produced by `buildRateLimiter(CREATE_NOTE_BUDGET)`. It is the limiter for `POST /notes`.
- `notesRateLimits`: a `readonly RateLimitBudget[]` containing `CREATE_NOTE_BUDGET`. It is the module's declared list of budgets.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit.ts`: provides `buildRateLimiter` and `ACCOUNT_KEYING`, which this file uses.
- `src/types/rate-limit-budget.ts` / `src/types/index.ts`: define the `RateLimitBudget` type, imported via the `@types` alias.
- `src/modules/notes/module.ts`: lists `notesRateLimits` on its `rateLimits`.
- `src/modules/notes/routes.ts`: mounts `createNoteLimiter` on the create route (`POST /notes`).
- `src/modules/notes/tests/unit/manifest.test.ts`: a related test in the module's unit tests. The file content doesn't show how it uses this file.

## Notes
- The budget is keyed on the account, not the address. The route requires sign-in, so an address-keyed budget would let one noisy account starve others behind the same address.
- A successful create spends the budget, because the abuse being guarded against is repeated well-formed writes.
- Per the header, delete this file if the module needs no budget, along with its route mount. Further background is in `docs/understand/security.md#the-rate-limit-budgets`.
