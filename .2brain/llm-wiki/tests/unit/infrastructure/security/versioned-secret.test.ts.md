---
source: tests/unit/infrastructure/security/versioned-secret.test.ts
source_sha256: 7aa0823bcb536a8332e361712ef12dc405f12ae851212981773de017d9721b68
context_sha256: 84e43389972f110eea86b243654f23433922986ac3655b7fefd405607c9e514b
generated_at: 2026-12-14T13:58:43.291478+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/security/versioned-secret.test.ts

## Purpose
Unit tests for the versioned AES-256-GCM secret helpers in `src/infrastructure/security/versioned-secret.ts`. Modules that wrap these helpers only test a simple round trip. The crypto, key-ring lookup and version-mismatch behaviour are tested once, here.

## Key elements
- **Fixtures**: `KEY` (`v1` / `test-key-material`), `RING` (a ring holding only `KEY`) and `BIND` (`purpose: 'pii'`, `aad: 'tests:field:1'`).
- **`encryptVersionedSecret` / `decryptVersionedSecret`**:
  - Round trip, and the plaintext never appears in the ciphertext.
  - The ciphertext format is `version:iv:tag:data`, four colon-delimited parts.
  - A fresh IV means the same plaintext gives different ciphertexts each time.
  - An unknown key version throws `Unknown <label> key version: <v>`.
  - A tampered ciphertext or tag throws `unable to authenticate data`.
  - A truncated auth tag is rejected with an "authentication tag length" error.
  - Rotation: encryption uses the first (newest) ring entry. Old rows still decrypt while their key stays in the ring. Rows whose key was dropped fail loudly.
- **`parseVersionedKeyRing`**:
  - An unset value gives an empty ring.
  - Each key's version is a stable 16-character hex fingerprint of that key. It differs between keys and never contains a colon.
  - Keys are read newest first, and a written `name:` prefix is ignored.
  - Two keys written with the same prefix (`v1:`) no longer collide. Old rows still open, and new rows are stamped with the first key's fingerprint.
  - The AAD binding is enforced: a ciphertext moved to a different `aad` fails authentication.
  - The `purpose` is enforced: a different purpose (the HKDF label) also fails authentication.
- **`keyVersionOf` / `rewrapVersionedSecret`**:
  - `keyVersionOf` reads the stamped version.
  - `rewrapVersionedSecret` moves a value onto the newest key, keeping the plaintext and binding.
  - A value already on the newest key is returned byte for byte unchanged.
  - A value with the wrong binding is refused rather than re-encrypted.

## Relationships
Imports `encryptVersionedSecret`, `decryptVersionedSecret`, `parseVersionedKeyRing`, `rewrapVersionedSecret`, `keyVersionOf` and the types `SecretBinding` and `VersionedKey` from `@infrastructure/security/versioned-secret` (`src/infrastructure/security/versioned-secret.ts`). That module is the only thing under test.

## Notes
- The fourth argument to `decryptVersionedSecret` and `rewrapVersionedSecret` is a label (`'test'`, `'widget'`, `'TOTP'`). It appears in the error messages, for example `Unknown widget key version: v99`.
- The binding and purpose tests (wrong `aad`, wrong `purpose`) sit in the `parseVersionedKeyRing` describe block even though they exercise decryption.
- The tamper test flips the second-to-last character of the data segment.
