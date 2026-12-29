---
source: src/infrastructure/persistence/normalize-email.ts
source_sha256: 83e0f7ee7ab367730508836dd696e57eb0acd8d8267f6ad0591cbb7dab3a0d79
context_sha256: 03a2016ac1a520053051509b12f22a47289774ef3fcb1e0398ca5716de030cc7
generated_at: 2026-12-29T06:10:48.512972+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/normalize-email.ts

## Purpose
Defines the single email normalisation used across the app (trim, then lowercase), plus a stricter "mailbox" canonicalisation used only for budgets. It is shared so that different casings of one address never look like two callers or two rows, whether the address is cast in a module schema, used as a budget key, or looked up at login.

## Key elements
- `normalizeEmail(email)`: returns `email.trim().toLowerCase()`. This is the only normalisation the app applies to stored, looked-up or compared addresses.
- `canonicalMailbox(email)`: returns the `local@domain` mailbox an address delivers to. It starts from `normalizeEmail`, then:
  - drops the `+tag` from the local part;
  - for `gmail.com` and `googlemail.com`, removes dots from the local part and rewrites the domain to `gmail.com`.
- `DOT_INSENSITIVE_DOMAINS` (private): the set `gmail.com` and `googlemail.com`.

## Relationships
The neighbor list contains no per-file detail, so only these relationships can be stated:
- Its neighbors include the rate limiter (`http/middlewares/rate-limit.ts`), `job-store.ts`, and the account modules (`emails.ts`, `mail-budget.ts`, `services/email-change.ts`, `session/device-cookie.ts`, `session/login-observability.ts`). The module doc says infrastructure budgets keyed on a submitted address use this normalisation.
- `users/services/create.ts` and `users/services/personal-data-subject.ts` are also neighbors. The module doc says other modules' email fields should cast the same way as a login lookup.
- `tests/unit/infrastructure/persistence/normalize-email.test.ts` and `tests/cross-cutting/normalize-email-conformance.test.ts` test this file.

## Notes
- Use `canonicalMailbox` only for budgets. Never use it for storage or uniqueness: `a@x` and `a+shop@x` may legitimately be separate accounts, and rewriting a stored address would change who the account says it is.
- `canonicalMailbox` drops a tag only when a non-empty local part comes before the `+`, so `+@x` is left unchanged. It also returns the normalised input unchanged if there is no `@` or the `@` is at index 0.
- The `+` is searched from the start of the string. A `+` that sits after the last `@` is ignored.
