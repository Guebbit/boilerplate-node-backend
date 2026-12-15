---
source: src/infrastructure/security/constant-time.ts
source_sha256: 1db0330b659d2eec9ab8466b826430ddf266f140ca58b341c573c537dd8ec28d
context_sha256: d7a98ba7d86f266cb1f6755c6ba67e0a3a34f739bc97db8cfdc9c212719ea081
generated_at: 2026-12-14T10:56:38.751836+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/constant-time.ts

## Purpose
Provides the repo's single constant-time string comparison primitive. Static-credential checks (metrics scraper token, api-key hash, webhook signature, 2FA code) must use it instead of `===`, which leaks how many leading bytes matched through response timing.

## Key elements
- `constantTimeEqual(a, b)` — the only export. Returns a boolean indicating whether the two strings are equal, computed in constant time.
- `digestOf(value)` — module-private helper that returns the SHA-256 digest (32-byte `Buffer`) of a string.

## Relationships
- Per the file's own module doc, it exists for the checks that compare metrics scraper tokens, api-key hashes, webhook signatures and 2FA codes. The neighbors in those areas are the likely consumers, but the file itself doesn't import or name them:
  - `src/modules/observability/metrics-scraper.ts`
  - `src/modules/api-keys/credentials.ts`
  - `src/modules/account/two-factor/delivered-codes.ts`
  - `src/modules/account/services/two-factor-lockout.ts`
  - `src/modules/account/session/device-cookie.ts`
- `tests/unit/infrastructure/security/constant-time.test.ts` is the unit test for it.
- Its only dependencies are `createHash` and `timingSafeEqual` from `node:crypto`.

## Notes
- It hashes both inputs with SHA-256 before calling `timingSafeEqual`, rather than checking `a.length === b.length` first. A length check short-circuits and leaks whether the lengths match, which matters for variable-length secrets such as bearer tokens.
- Both digests are always 32 bytes, so `timingSafeEqual` never throws on mismatched lengths, and no branch runs on the raw inputs.
- The hash is unkeyed SHA-256 (`createHash`, not an HMAC), even though the linked article describes a double-HMAC strategy.
