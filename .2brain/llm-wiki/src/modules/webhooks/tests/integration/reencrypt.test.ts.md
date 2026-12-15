---
source: src/modules/webhooks/tests/integration/reencrypt.test.ts
source_sha256: c55bd39e3a8d45f88f31cd3366b927fe58893c5e49ff76c57849225dab81e692
context_sha256: 3a7a5911c5cbafdc4b62200ca6d4a39a8ce7f41039be00ce1847eba4711d884f
generated_at: 2026-12-14T12:43:38.404445+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/integration/reencrypt.test.ts

## Purpose
Integration test for the webhooks module's `reencrypt` walk. It checks that after a webhook-secret key rotation, a ring secret still stamped with the old key's label is rewritten under the new key's label, and that it still decrypts under its entry id. The test reads the stored document raw, below the repository's own decrypt, so it can see the stamped version.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `ROTATED_WEBHOOK_KEY`: a key ring string with a new key in front (`new-webhook-key-material`) and the worker's own test key behind it (`test-webhook-secret-encryption-key`). It simulates a deployment mid-rotation.
- `NEW_KEY`: the first entry from `parseVersionedKeyRing(ROTATED_WEBHOOK_KEY)`. Its `version` is the label the ring gives the new key.
- The single test, `moves a ring secret to the new key and it still decrypts under its entry id`:
  1. Creates a user with `createUser()`.
  2. Creates a subscription for `https://example.com/hook` with `eventTypes: ['*']`, called as `callerAs('admin')`. A comment in the file says only an admin can get a `*` stream, because it needs every event's read rule.
  3. Sets `NODE_WEBHOOK_SECRET_ENCRYPTION_KEY` to the rotated ring through `withEnvironmentOverrides`, then calls `webhooksModule.reencrypt(false)`.
  4. Asserts `report.rewritten` is `1`.
  5. Reads the raw document with `webhookSubscriptionModel.collection.findOne({})` and takes `secrets[0]`, which has `id` and `ciphertext`.
  6. Asserts `keyVersionOf(entry.ciphertext)` equals `NEW_KEY.version`.
  7. Asserts `decryptRingSecret(entry.ciphertext, entry.id)` matches `/^whsec_/`.

## Relationships
- `src/modules/webhooks/module.ts`: the default export `webhooksModule` provides the `reencrypt` method under test.
- `src/modules/webhooks/services/subscriptions.ts`: `create` is used to set up a subscription that holds a ring secret.
- `src/modules/webhooks/model.ts`: `webhookSubscriptionModel` is used to read the stored document directly from its collection.
- `src/modules/webhooks/secrets.ts`: `decryptRingSecret` is used to check the rewritten ciphertext still decrypts.
- `src/infrastructure/security/versioned-secret.ts`: `parseVersionedKeyRing` and `keyVersionOf` identify the new key's version and the version stamped on the stored ciphertext.
- `src/modules/users/tests/factories.ts`: `createUser` seeds a user.
- `tests/support/setup-test-db.ts`, `callers.ts`, `response.ts` and `environment.ts`: provide `setupTestDb`, `callerAs`, `asSuccess` and `withEnvironmentOverrides`.

## Notes
- The rotated key setting is applied only inside the `withEnvironmentOverrides` callback. The subscription is created before it, so the secret is first stored under the worker's default test key.
- `reencrypt(false)` is called with a `false` argument. The file does not say what the argument means.
- The test verifies the stamped version from the raw collection read rather than through the repository, because the repository's own decrypt would hide it.
