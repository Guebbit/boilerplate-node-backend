---
source: tests/unit/infrastructure/security/versioned-secret.test.ts
source_sha256: 7aa0823bcb536a8332e361712ef12dc405f12ae851212981773de017d9721b68
context_sha256: 84e43389972f110eea86b243654f23433922986ac3655b7fefd405607c9e514b
generated_at: 2026-12-14T09:14:45.602863+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/security/versioned-secret.test.ts

## Purpose
Unit tests for `src/infrastructure/security/versioned-secret.ts`, which provides AES-256-GCM encryption at rest with key versioning. Per the header comment, each module's thin wrapper is tested separately for a round trip. The crypto, key-ring lookup, and version-mismatch behaviour are tested once, here.

## Key elements
- **Fixtures**: `KEY` (`{ version: 'v1', key: 'test-key-material' }`), `RING` (a ring holding only `KEY`), and `BIND` (`{ purpose: 'pii', aad: 'tests:field:1' }`).
- **`encryptVersionedSecret` / `decryptVersionedSecret`** tests:
  - Round trip works, and the plaintext never appears in the ciphertext.
  - The ciphertext is `version:iv:tag:data`, which is 4 colon-separated parts starting with `v1:`.
  - A fresh IV makes each ciphertext differ.
  - An unknown key version throws `Unknown <label> key version: vX`.
  - Tampered data throws `unable to authenticate data`.
  - A truncated auth tag throws an `authentication tag length` error.
  - Rotation: encryption uses the first ring entry, and old rows still decrypt against the entry they were written under. A row whose key was dropped from the ring fails loudly.
- **`parseVersionedKeyRing`** tests:
  - An unset env var gives an empty ring.
  - Each key is labelled by a 16-hex-character fingerprint of itself. The label is stable for one key, differs between keys, and contains no colon.
  - The ring is ordered newest first.
  - A written `name:` prefix is ignored, so keys with the same prefix no longer collide.
  - A wrong AAD fails authentication.
  - A different `purpose` (the HKDF label) fails authentication.
- **`keyVersionOf` / `rewrapVersionedSecret`** tests:
  - The stamped version is read from the ciphertext.
  - Rewrap moves a value onto the newest key with the same plaintext and binding.
  - A value already on the newest key is returned byte-for-byte unchanged.
  - A wrong binding is refused rather than re-encrypted.

## Relationships
Imports `encryptVersionedSecret`, `decryptVersionedSecret`, `parseVersionedKeyRing`, `rewrapVersionedSecret`, `keyVersionOf`, and the types `SecretBinding` and `VersionedKey` from `@infrastructure/security/versioned-secret` (`src/infrastructure/security/versioned-secret.ts`). That module is the only unit under test.

## Notes
- The fourth argument to decrypt and rewrap (`'test'`, `'widget'`, `'TOTP'`) is a label that appears in error messages.
- `SecretBinding` has two parts. `aad` ties a ciphertext to a specific row or field. `purpose` separates key derivation between rings.
- The tests that check authentication-tag length and tampering match on Node crypto error text (`unable to authenticate data`, `authentication tag length`). They may be sensitive to the runtime.
- The tests under `describe('parseVersionedKeyRing')` for AAD and purpose mismatch exercise `decryptVersionedSecret` directly rather than the parser.
