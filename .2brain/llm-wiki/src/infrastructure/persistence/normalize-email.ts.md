---
source: src/infrastructure/persistence/normalize-email.ts
source_sha256: 83e0f7ee7ab367730508836dd696e57eb0acd8d8267f6ad0591cbb7dab3a0d79
context_sha256: bccd5b48daa808ed616e074f7d4926f8946496879ae35e030cccf5d7cdbee525
generated_at: 2026-12-14T08:01:31.673666+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/normalize-email.ts

## Purpose
Defines the single normalisation applied to email addresses across the app (trim, then lowercase), so that different casings of one address are never treated as different callers or different rows. It also provides a separate, stricter "mailbox" canonicalisation intended only for budgets such as rate limits.

## Key elements
- `normalizeEmail(email)`: returns `email.trim().toLowerCase()`. This is the one normalisation for storage, lookup and comparison, including schema-level casts and login lookups.
- `canonicalMailbox(email)`: returns the mailbox an address delivers to, as `local@domain`. It normalises with `normalizeEmail`, drops a `+tag` after a non-empty local part, and removes dots from the local part for Gmail domains. `googlemail.com` is rewritten to `gmail.com`.
- `DOT_INSENSITIVE_DOMAINS` (module-private): the set `gmail.com` and `googlemail.com`, used to decide dot-stripping and domain rewriting.

## Relationships
- `src/infrastructure/http/middlewares/rate-limit.ts` and `src/infrastructure/persistence/job-store.ts` are neighbors in the dependency graph. The file's doc comments describe budgets keyed on a submitted address as a consumer of this normalisation, but the file itself does not show which function each one uses.
- `tests/unit/infrastructure/persistence/normalize-email.test.ts` and `tests/cross-cutting/normalize-email-conformance.test.ts` are the tests covering this module.

## Notes
- `canonicalMailbox` is for budgets only. Never use it for storage or uniqueness: `a@x` and `a+shop@x` may legitimately be separate accounts, and rewriting a stored address would change the identity the account claims.
- Addresses with no `@`, or with `@` at index 0 (`at < 1`), are returned as the normalised string unchanged.
- A `+` is treated as a tag separator only if it comes after the first character and before the last `@`. So `+@x` stays as it is.
- `canonicalMailbox` splits on the last `@`.
- Dot removal and the `googlemail.com` to `gmail.com` rewrite apply only to the two listed domains. Other domains keep their dots and domain.
