---
source: src/infrastructure/security/constant-time.ts
source_sha256: d037c0849d9d5602ccc6520a1a167f37b9bb9681114ff71ac8d355d4391757fa
context_sha256: 773e074bb572e7dfa543ef602f3b6225fc1047e428b467da5494a4074f862d03
generated_at: 2026-12-29T06:12:09.615275+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/constant-time.ts

## Purpose
Provides the repo's single constant-time string comparison primitive. Any check of a static credential (shared key, credential hash, signature, one-time code) is meant to use it instead of `===`, which leaks how many leading bytes matched through response timing.

## Key elements
- `constantTimeEqual(a, b): boolean` is the only export. It returns whether two strings are equal by comparing their SHA-256 digests with `timingSafeEqual`.
- `digestOf` is a private helper that returns the SHA-256 digest of a string as a 32-byte `Buffer`.

## Relationships
- `tests/unit/infrastructure/security/constant-time.test.ts` is the unit test for this module.
- The neighbors listed below are in the dependency graph with this file. The file itself only shows that it is a shared primitive meant for credential checks, so I can't say how each one uses it:
  - `src/infrastructure/security/opaque-credential.ts`
  - `src/modules/account/services/two-factor-lockout.ts`
  - `src/modules/account/session/device-cookie.ts`
  - `src/modules/account/two-factor/delivered-codes.ts`
  - `src/modules/observability/metrics-scraper.ts`

## Notes
- Both inputs are hashed first, so the compared buffers are always 32 bytes. This removes the length oracle that a `a.length === b.length && timingSafeEqual(a, b)` check would leak through its `&&` short-circuit. It also means `timingSafeEqual` never throws on mismatched lengths.
- The approach follows the "double HMAC" strategy from the Paragon Initiative blog post linked in the source. The code uses plain SHA-256, not an HMAC.
- Don't hand-roll `===` or length-checked comparisons for secrets. Call `constantTimeEqual`.
