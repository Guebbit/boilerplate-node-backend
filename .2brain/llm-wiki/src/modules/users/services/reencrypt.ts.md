---
source: src/modules/users/services/reencrypt.ts
source_sha256: 382fc5c132437590681eed437f3996f1230f207b710cda2951204b74bbab19c4
context_sha256: eef37aa41ec0e2e5139c641a84b63bf4d71b55f4306bfdd4e171864c02d7593d
generated_at: 2026-12-14T12:24:15.591476+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/reencrypt.ts

## Purpose
Re-encrypts the encrypted fields stored in the `users` collection onto the newest key of their respective key rings. It covers the phone number (PII ring) and the 2FA secrets (a ring owned by `account`, passed in by the caller). It is run by the ops script `reencrypt`.

## Key elements
- **`reencryptUserPhones(dryRun = false)`**: calls `userRepository.reencrypt` for every user with a `phone`. It uses the PII key ring from `getPiiEncryptionKeyRing()` and builds one field per user. The field has path `phone`, label `users.phone` and binding `piiBinding(phoneAad(String(user._id)))`.
- **`TwoFactorSecretRing`** (interface): what a 2FA secret owner supplies. `ring` is the `VersionedKey[]` the secrets are written under. `bindingOf(methodId)` returns the `SecretBinding` for one method entry.
- **`reencryptTwoFactorSecrets(secrets, dryRun = false)`**: calls `userRepository.reencrypt` for users that have `twoFactorMethods.secret` or `pendingAuthenticator.secret`. It selects the hidden fields `+twoFactorMethods +pendingAuthenticator`. It emits one field per enrolled method, with path `twoFactorMethods.<index>.secret`. It also emits one for `pendingAuthenticator.secret` when a pending authenticator exists. Each binding comes from `secrets.bindingOf(String(<entry>._id))`.
- With `dryRun`, both functions only count what a real run would move and write nothing.

## Relationships
- **`src/infrastructure/security/reencrypt.ts`**: supplies the `EncryptedField` type that `fieldsOf` returns. This file is the users-collection side of that mechanism.
- **`src/infrastructure/security/pii-encryption.ts`**: supplies `getPiiEncryptionKeyRing` and `piiBinding` for the phone.
- **`src/infrastructure/security/versioned-secret.ts`**: supplies the `VersionedKey` and `SecretBinding` types used in `TwoFactorSecretRing`.
- **`src/modules/users/model.ts`**: supplies `phoneAad` and the `UserDocument` type.
- **`src/modules/users/repository.ts`**: exports `userRepository`, whose `reencrypt` method does the actual work. This file only gives it a filter, an optional `select`, a ring and a `fieldsOf` function.
- **`src/modules/users/friends/account.ts`**: owns the 2FA secret ring and binding rule, and passes them in as a `TwoFactorSecretRing`. This module does not import `account`.
- **`src/modules/users/module.ts`** and **`src/modules/users/services/index.ts`**: neighbors in the dependency graph. Nothing in this file shows how they use it.

## Notes
- The 2FA ring is injected rather than imported, so `users` does not depend on `account`.
- `twoFactorMethods` and `pendingAuthenticator` are `select: false` on the document, which is why `reencryptTwoFactorSecrets` adds the explicit `select`.
- Each binding is derived from a document `_id` (the user's for the phone, the method's or pending authenticator's for 2FA). A secret is therefore tied to its own entry.
