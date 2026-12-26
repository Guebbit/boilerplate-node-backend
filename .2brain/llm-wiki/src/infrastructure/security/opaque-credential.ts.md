---
source: src/infrastructure/security/opaque-credential.ts
source_sha256: d83f96022bce6f667c5d718c03b4ccb1a5b1588e8e070ef9014b15b685dfbf30
context_sha256: 2c8128450b6d076fe9bcd5505f3e20be63799cfb9b0ed789ac249970089114dc
generated_at: 2026-12-24T23:46:57.089367+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/opaque-credential.ts

## Purpose
The generic half of a long-lived opaque credential (e.g. `sk_…`, `pat_…`). It mints credentials, parses them by position, verifies their digest, and computes the one-year ceiling on their life. Each credential module supplies its own prefix and keeps its own row and names.

## Key elements
- `MintedCredential` — interface with `plaintext` (shown to the caller once), `publicPrefix`, and `hash` (the last two are what gets stored).
- `mintOpaqueCredential(kindPrefix)` — returns `<kindPrefix><publicPrefix>_<secret>`. The public prefix is `randomBytes(6)` as base64url, always 8 characters. The secret is `randomBytes(32)` as base64url. The hash is `hashToken(plaintext)`.
- `parseOpaqueCredential(kindPrefix, token)` — a cheap first rejection that runs before any lookup or hashing. It returns `{ publicPrefix }`, or `undefined` if the token lacks the kind prefix, is too short, or has no `_` right after the 8-character prefix.
- `verifyOpaqueCredential(plaintext, storedHash)` — hashes the plaintext and compares it to the stored hash with `constantTimeEqual`.
- `latestExpiry(now = new Date())` — returns `now` plus one calendar year, using `setFullYear` rather than a day count. `now` is injectable for tests.

## Relationships
- `src/infrastructure/security/hash-token.ts` — `hashToken` produces the stored digest at mint time and the digest compared at verify time.
- `src/infrastructure/security/constant-time.ts` — `constantTimeEqual` does the digest comparison.
- `src/modules/api-keys/credentials.ts` and `src/modules/personal-tokens/credentials.ts` — the per-kind credential modules that pass their own prefix. The services in `src/modules/api-keys/services/api-keys.ts` and `src/modules/personal-tokens/services/personal-tokens.ts` sit alongside them in the graph.
- Tests: `tests/unit/infrastructure/security/opaque-credential.test.ts` (this file directly), `src/modules/personal-tokens/tests/unit/credentials.test.ts`, and `src/modules/api-keys/tests/integration/outcomes.test.ts`.

## Notes
- Storage is a plain sha256 digest, not encryption or a slow hash. With 256 bits of random secret there is no search space for a slow hash to make expensive, the same reasoning as `hashToken`.
- The prefix is sliced by fixed length instead of splitting on `_`, because base64url can itself contain `_`.
- The public prefix is stored and indexed so verification takes one lookup. It is not secret.
- Hashing before comparing makes both sides the same length, whatever length was presented.
