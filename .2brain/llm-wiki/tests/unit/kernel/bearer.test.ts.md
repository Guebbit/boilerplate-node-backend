---
source: tests/unit/kernel/bearer.test.ts
source_sha256: 8ac7fbd71cefa863b3462ed025910a997c32487b52c64de2d419304ab10285eb
context_sha256: 427271a094bc6cbe435c518e1f856f7ca9b736610d9b73a6cc2984d2c198513d
generated_at: 2026-12-14T09:16:04.330041+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/bearer.test.ts

## Purpose
Unit tests for `bearerOf`, the single `Authorization: Bearer` header parser that both the guard and the logout read with. The tests pin down which header values yield a token and which yield nothing.

## Key elements
- **Accepted cases** (`it.each`): `'Bearer abc.def'` → `'abc.def'`; `'bearer abc'` → `'abc'`; `'BEARER   abc'` → `'abc'`. The scheme name is case-insensitive, and extra whitespace between the scheme and the token is tolerated.
- **Rejected cases** (`it.each`): `undefined`, `''`, `'Basic abc'`, `'Bearer'`, `'Bearer a b'` and `'Bearerabc'` must all return `undefined`. That covers a missing header, a different scheme, a missing token, a token containing a space, and no separator after the scheme.

## Relationships
- Imports `bearerOf` from `@kernel/cookies` (`src/kernel/cookies.ts`) and tests it directly, with no mocks.

## Notes
- The header argument may be `undefined`, so `bearerOf` takes an optional string.
- The "nothing" result is `undefined`, not `null` or an empty string. The tests use `toBeUndefined()`.
