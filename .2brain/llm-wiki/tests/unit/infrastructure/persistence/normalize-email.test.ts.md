---
source: tests/unit/infrastructure/persistence/normalize-email.test.ts
source_sha256: da348226d42ede4e7adafa9c21c3387b12d5328eded98b68c78a0cf788d35daa
context_sha256: 696fe32659dc4b16babd079a3cd185a2b0bb749034309f3abecf527c65a8e4bd
generated_at: 2026-12-14T09:12:33.772684+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/normalize-email.test.ts

## Purpose
Unit tests for the two email helpers in `@infrastructure/persistence/normalize-email`. They pin down the difference between simple normalization (trim and lowercase) and canonicalization of an address to a single mailbox identity (plus-tag stripping, Gmail-specific rules).

## Key elements
- **`describe('normalizeEmail')`**: checks that surrounding whitespace is trimmed and the address lowercased, and that an already-normalized address is returned unchanged (idempotent).
- **`describe('canonicalMailbox')`**, which covers:
  - A table-driven `it.each` showing that case differences, a `+tag`, multiple `+a+b` tags, and surrounding whitespace all fold to one lowercase mailbox (e.g. `'  ADA+Tag@Example.COM '` → `ada@example.com`).
  - Gmail-only rules: dots in the local part are dropped and `googlemail.com` becomes `gmail.com`. For other domains, dots are kept (`a.da@example.com` stays as is).
  - Distinct mailboxes stay distinct: a different local part or a different domain gives a different result.
  - Malformed input is only lowercased: a leading `+` (`+tag@example.com`) is not stripped, and an address with no `@` (`NoAtSign` → `noatsign`) is left to validation elsewhere.
  - A `+` in the domain part is never touched (`ada@exa+mple.com`).

## Relationships
- Imports `canonicalMailbox` and `normalizeEmail` from `src/infrastructure/persistence/normalize-email.ts` (via the `@infrastructure` alias) and tests them directly. It has no other dependencies.

## Notes
- The test names and comments state the design intent. Canonicalization is meant to identify one mailbox, so provider-specific rules (dots, `googlemail.com`) apply only to Gmail.
- Malformed addresses are deliberately not rejected by `canonicalMailbox`. The test comment says validation is handled elsewhere.
- `describe`, `it` and `expect` are used without imports, so they come from a global test runner configuration.
