---
source: src/infrastructure/security/pii-encryption.ts
source_sha256: 70f3bf723e706c6fab126f71efc2a033202df69f5553fc2dffd5524a6c2fa0ac
context_sha256: 75d28a962596bb7e2888861446f66ac7155c310eea1c9711c6ca6537ec7dfa08
generated_at: 2026-12-14T08:04:55.913685+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/pii-encryption.ts

## Purpose
Field-level encryption for GDPR-flagged PII stored outside an account's own secrets (e.g. an address-book entry's fullName/street/city/zip/country/phone, or a user's own phone). It wraps the shared AES-256-GCM versioned-secret primitive, but uses a separate key (`NODE_PII_ENCRYPTION_KEY`). Rotating the PII key therefore never affects the TOTP key, and the rotation procedure itself is shared with the TOTP and webhook rings.

## Key elements
- `getPiiEncryptionKeyRing()` returns the `VersionedKey[]` ring for `NODE_PII_ENCRYPTION_KEY`, read from `piiConfig()`.
- `piiBinding(aad)` returns the `SecretBinding` `{ purpose: 'pii', aad }`. A re-encryption job uses it to rewrap a field.
- `encryptPii(plaintext, aad)` encrypts one PII field for storage and returns the stored string.
- `decryptPii(stored, aad, label)` decrypts one stored field. `label` names the field in a version-mismatch error, e.g. `'address fullName'`.

## Relationships
- `./versioned-secret` supplies `encryptVersionedSecret`, `decryptVersionedSecret` and the `SecretBinding` and `VersionedKey` types. It owns the wire format and the cryptography. This file only fixes the key ring and the `'pii'` purpose.
- `./config` supplies `piiConfig()`, the source of the key ring. The ring's env-var wire format is described by `parseVersionedKeyRing`.

## Notes
- The `aad` binds a ciphertext to its location, e.g. `<collection>:phone:<user _id>`. Decryption needs the same `aad`, so a value moved to another row or field fails to decrypt.
- The key ring is read on every call to `encryptPii` and `decryptPii`. Nothing is cached in this module.
- `encryptPii` builds its binding inline rather than calling `piiBinding`. Both use `purpose: 'pii'`, so they must stay in sync.
- Rotation docs: `docs/understand/security.md#database-credential-and-key-rotation`.
