---
source: src/modules/webhooks/secrets.ts
source_sha256: ad5544286a50fcdfd6e2f54a5677aa65435d7835238217442797c212c3e76390
context_sha256: 2de64128a9b2e0d3a19c8dd6bb53ccc88c0239313c6bdd7c249bbe59c52666ea
generated_at: 2026-12-29T06:40:26.215037+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/secrets.ts

## Purpose
Handles encryption at rest for webhook signing secrets and the operations on a subscription's secret ring: minting, rotating and dropping entries. Encryption is delegated to the shared versioned-secret infrastructure (AES-256-GCM under a versioned key ring). A plaintext secret exists only when it is minted and returned, while a delivery attempt signs with it, and while a reading answers it. The stored `WebhookSubscriptionDocument.secrets` never carries plaintext.

## Key elements
- `ringSecretBinding(entryId)`: builds the `SecretBinding` with purpose `webhook-secret` and AAD `webhooks:secrets.ciphertext:<entryId>`. A re-encryption job also rewraps under this binding.
- `encryptRingSecret(plaintext, entryId)`: encrypts with the webhook key ring from `getWebhookEncryptionKeyRing()`. The binding uses the ring entry's own `id`, because the parent subscription has no `_id` when its first secret is minted.
- `decryptRingSecret(stored, entryId)`: the inverse. It throws on a malformed format, a wrong key, a mismatched auth tag, or a key version the deployment no longer holds.
- `mintRingSecret()`: creates a new `WebhookSecretRingEntry` (`id` from `randomUUID`, `ciphertext`, `createdAt`) and returns it with the plaintext for the caller to hand back. The plaintext has the form `whsec_` plus 32 random bytes in base64 (Standard Webhooks style).
- `liveRingEntries(ring, now?)`: returns the entries still in force. The newest never expires. An older entry stops counting once its successor has been live for the overlap window (`getWebhookSecretOverlapMs()`).
- `retiringRingSecrets(ring, now?)`: returns `{ id, retiresAt }` for superseded entries that are still live. `retiresAt` is the successor's `createdAt` plus the overlap. The newest is never included.
- `activeRingSecrets(ring, now?)`: decrypts every live entry and keeps ring order (oldest first). This is what a delivery attempt signs with.
- `removeRingSecret(ring, id)`: returns the ring without the entry with that `id`. This is the second half of a rotation.

## Relationships
- Uses `src/infrastructure/security/versioned-secret.ts` for `encryptVersionedSecret`, `decryptVersionedSecret` and the `SecretBinding` type.
- Reads the key ring and the overlap duration from `src/modules/webhooks/config.ts`.
- Uses the `WebhookSecretRingEntry` type from `src/modules/webhooks/model.ts`.
- The `services/` files (`actions`, `attempt`, `reencrypt`, `subscriptions`) are its neighbors in the graph. The doc comments name delivery signing (`attempt`) and re-encryption (`reencrypt`) as consumers.
- Covered by `tests/unit/secrets.test.ts`, and by contract and integration tests for delivery, delivery log, fan-out, re-encryption, subscription lifecycle and sweep.

## Notes
- Ring order is oldest first. `webhook-signature` lists signatures in that order, so the newest-minted one comes last. A consumer reading left to right sees the secret about to retire first.
- The overlap window bounds how long a leaked, superseded secret can keep signing. It is set by `NODE_WEBHOOK_SECRET_OVERLAP_HOURS`.
- Key material comes from `NODE_WEBHOOK_SECRET_ENCRYPTION_KEY`, a required `versionedKeyRing` field. TOTP secret encryption in `account/two-factor/totp.ts` shares the same mechanism.
- The secret format matches what `webhook-signing.ts`'s `decodeSecret` strips and decodes.
- The AAD is bound to the entry `id`, not the subscription. Decryption therefore needs the same `entryId` that was used at encryption.
