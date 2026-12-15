---
source: src/infrastructure/persistence/normalize-email.ts
source_sha256: 83e0f7ee7ab367730508836dd696e57eb0acd8d8267f6ad0591cbb7dab3a0d79
context_sha256: b2b7358042aaf1e6db02f69e350834ba574a0e98e18f4df7f3ca4c131e0fea4e
generated_at: 2026-12-14T10:53:10.521114+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/normalize-email.ts

## Purpose
Defines the single email normalisation used across the app before an address is stored, looked up or compared: trim, then lowercase. It also provides a stricter "mailbox" canonicalisation used only for budgets (rate limits and similar), so that variants of one inbox can't be treated as separate callers.

## Key elements
- `normalizeEmail(email)`: returns `email.trim().toLowerCase()`. This is the one normalisation for storage, lookup and comparison.
- `canonicalMailbox(email)`: normalises the address, then drops a `+tag` from the local part and returns `local@domain`. For `gmail.com` and `googlemail.com` it also removes dots from the local part and rewrites the domain to `gmail.com`.
- `DOT_INSENSITIVE_DOMAINS` (module-private): the set `gmail.com` / `googlemail.com`.

## Relationships
Neighbors in the dependency graph include HTTP rate-limit middleware, the job store, account email/mail-budget/email-change services, device-cookie and login-observability session code, and the users personal-data-subject service. The file's own doc comments say the helper is shared by schema-level casts, infrastructure budgets keyed on a submitted address, and other modules' email fields. I can't tell from this file which neighbor uses `normalizeEmail` and which uses `canonicalMailbox`.

Two test files cover it: `tests/unit/infrastructure/persistence/normalize-email.test.ts` and `tests/cross-cutting/normalize-email-conformance.test.ts`.

## Notes
- `canonicalMailbox` is for budgets only. It must never be used for storage or uniqueness. `a@x` and `a+shop@x` may legitimately be separate accounts, and rewriting a stored address would change who the account says it is.
- A tag is dropped only after a non-empty local part, so `+@x` is left as is.
- If the input has no `@` or the `@` is at index 0 (`lastIndexOf('@') < 1`), `canonicalMailbox` returns the normalised string unchanged.
- The tag is found with the first `+` in the string. It is stripped only if that `+` falls after position 0 and before the last `@`.
- A `googlemail.com` address is rewritten to `gmail.com` in the output.
