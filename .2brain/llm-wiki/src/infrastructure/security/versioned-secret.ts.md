---
source: src/infrastructure/security/versioned-secret.ts
source_sha256: 68337c0b4585bd8f4284affa1339bb90f1a6bbcc160a5ac4140f125e48d29d74
context_sha256: cb597e51875567bf518ee1a940222a8f4359ea3ee989fd369451cb1bafcf937b
generated_at: 2026-12-29T06:12:44.324466+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/versioned-secret.ts

## Purpose
Provides AES-256-GCM encryption at rest for secrets, with a version label stamped on each ciphertext so keys can be rotated. New values are encrypted with the newest key in a "ring". Old values are decrypted with the key that wrote them. Each caller supplies its own ring and purpose label, so the crypto lives in one place and no derived key is used for two purposes.

## Key elements
- `VersionedKey` is an interface with `{ version, key }`. `version` is the key's fingerprint and `key` is the secret the AES key is derived from.
- `parseVersionedKeyRing(raw)` parses a comma-separated, newest-first ring variable such as `NODE_PII_ENCRYPTION_KEY`. Each entry's version is derived from the key, so it is never written by hand. A `name:` prefix on an entry is accepted and dropped. Empty or undefined input gives an empty ring.
- `fingerprintOf` (internal) takes the first 16 hex characters of `deriveSubkey(key, 'key-label')`. It does not publish a plain hash of the key.
- `SecretPurpose` is `'pii' | 'totp' | 'webhook-secret'`. It is used as the HKDF `info` label.
- `SecretBinding` is `{ purpose, aad }`. `aad` is the GCM associated data, for example `<collection>:phone:<user _id>`. It stops a ciphertext from being copied to another row or field.
- `encryptVersionedSecret(plaintext, ring, binding)` always encrypts with `ring[0]`. It uses a random 12-byte IV and an HKDF-derived key. It returns `<version>:<iv-hex>:<tag-hex>:<ciphertext-hex>`.
- `keyVersionOf(stored)` returns the version prefix of a stored value. A rotation job can use it to count rows by key.
- `decryptVersionedSecret(stored, ring, binding, label)` finds the ring entry by the stamped version, so ring order does not matter. It pins `authTagLength` to 16 bytes. `label` names the secret in the "Unknown … key version" error.
- `rewrapVersionedSecret(stored, ring, binding, label)` moves a value onto `ring[0]` under the same binding. If the value is already on `ring[0]`, it is returned byte-for-byte unchanged, which makes re-encryption idempotent.

## Relationships
- It imports `deriveSubkey` from `./subkey`. That function derives both the per-purpose AES key and the key fingerprint.
- Its neighbors fall into two groups, judging by their names and the purposes defined here. The file doesn't show how each one calls it, so treat this as inferred.
  - Callers: `pii-encryption.ts`, `totp.ts` and `webhooks/secrets.ts` correspond to the `pii`, `totp` and `webhook-secret` purposes. The `reencrypt` modules (`security/reencrypt.ts`, `users/services/reencrypt.ts`) fit the rewrap and `keyVersionOf` helpers.
  - Config: `config/fields.ts`, `session/config.ts` and `webhooks/config.ts` are likely where ring variables are configured.
- Tests: `versioned-secret.test.ts`, `crypto-conformance.test.ts` and the various `reencrypt.test.ts` integration tests exercise this file.

## Notes
- Encryption always uses `ring[0]`, so ring order matters when writing. Decryption ignores order.
- The version label is the key's own fingerprint, so an operator cannot reuse or swap one.
- `decryptVersionedSecret` throws on a malformed format, an unknown version, or an auth tag mismatch. The mismatch can mean tampering, a wrong `aad`, or a key that has since been dropped from the ring.
- `rewrapVersionedSecret` propagates those errors, so a corrupt row stops a re-encryption job rather than being skipped.
- The `name:` prefix is safe as a delimiter. Base64 and hex output contain neither `:` nor `,`, and those are the two shapes operators are expected to generate keys in.
- Ring entries are split on `:`, so a `:` inside a key is not supported.
