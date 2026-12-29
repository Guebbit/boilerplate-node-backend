---
source: src/infrastructure/security/versioned-secret.ts
source_sha256: 68337c0b4585bd8f4284affa1339bb90f1a6bbcc160a5ac4140f125e48d29d74
context_sha256: 255bc742f9d997ac099f6d27d8206856732671b85f28a9ca061bf04de49ae119
generated_at: 2026-12-29T05:23:56.330544+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/versioned-secret.ts

## Purpose
Provides AES-256-GCM encryption for secrets stored at rest, with a key version stamped on every ciphertext. This lets a key rotation decrypt old rows with the key they were written under, while new writes use the newest key. Each caller supplies its own key ring and purpose label, so the crypto is written once and no derived key is used for two purposes.

## Key elements
- `VersionedKey` — interface `{ version, key }`. `version` is the key's fingerprint, and `key` is the secret the AES key is derived from.
- `parseVersionedKeyRing(raw)` — parses a comma-separated, newest-first ring variable such as `NODE_PII_ENCRYPTION_KEY`. It returns `VersionedKey[]`. An optional `name:` prefix on an entry is accepted and dropped. An empty or undefined input gives an empty ring. Each version is derived from the key and never written by the operator.
- `SecretPurpose` — `'pii' | 'totp' | 'webhook-secret'`. It is used as the HKDF `info` label, so the rings derive unrelated keys.
- `SecretBinding` — `{ purpose, aad }`. `aad` is the GCM associated data (e.g. `<collection>:phone:<user _id>`). A ciphertext copied to another row or field fails its auth tag.
- `encryptVersionedSecret(plaintext, ring, binding)` — always encrypts with `ring[0]`, using a random 12-byte IV. It returns `<key-version>:<iv-hex>:<auth-tag-hex>:<ciphertext-hex>`.
- `keyVersionOf(stored)` — returns the version prefix of a stored value. A rotation job counts rows by it.
- `decryptVersionedSecret(stored, ring, binding, label)` — finds the ring entry whose `version` matches the stamped one, so ring order doesn't matter. It pins `authTagLength` to 16 bytes. It throws `Unknown <label> key version: …` if no key matches, and throws on a malformed format or a failed auth tag.
- `rewrapVersionedSecret(stored, ring, binding, label)` — moves a value onto `ring[0]` under the same binding. If it is already on `ring[0]`, it returns the input byte for byte, which makes re-encryption jobs idempotent. Errors from decryption propagate, so a corrupt row stops the job.

## Relationships
- `./subkey` (`deriveSubkey`) — the only import. It derives the 32-byte AES key from the operator secret and the purpose label. It also derives the key fingerprint, using the `'key-label'` purpose.
- `reencrypt.ts` — the rotation job. It fits the `keyVersionOf` and `rewrapVersionedSecret` docs, which describe counting by version and idempotent re-encryption.
- `pii-encryption.ts` — a caller of this module. The `'pii'` purpose and the `NODE_PII_ENCRYPTION_KEY` example point to it. The `'totp'` and `'webhook-secret'` purposes are presumably used by other callers.
- `config/fields.ts` — the file's own docs don't describe how it relates to this module.
- Tests: `tests/unit/infrastructure/security/versioned-secret.test.ts` (unit), `tests/cross-cutting/crypto-conformance.test.ts` and `tests/integration/reencrypt.test.ts` (integration).

## Notes
- The version label is a 16-hex-character HKDF-derived fingerprint of the key, not a plain hash. Operators cannot choose or swap it, and it never contains `:`.
- `parseVersionedKeyRing` splits on `,` and strips everything up to the first `:`. Keys must therefore not contain either character. Base64 or hex output from `randomBytes` is safe.
- The `aad` is authenticated but not stored. Decrypting with a different binding fails.
- `encryptVersionedSecret` reads `ring[0]` without a guard, so an empty ring would fail.
- Decryption does not validate that the stored string has all four parts before use.
- If a key version is dropped from the ring, existing rows written under it can no longer be decrypted.
