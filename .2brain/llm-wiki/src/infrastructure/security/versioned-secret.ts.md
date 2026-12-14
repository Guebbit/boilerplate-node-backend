---
source: src/infrastructure/security/versioned-secret.ts
source_sha256: da842a3ecf5b8df28092bcb15841be5e9598ea45f1ae047192be235b6c329ec4
context_sha256: ee9b6e2a7310614e54e9d2a3931793285bfdb25be210315f2187dd69a9ebf799
generated_at: 2026-12-14T08:05:39.427214+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/versioned-secret.ts

## Purpose
Shared AES-256-GCM encryption-at-rest for secrets that need key rotation. Each ciphertext is stamped with a version label (a fingerprint of the key that wrote it), so after a rotation old rows can still be decrypted with their original key while new writes use the newest key. The same code backs several wrappers (PII, TOTP via `NODE_TOTP_ENCRYPTION_KEY`, webhook secrets via `NODE_WEBHOOK_SECRET_ENCRYPTION_KEY`), differing only in key and purpose.

## Key elements
- `VersionedKey` — `{ version, key }`: a configured secret plus its fingerprint label.
- `parseVersionedKeyRing(raw)` — parses a comma-separated, newest-first env string into `VersionedKey[]`. An optional `name:` prefix on an entry is dropped. The version is derived from the key, never written by the operator. Empty or undefined input gives an empty ring.
- `SecretPurpose` — `'pii' | 'totp' | 'webhook-secret'`; used as the HKDF `info` label for domain separation.
- `SecretBinding` — `{ purpose, aad }`: the HKDF label plus GCM associated data (e.g. `<collection>:phone:<user _id>`), which ties a ciphertext to its row and field.
- `encryptVersionedSecret(plaintext, ring, binding)` — always encrypts under `ring[0]`. Uses a random 12-byte IV and returns `<version>:<iv-hex>:<tag-hex>:<ciphertext-hex>`.
- `keyVersionOf(stored)` — returns the version prefix of a stored value, for rotation jobs to count by.
- `decryptVersionedSecret(stored, ring, binding, label)` — finds the ring entry by the ciphertext's stamped version (ring order doesn't matter), then decrypts with the same binding. `label` only names the secret in the unknown-version error.
- `rewrapVersionedSecret(stored, ring, binding, label)` — moves a value onto `ring[0]`. A value already on the newest key is returned byte-for-byte unchanged, so re-encryption jobs are idempotent.

## Relationships
- `src/infrastructure/security/subkey.ts` — `deriveSubkey` stretches the operator's string into the 32-byte AES key with HKDF-SHA256 using `purpose` as the label. It also produces the key fingerprint (label `'key-label'`).
- `src/infrastructure/security/pii-encryption.ts` — the PII ring is one of the three purposes. The wrappers for TOTP and webhook secrets share this module the same way.
- `src/infrastructure/security/reencrypt.ts` — consumes this module for rotation; `rewrapVersionedSecret` and `keyVersionOf` are the rotation primitives described in the doc comments.
- `src/infrastructure/config/fields.ts` — the key-ring env variables are configured there and parsed with `parseVersionedKeyRing`.
- `tests/unit/infrastructure/security/versioned-secret.test.ts` and `tests/cross-cutting/crypto-conformance.test.ts` — test this module's behavior.

## Notes
- `encryptVersionedSecret` reads `ring[0]` without checking, so an empty ring fails there (the destructure of `undefined` throws).
- Decrypt sets `authTagLength: 16`, because Node otherwise accepts tags truncated to as little as 4 bytes.
- AAD is authenticated but not stored. It must be re-supplied identically on decrypt, otherwise the auth tag check fails.
- Dropping a key from the ring makes rows stamped with its version undecryptable ("Unknown … key version").
- The version label is the first 16 hex characters of an HKDF subkey, not a plain hash of the key. Being hex, it contains no `:`, which is the format's delimiter.
- `parseVersionedKeyRing` splits entries at the first `:`, which is safe only because base64 and hex keys contain neither `:` nor `,`.
