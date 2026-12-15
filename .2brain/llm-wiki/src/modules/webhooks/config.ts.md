---
source: src/modules/webhooks/config.ts
source_sha256: 898b579e3c898db500ce9bff6ff365f47f80a187fedd4b68332b1d8e9e31665f
context_sha256: e855a9c8d6a1901ce852a60d787dc9ad866539914693019b745f9c0ced000ed6
generated_at: 2026-12-14T12:34:13.296039+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/config.ts

## Purpose
Defines the webhooks module's environment-derived configuration and exposes typed getters for it. Values are read on each call rather than captured at import, so tests can vary them per case. A deployment changes a value by restarting. The one exception is the delivery retention getter, which the model reads at import time (see Notes).

## Key elements
- `webhooksConfig`: the `defineConfig({ name: 'webhooks', shape })` object. Its shape has four env vars:
  - `NODE_WEBHOOK_SECRET_ENCRYPTION_KEY`: a `versionedKeyRing` that is required. It has `minLength: 16`, `minBytes: 32` and a placeholder value, `your-webhook-secret-encryption-key-here`.
  - `NODE_WEBHOOK_SUBSCRIPTION_CAP`: an `int` with default 20 and min 1.
  - `NODE_WEBHOOK_SECRET_OVERLAP_HOURS`: an `int` with default 24 and min 1.
  - `NODE_WEBHOOK_DELIVERY_RETENTION_DAYS`: an `int` with default 30 and min 1.
- `getWebhookEncryptionKeyRing()`: returns the parsed `VersionedKey[]` used to encrypt each subscription's secret ring.
- `getWebhookSubscriptionCap()`: returns the maximum number of subscriptions one tenant may hold.
- `getWebhookSecretOverlapMs()`: returns the overlap hours converted to milliseconds with `HOUR_MS`. This is how long a superseded ring secret keeps signing after its replacement was minted (the Standard Webhooks bounded overlap).
- `getWebhookDeliveryRetentionDays()`: returns how many days a delivery row survives before Mongo's TTL index removes it.

## Relationships
- **`src/infrastructure/config/define.ts` and `src/infrastructure/config/fields.ts`**: supply `defineConfig`, `int` and `versionedKeyRing`, which build the config.
- **`src/infrastructure/security/versioned-secret.ts`**: supplies the `VersionedKey` type for the key-ring getter's return type.
- **`src/domain-primitives/time.ts`**: supplies `HOUR_MS` for the overlap conversion.
- **`src/modules/webhooks/secrets.ts`**: the subscription secret ring is encrypted under the key ring configured here.
- **`src/modules/webhooks/services/subscriptions.ts`**: checks the subscription cap against a `{ tenant }` count before every create, and again by insertion rank afterwards.
- **`src/modules/webhooks/model.ts`**: reads the retention days at import time to create the TTL index.
- **`src/modules/webhooks/module.ts` and `src/modules/webhooks/services/reencrypt.ts`**: both are graph neighbors. The file content shows no interaction with either.

## Notes
- The shipped placeholder key would make every stored secret recoverable by anyone who has read the repo. The `required` options (min length, min bytes, placeholder) guard against this, in the same way as `NODE_TOTP_ENCRYPTION_KEY`.
- The key ring is parsed the same way as `getTotpEncryptionKeyRing` in `src/modules/account/session/config.ts`. See `parseVersionedKeyRing` for the wire format.
- The subscription cap exists as a fan-out guard: one event times N subscriptions is N deliveries.
- The retention value is read once at import time by the model, because the TTL index is created once at startup. Changing it therefore needs a restart.
