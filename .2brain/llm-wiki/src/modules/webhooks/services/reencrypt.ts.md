---
source: src/modules/webhooks/services/reencrypt.ts
source_sha256: 296376cdb1dd1563716277fb2df6568ce31b298af0929a18bd5e91d2da4cfdfe
context_sha256: 8876b374b2836113188423ad7f86dbc509274a41141bad9b430677f4151acd8c
generated_at: 2026-12-14T12:41:19.611829+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/services/reencrypt.ts

## Purpose
Moves every webhook subscription's ring secrets onto the newest `NODE_WEBHOOK_SECRET_ENCRYPTION_KEY`. It is run by the ops script `reencrypt` and is the webhooks-specific wrapper around the generic re-encryption support in `@infrastructure/security/reencrypt`.

## Key elements
- `reencryptWebhookSecrets(dryRun = false)` (exported): calls `webhookSubscriptionRepository.reencrypt(...)` with the webhook key ring and the `fieldsOf` mapper. When `dryRun` is true, it counts what a real run would move and writes nothing.
- `fieldsOf(subscription)` (module-private): turns each entry in `subscription.secrets` into an `EncryptedField`:
  - `path`: `secrets.<index>.ciphertext`
  - `stored`: the entry's `ciphertext`
  - `binding`: `ringSecretBinding(entry.id)`, which ties the ciphertext to that entry's id
  - `label`: `'webhooksubscriptions.secrets.ciphertext'`

## Relationships
- `src/infrastructure/security/reencrypt.ts`: supplies the `EncryptedField` type that `fieldsOf` returns. This file imports it as a type only.
- `src/modules/webhooks/model.ts`: supplies the `WebhookSubscriptionDocument` type for `fieldsOf`'s parameter.
- `src/modules/webhooks/repository.ts`: supplies `webhookSubscriptionRepository`, whose `reencrypt` method does the actual work.
- `src/modules/webhooks/config.ts`: `getWebhookEncryptionKeyRing()` supplies the key ring.
- `src/modules/webhooks/secrets.ts`: `ringSecretBinding` supplies the per-entry binding.
- `src/modules/webhooks/services/index.ts`: a sibling in the services directory. Only the neighbor relationship is visible here, not how it uses this file.

## Notes
- This file only describes which fields to re-encrypt. The repository's `reencrypt` handles the iteration and writes.
- Each ciphertext is bound to its own entry id, so `binding` varies per secret.
- `path` uses the array index, so it depends on the order of `subscription.secrets`.
