---
source: src/modules/webhooks/secrets.ts
generated_at: 2026-12-14T12:39:16.521281+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/secrets.ts

## Purpose
Handles encryption at rest for webhook signing secrets and the operations on a subscription's secret "ring": minting, rotating, and dropping secrets. Plaintext exists only when a secret is minted and returned, and while a single delivery attempt signs with it. It is never stored in `WebhookSubscriptionDocument.secrets`.

## Key elements
- `ringSecretBinding(entryId)` returns the `SecretBinding` used for encryption. It sets purpose `webhook-secret` and AAD `webhooks:secrets.ciphertext:<entryId>`. A re-encryption job also rewraps under this binding.
- `encryptRingSecret(plaintext, entryId)` encrypts with `encryptVersionedSecret` under the webhook key ring. The AAD uses the entry id because a new subscription has no `_id` when its first secret is minted.
- `decryptRingSecret(stored, entryId)` decrypts a stored secret. It throws if the format is malformed, the key is wrong, the auth tag fails, or the key version is no longer held.
- `mintRingSecret()` generates a `whsec_` + 32 random bytes (base64) secret, which is Standard-Webhooks-shaped. It assigns a `randomUUID` id and returns `{ entry, plaintext }`. The entry holds `id`, `ciphertext` and `createdAt`. The caller returns the plaintext once.
- `liveRingEntries(ring, now?)` returns the entries still in force. The newest entry never expires. An older entry stops counting once its successor has been live for the overlap window (`getWebhookSecretOverlapMs()`).
- `retiringRingSecrets(ring, now?)` returns `{ id, retiresAt }` for each live, superseded entry. `retiresAt` is the successor's `createdAt` plus the overlap window. The newest entry is excluded.
- `activeRingSecrets(ring, now?)` returns the decrypted plaintext of every live entry, in ring order (oldest first). Delivery attempts sign with these.
- `removeRingSecret(ring, id)` filters one entry out of the ring. This is the second half of a rotation.

## Relationships
- **`src/infrastructure/security/versioned-secret.ts`**: provides `encryptVersionedSecret`, `decryptVersionedSecret` and the `SecretBinding` type. This file supplies the binding.
- **`src/modules/webhooks/config.ts`**: supplies `getWebhookEncryptionKeyRing` (from `NODE_WEBHOOK_SECRET_ENCRYPTION_KEY`) and `getWebhookSecretOverlapMs` (from `NODE_WEBHOOK_SECRET_OVERLAP_HOURS`).
- **`src/modules/webhooks/model.ts`**: defines `WebhookSecretRingEntry`, the ring entry type used throughout.
- **`services/*`** (`actions`, `attempt`, `reencrypt`, `subscriptions`) are the neighbors that build on these helpers: ring operations, signing during delivery, and re-encryption via `ringSecretBinding`. The file doesn't show which helper each service calls.
- **Tests** (`src/modules/webhooks/tests/unit/secrets.test.ts` and the integration suites) and `scenarios/webhooks.ts` also depend on this file.

## Notes
- The minted secret format matches what `webhook-signing.ts`'s `decodeSecret` strips and decodes, so it verifies against Standard Webhooks-compatible consumer libraries.
- The same versioned-secret encryption is shared with TOTP secret encryption in `account/two-factor/totp.ts`.
- Ring order is oldest first, and `webhook-signature` lists signatures in the same order. A consumer therefore sees the secret about to be retired first and the newest last.
- The overlap window limits how long a leaked, superseded secret can keep signing.
- Expired entries are not signed with but stay in the stored ring until `removeRingSecret` drops them. The filter functions don't mutate the ring.
- `liveRingEntries` and `retiringRingSecrets` take `now` as a parameter, which lets tests control time.
- The AAD is bound to the entry id, so a ciphertext can't be moved to a different entry.
