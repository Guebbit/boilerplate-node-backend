---
source: src/modules/users/tests/integration/reencrypt.test.ts
source_sha256: 2863868ec6d61ec2c9904df7f324ef39d74c17707dfe08aeecfe9fdd78fe08ac
context_sha256: 785ad4a1c138ff9cd909dc6c9fd5100e1f0c18e1a68c27be0000e80e5c25fe2f
generated_at: 2026-12-14T12:28:44.958634+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/reencrypt.test.ts

## Purpose
Integration tests for the users module's `reencrypt` walk. After a PII encryption key rotation, a phone number still stamped with the old key's version label should be rewritten under the new key's label. The tests read documents raw from the collection, below the repository's own decrypt, so they can see the stamped key version.

## Key elements
- `ROTATED_PII_KEY`: a two-entry key ring string, `'new-pii-key-material,test-pii-encryption-key'`. It simulates a deployment mid-rotation, with the new key first and the test worker's own key behind it.
- `NEW_KEY`: the first entry of `parseVersionedKeyRing(ROTATED_PII_KEY)`, used for its `version` label.
- Test `moves a phone to the new key`:
  - Creates a user and sets a phone through `userService.updateById` as an `admin` caller.
  - Overrides `NODE_PII_ENCRYPTION_KEY` with the rotated ring and runs `usersModule.reencrypt(false)`.
  - Expects `report.rewritten` to be 1.
  - Expects the raw stored phone's `keyVersionOf` to equal `NEW_KEY.version`.
- Test `on a dry run, lists a phone the ring cannot open by account, and writes nothing`:
  - With the normal key, `reencrypt(true)` reports `unreadable` as `[]`.
  - Under an unrelated key (`some-other-key-material`), it reports `unreadable` as `[{ field: 'users.phone', documentId: user.id }]` and `rewritten` as 0.
  - Afterwards the raw stored phone is unchanged from before.

## Relationships
- `setupTestDb` (`tests/support/setup-test-db.ts`) is called at module level to provide the test database.
- `callerContextAs` (`tests/support/callers.ts`) builds the admin caller context.
- `withEnvironmentOverrides` (`tests/support/environment.ts`) temporarily swaps `NODE_PII_ENCRYPTION_KEY`.
- `parseVersionedKeyRing` and `keyVersionOf` (`src/infrastructure/security/versioned-secret.ts`) derive the new key's label and read the version stamped on a stored value.
- `usersModule` (`src/modules/users/module.ts`) provides the `reencrypt(dryRun)` method under test.
- `userModel` (`src/modules/users/model.ts`) gives raw collection access for reading stored documents.
- `userService` (`src/modules/users/services/index.ts`) writes the phone via `updateById`.
- `createUser` (`src/modules/users/tests/factories.ts`) creates the fixture users.

## Notes
- The raw collection read bypasses the repository's decrypt, which is what makes the stamped key version visible.
- The dry-run test relies on `reencrypt(true)` identifying unreadable values by document id and field name, not by their contents.
