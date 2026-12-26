---
source: src/infrastructure/security/constant-time.ts
source_sha256: 1db0330b659d2eec9ab8466b826430ddf266f140ca58b341c573c537dd8ec28d
context_sha256: 773e074bb572e7dfa543ef602f3b6225fc1047e428b467da5494a4074f862d03
generated_at: 2026-12-24T23:46:41.189007+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/constant-time.ts

## Purpose
Provides the repo's single constant-time string comparison primitive. Static-credential checks (metrics scraper token, api-key hash, webhook signature, 2FA code) are meant to use it instead of `===`. `===` leaks how many leading bytes matched through response timing.

## Key elements
- `constantTimeEqual(a: string, b: string): boolean` is the only export. It returns whether the two strings are equal by running `timingSafeEqual` on their digests.
- `digestOf` (module-private) returns the SHA-256 digest of a string as a 32-byte `Buffer`.

## Relationships
- Neighbors in the dependency graph are `opaque-credential.ts`, `two-factor-lockout.ts`, `device-cookie.ts`, `delivered-codes.ts` and `metrics-scraper.ts`. They fit the credential-check use cases named in the module doc, but this file does not import any of them. It depends only on `node:crypto`.
- `tests/unit/infrastructure/security/constant-time.test.ts` is the unit test for this module.

## Notes
- **Double-hash design:** A plain `a.length === b.length && timingSafeEqual(a, b)` leaks length equality through the `&&` short-circuit. Hashing both inputs first gives two fixed 32-byte buffers. This removes the length oracle, and `timingSafeEqual` never throws on mismatched lengths.
- No branch runs on the raw inputs.
- The comparison is on SHA-256 digests, not the raw strings. Equal strings always match, and different strings match only on a SHA-256 collision.
