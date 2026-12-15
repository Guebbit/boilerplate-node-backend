---
source: src/infrastructure/security/versioned-secret.ts
source_sha256: da842a3ecf5b8df28092bcb15841be5e9598ea45f1ae047192be235b6c329ec4
context_sha256: 3c1f06e80cd1d67efebd13899ab633f3b1dc1fb12b0aa4df04e647a11ad3ba5e
generated_at: 2026-12-14T10:57:19.679171+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/versioned-secret.ts

## Purpose
Shared AES-256-GCM encrypt/decrypt for secrets stored at rest, with a key-version label stamped on each ciphertext so keys can be rotated. Old rows decrypt against the key that wrote them, and new writes use the newest key. One implementation serves the PII, TOTP (`NODE_TOTP_ENCRYPTION_KEY`) and webhook-secret (`NODE_WEBHOOK_SECRET_ENCRYPTION_KEY`) wrappers, each with its own key ring.

## Key elements
- `VersionedKey` — `{ version, key }`. `version` is the key's fingerprint and `key` is the secret the AES key is derived from.
- `parseVersionedKeyRing(raw)` — parses a comma-separated, newest-first env value into `VersionedKey[]`. Empty entries are dropped. A `name:` prefix on an entry is accepted and discarded. The version is derived from the key, never written by the operator. An undefined input gives an empty ring.
- `SecretPurpose` — `'pii' | 'totp' | 'webhook-secret'`. It is the HKDF `info` label, so the rings derive unrelated keys even if the same secret is reused.
- `SecretBinding` — `{ purpose, aad }`. `aad` is the GCM associated data (e.g. `<collection>:phone:<user _id>`), which ties a ciphertext to its row and field.
- `encryptVersionedSecret(plaintext, ring, binding)` — encrypts with `ring[0]` and a random 12-byte IV. Returns `<version>:<iv-hex>:<tag-hex>:<ciphertext-hex>`.
- `keyVersionOf(stored)` — returns the version prefix of a stored value, which a rotation job can count by.
- `decryptVersionedSecret(stored, ring, binding, label)` — finds the ring entry whose version matches the stamped one (ring order doesn't matter) and decrypts. `label` names the secret in the "Unknown … key version" error.
- `rewrapVersionedSecret(stored, ring, binding, label)` — decrypts and re-encrypts onto `ring[0]`. A value already on the newest key is returned unchanged, byte for byte, so re-encryption is idempotent.

## Relationships
- `src/infrastructure/security/subkey.ts` (`deriveSubkey`) — stretches each configured key into the 32-byte AES key using the purpose as the HKDF label. It also derives the fingerprint under the `'key-label'` label.
- Consumers named in the graph: `src/infrastructure/security/pii-encryption.ts`, `src/modules/account/two-factor/totp.ts` and `src/modules/webhooks/secrets.ts` are the per-purpose wrappers around this module's ring and crypto. `src/infrastructure/security/reencrypt.ts`, `src/modules/users/services/reencrypt.ts` and the `reencrypt` integration tests (`src/modules/account/tests/integration/reencrypt.test.ts`, `src/modules/users/tests/integration/reencrypt.test.ts`, `src/modules/webhooks/tests/integration/reencrypt.test.ts`) relate to the rotation flow (`keyVersionOf` / `rewrapVersionedSecret`). The imports themselves are not visible in this file.
- `src/infrastructure/config/fields.ts`, `src/modules/account/session/config.ts` and `src/modules/webhooks/config.ts` are config-side neighbours. The header compares the ring shape to the session config's `parseKeyRing`.
- Tests: `tests/unit/infrastructure/security/versioned-secret.test.ts` and `tests/cross-cutting/crypto-conformance.test.ts`.

## Notes
- Decryption sets `authTagLength: 16` explicitly. Without it Node accepts truncated tags as short as 4 bytes, which are easier to forge.
- The AAD is authenticated but not stored. Decrypt must be given the same `binding`, otherwise the auth tag check fails.
- The ring's order is only significant for encryption (the first entry is the target). Decryption looks keys up by fingerprint.
- `encryptVersionedSecret` reads `ring[0]` directly, so an empty ring would throw a `TypeError`. The file does no explicit check.
- `decryptVersionedSecret` does not validate the stored format up front. A malformed value fails at the version lookup or in the crypto calls. A key version the deployment has dropped surfaces as the "Unknown … key version" error.
- Fields in the stored format are `:`-delimited. This is safe because the version and the hex fields contain no `:`.
