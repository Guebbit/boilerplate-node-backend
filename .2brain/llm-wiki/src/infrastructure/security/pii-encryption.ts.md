---
source: src/infrastructure/security/pii-encryption.ts
source_sha256: 70f3bf723e706c6fab126f71efc2a033202df69f5553fc2dffd5524a6c2fa0ac
context_sha256: 424228a4376ffdf09579cf216893180a73b8d66ae6dd5e3c759442c114a3d6df
generated_at: 2026-12-14T10:56:50.417949+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/pii-encryption.ts

## Purpose
Field-level encryption for GDPR-flagged PII stored outside an account's own secrets, such as an address-book entry's fullName/street/city/zip/country/phone and a user's own phone. It wraps the shared versioned AES-256-GCM primitive from `versioned-secret.ts` and uses a separate key (`NODE_PII_ENCRYPTION_KEY`). Rotating the PII key therefore never affects the TOTP key. The rotation procedure is shared with the TOTP and webhook rings (see `docs/understand/security.md#database-credential-and-key-rotation`).

## Key elements
- `getPiiEncryptionKeyRing()` returns the `VersionedKey[]` ring from `piiConfig().NODE_PII_ENCRYPTION_KEY`.
- `piiBinding(aad)` returns a `SecretBinding` of `{ purpose: 'pii', aad }`. A re-encryption job needs this binding to rewrap a field.
- `encryptPii(plaintext, aad)` encrypts one field for storage with `encryptVersionedSecret`, using the current key ring and the `'pii'` binding.
- `decryptPii(stored, aad, label)` decrypts one stored field with `decryptVersionedSecret`. `label` names the field in version-mismatch errors, e.g. `'address fullName'`.

## Relationships
- `src/infrastructure/security/config.ts`: provides `piiConfig()`, the source of the key ring.
- `src/infrastructure/security/versioned-secret.ts`: provides `encryptVersionedSecret`, `decryptVersionedSecret` and the `SecretBinding` and `VersionedKey` types. This file only supplies the PII key ring and the `'pii'` purpose.
- The users module files `src/modules/users/presenter.ts`, `src/modules/users/services/reencrypt.ts` and `src/modules/users/services/update.ts`, together with the users contract, integration and unit tests listed as neighbors, are related in the dependency graph. The file content doesn't show how each one uses these helpers. `piiBinding` is documented as the binding a re-encryption job needs.

## Notes
- The AAD ties a ciphertext to its location. It should look like `<collection>:phone:<user _id>`. Decrypting requires the same AAD, so a value moved to another row or field fails to decrypt.
- The `'pii'` purpose is hardcoded in both `encryptPii` and `decryptPii`, and is the same value `piiBinding` returns.
- The key ring is read through `piiConfig()` on every call, with no caching in this file.
