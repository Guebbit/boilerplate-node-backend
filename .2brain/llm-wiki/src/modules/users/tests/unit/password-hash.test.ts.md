---
source: src/modules/users/tests/unit/password-hash.test.ts
source_sha256: dee90292638a6f0322e68de81479437b50d3390210fb046f8654a9c08bb8dd2a
context_sha256: 9020aeb169232c9cf4217696c1aaf09e13e1d4046338c2e71f3bb2cf361bd6a7
generated_at: 2026-12-14T12:31:20.988357+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/unit/password-hash.test.ts

## Purpose
Unit tests for the `password-hash` module, which implements argon2id hashing using `node:crypto` with its own PHC string format and constant-time comparison. The tests pin down the properties that matter: a round trip works, a wrong password is refused, there is no 72-byte limit (the bcrypt behaviour this replaced), every hash is salted, and a stored value that isn't an argon2id string is refused instead of throwing.

## Key elements
- **`describe('hashPassword')`**
  - The output matches a PHC string with `$argon2id$v=19$m=19456,t=2,p=1$<22-char salt>$<43-char tag>`.
  - Hashing the same password twice in parallel gives different strings, so each hash has its own salt.
  - `hashPasswordSync` returns the same shape. A comment says it exists for the one import-time decoy.
- **`describe('verifyPassword')`**
  - Accepts the right password and refuses a wrong one.
  - Verifies a hash made by `hashPasswordSync` (the decoy case).
  - Has no 72-byte limit: passwords that share their first 72 bytes but differ afterwards do not match, and neither does the bare 72-byte prefix.
  - Handles multi-byte passwords (`pässwörd-日本語`), where changing one character (`ä` to `a`) fails verification.
  - Reads the cost from the stored hash. The test builds a cheaper hash by hand with `argon2Sync` (m=8192, t=1, p=1, 16-byte salt, 32-byte tag) to stand in for an older version's hash, and it still verifies.
  - `it.each` cases return `false` without throwing for a bcrypt hash, an empty string, an `argon2i` hash and plaintext.

## Relationships
- Imports `hashPassword`, `hashPasswordSync` and `verifyPassword` from `src/modules/users/password-hash.ts`, the only module under test.
- Imports `argon2Sync` and `randomBytes` from `node:crypto` dynamically in one test, to hand-build a hash independent of the module's own cost constants.

## Notes
- The expected PHC format (`v=19`, `m=19456,t=2,p=1`, unpadded base64) is hard-coded in the regexes. A change to the module's cost parameters or encoding will fail these tests.
- The hand-built hash strips `=` padding from the base64 salt and tag to match the PHC format.
- The tests use the global `describe`/`it` (Jest-style) with no explicit imports.
