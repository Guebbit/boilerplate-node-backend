---
source: src/modules/account/tests/integration/reencrypt.test.ts
source_sha256: e2af4da493d7730d65c99c8b9c291fd18bfc17ab8a70fcef755bafcfffa490a3
context_sha256: 345894e97753c418a35a435a2436b3bf6e633d3314d2d19f1fc21b428e764564
generated_at: 2026-12-14T11:33:52.857570+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/reencrypt.test.ts

## Purpose
Integration tests for the account module's `reencrypt` walk. After a TOTP key rotation, a stored TOTP secret still stamped with the old key's label should be rewritten under the new key's label. It must still decrypt under its method id. The stored value is the ciphertext itself, so the test reads its key version straight off the document.

## Key elements
- `ROTATED_TOTP_KEY`: a ring string `'new-totp-key-material,test-totp-encryption-key'`. It models a mid-rotation deployment, with the new key in front and the worker's own test key behind.
- `NEW_KEY`: the first entry of `parseVersionedKeyRing(ROTATED_TOTP_KEY)`. Its `.version` is the label the tests expect on rewritten secrets.
- `userWithBothSecrets()`: a helper that creates a user with an enrolled TOTP method. It then uses `userRepository.updateMany` to add a `pendingAuthenticator`. Each secret is encrypted with `encryptTotpSecret` using its own `_id` as the binding id.
- Test: an enrolled secret moves to the new key.
  - It runs `accountModule.reencrypt(false)` under the rotated key.
  - It expects `report.rewritten` to be 1.
  - It expects `keyVersionOf(secret)` to equal `NEW_KEY.version`.
  - It expects `decryptTotpSecret(secret, methodId)` to return the original plaintext.
- Test: the pending-authenticator secret (the one a replace is waiting to arm) is also moved, and it decrypts under the pending id.
- Dry-run tests (`reencrypt(true)`):
  - With the right ring, `unreadable` is empty, `rewritten` is 0, and the stored secrets are unchanged.
  - With an unrelated key (`'some-other-key-material'`), `unreadable` lists exactly two entries. They are `{ field: 'users.twoFactorMethods.secret', documentId }` and `{ field: 'users.pendingAuthenticator.secret', documentId }`. `found['users.twoFactorMethods.secret']` is `{ unknown: 1 }`. The serialized report does not contain the stored secret value, and `rewritten` is 0.

## Relationships
- `setupTestDb` (`tests/support/setup-test-db.ts`) is called at module load to provide the test database.
- `withEnvironmentOverrides` (`tests/support/environment.ts`) temporarily sets `NODE_TOTP_ENCRYPTION_KEY` for the duration of a `reencrypt` call.
- `createUser` and `userRepository` come from `src/modules/users/tests/factories.ts`, which re-exports the repository from `src/modules/users/repository.ts`. They seed users, apply direct updates, and read back documents with `findByIdWithCredentials`.
- `parseVersionedKeyRing` and `keyVersionOf` (`src/infrastructure/security/versioned-secret.ts`) derive the expected new-key version and read a stored secret's stamped version.
- `encryptTotpSecret` and `decryptTotpSecret` (`src/modules/account/two-factor/totp.ts`) create the fixtures and verify the round trip.
- The default export of `src/modules/account/module.ts` (`accountModule`) is the system under test, via its `reencrypt` method.

## Notes
- The tests are keyed by the secret's own `_id` (the method id or the pending authenticator id). Decryption uses that id as its second argument.
- Both the rewrite and dry-run tests depend on the default test key, `test-totp-encryption-key`, being the second ring entry. The "unreadable" test replaces the ring entirely.
- The dry-run unreadable report is checked to identify secrets by field name and account id only, so it never leaks ciphertext.
