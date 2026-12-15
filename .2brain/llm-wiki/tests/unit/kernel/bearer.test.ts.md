---
source: tests/unit/kernel/bearer.test.ts
source_sha256: 8ac7fbd71cefa863b3462ed025910a997c32487b52c64de2d419304ab10285eb
context_sha256: 427271a094bc6cbe435c518e1f856f7ca9b736610d9b73a6cc2984d2c198513d
generated_at: 2026-12-14T14:00:19.229338+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/bearer.test.ts

## Purpose
Unit tests for `bearerOf`, the single `Authorization: Bearer` header parser that both the guard and the logout flow use to read tokens. The tests pin down which header values yield a token and which yield nothing.

## Key elements
- **`bearerOf` accepted cases** (`it.each`):
  - `'Bearer abc.def'` returns `'abc.def'`.
  - `'bearer abc'` returns `'abc'`, so the scheme is case-insensitive.
  - `'BEARER   abc'` returns `'abc'`, so extra whitespace between the scheme and token is tolerated.
- **`bearerOf` rejected cases** (`it.each`): each of these returns `undefined`:
  - `undefined`
  - `''`
  - `'Basic abc'` (wrong scheme)
  - `'Bearer'` (no token)
  - `'Bearer a b'` (more than one token part)
  - `'Bearerabc'` (no separator)

## Relationships
- Imports `bearerOf` from `@kernel/cookies` (`src/kernel/cookies.ts`), the only module under test. The file's header comment says the guard and the logout both use this function.

## Notes
- Failure is signalled by returning `undefined`, not by throwing.
- The test only exercises header strings and `undefined`. It does not cover cookie handling or any other exports of `cookies.ts`.
