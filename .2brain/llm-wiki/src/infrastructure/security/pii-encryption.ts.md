---
source: src/infrastructure/security/pii-encryption.ts
source_sha256: 85ab41bd1d9148b4d01bb72034280f710b2606315978b5ffb79bfb9d2ea7210e
context_sha256: 75d28a962596bb7e2888861446f66ac7155c310eea1c9711c6ca6537ec7dfa08
generated_at: 2026-12-29T05:23:30.164318+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/pii-encryption.ts

## Purpose
Field-level encryption for personal text that a module chooses to encrypt, such as a phone number. It uses the same AES-256-GCM primitive as every other encrypted value (implemented in `versioned-secret.ts`). It uses its own key ring, `NODE_PII_ENCRYPTION_KEY`, so rotating the PII key does not affect other keys. This file is a thin PII-specific wrapper around the generic versioned-secret functions.

## Key elements
- `getPiiEncryptionKeyRing()` returns the `VersionedKey[]` ring from `piiConfig().NODE_PII_ENCRYPTION_KEY`.
- `piiBinding(aad)` returns the `SecretBinding` `{ purpose: 'pii', aad }`. A re-encryption job needs it to rewrap a field.
- `encryptPii(plaintext, aad)` encrypts one PII field for storage under the PII key ring and the `pii` binding.
- `decryptPii(stored, aad, label)` decrypts one stored field. `label` names the field in a version-mismatch error, for example `'address fullName'`.

## Relationships
- `./versioned-secret` supplies `encryptVersionedSecret`, `decryptVersionedSecret`, and the `SecretBinding` and `VersionedKey` types. It owns the wire format and the cryptography. This file only supplies the key ring and the binding.
- `./config` supplies `piiConfig()`, which exposes the parsed `NODE_PII_ENCRYPTION_KEY` ring. The ring is read on each call. The env var's wire format is described by `parseVersionedKeyRing`.

## Notes
- `aad` identifies where the value lives, for example `<collection>:phone:<user _id>`. Decryption needs the same `aad`, so a value moved to another row or field fails to decrypt.
- `encryptPii` and `decryptPii` build the `{ purpose: 'pii', aad }` binding inline rather than calling `piiBinding`. The two must stay consistent.
- The rotation procedure is documented in `docs/understand/security.md#database-credential-and-key-rotation`.
