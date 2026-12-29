---
source: src/infrastructure/security/pii-encryption.ts
source_sha256: 85ab41bd1d9148b4d01bb72034280f710b2606315978b5ffb79bfb9d2ea7210e
context_sha256: 424228a4376ffdf09579cf216893180a73b8d66ae6dd5e3c759442c114a3d6df
generated_at: 2026-12-29T06:12:15.598585+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/security/pii-encryption.ts

## Purpose
Field-level encryption for personal text that a module chooses to encrypt, such as a phone number. It uses the same AES-256-GCM primitive as every other encrypted value (`versioned-secret.ts`), but under its own key ring (`NODE_PII_ENCRYPTION_KEY`). Rotating this key therefore never affects other encrypted values. The rotation procedure is the same for every ring.

## Key elements
- `getPiiEncryptionKeyRing()` returns the `VersionedKey[]` from `piiConfig().NODE_PII_ENCRYPTION_KEY`.
- `piiBinding(aad)` returns a `SecretBinding` of `{ purpose: 'pii', aad }`. A re-encryption job needs this binding to rewrap a field.
- `encryptPii(plaintext, aad)` encrypts one PII field for storage with `encryptVersionedSecret` under the PII key ring.
- `decryptPii(stored, aad, label)` decrypts a stored field with `decryptVersionedSecret`. `label` names the field in a version-mismatch error, for example `'address fullName'`.

## Relationships
- `config.ts`: supplies `piiConfig()`, which provides the key ring.
- `versioned-secret.ts`: provides the encrypt and decrypt primitives and the `SecretBinding` and `VersionedKey` types. This file is a thin PII-specific wrapper over them.
- The users module neighbors (`presenter.ts`, `services/reencrypt.ts`, `services/update.ts`) and the users tests are related through the dependency graph. They are presumably the consumers of this file's exports. The file content does not show which export each one uses.

## Notes
- `aad` binds a value to its location, for example `<collection>:phone:<user _id>`. Decryption needs the same `aad`, so a value moved to another row or field fails to decrypt.
- Both `encryptPii` and `decryptPii` use the fixed purpose `'pii'`. `piiBinding` builds the same binding.
- See `docs/understand/security.md#database-credential-and-key-rotation` for the rotation procedure.
