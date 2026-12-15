---
source: tests/unit/infrastructure/persistence/normalize-email.test.ts
source_sha256: da348226d42ede4e7adafa9c21c3387b12d5328eded98b68c78a0cf788d35daa
context_sha256: 696fe32659dc4b16babd079a3cd185a2b0bb749034309f3abecf527c65a8e4bd
generated_at: 2026-12-14T13:56:26.405430+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/normalize-email.test.ts

## Purpose
Unit tests for the email helpers in `@infrastructure/persistence/normalize-email`. They pin down two behaviors: `normalizeEmail` does simple cleanup, and `canonicalMailbox` folds addresses that deliver to the same mailbox into a single form.

## Key elements
- **`describe('normalizeEmail')`**
  - Trims surrounding whitespace and lowercases (`'  Ada@Example.com  '` → `'ada@example.com'`).
  - Is idempotent on an address that is already normalized.
- **`describe('canonicalMailbox')`**
  - A table-driven `it.each` checks that case, whitespace and `+tag` suffixes (including several, like `+a+b`) all fold to `ada@example.com`.
  - **Gmail rules:** dots in the local part are dropped, and `googlemail.com` becomes `gmail.com`. Other providers keep their dots (`a.da@example.com` is unchanged).
  - **Distinct mailboxes:** addresses that differ in local part or in domain must not collapse together (`ada` vs `bob`, `.com` vs `.org`).
  - **Malformed input:** `+tag@example.com` is returned as is, and `NoAtSign` is only lowercased (`noatsign`).
  - **Domain `+`:** a `+` in the domain is never stripped (`ada@exa+mple.com` is unchanged).

## Relationships
- Imports `normalizeEmail` and `canonicalMailbox` from `src/infrastructure/persistence/normalize-email.ts` through the `@infrastructure` path alias. That module is the only code under test, and the file has no other dependencies.

## Notes
- The tests use global `describe`, `it` and `expect`, so there are no test-framework imports.
- The comments in the file say Gmail is the only provider that ignores dots and aliases its domain.
- The comments also say an address with no `@` is left for validation to handle, not rejected by `canonicalMailbox`.
