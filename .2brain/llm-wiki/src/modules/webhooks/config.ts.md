---
source: src/modules/webhooks/config.ts
source_sha256: deb258ef1914719e70367aba086d834021a2c9fbfbd471d182c6c745fad98054
context_sha256: e855a9c8d6a1901ce852a60d787dc9ad866539914693019b745f9c0ced000ed6
generated_at: 2026-12-29T06:38:42.985989+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/config.ts

## Purpose
Declares the webhooks module's environment-derived configuration and exposes typed getters for it. Values are read on each call rather than captured at import, so tests can vary them per case. A deployment changes one with a restart. The file notes this is the pattern every module's `config.ts` follows.

## Key elements
- `webhooksConfig`: the `defineConfig({ name: 'webhooks', shape })` result. The shape has four env vars:
  - `NODE_WEBHOOK_SECRET_ENCRYPTION_KEY`: a `versionedKeyRing` marked required (`minLength: 16`, `minBytes: 32`) with a shipped placeholder value, `your-webhook-secret-encryption-key-here`.
  - `NODE_WEBHOOK_SUBSCRIPTION_CAP`: an `int`, default 20, min 1.
  - `NODE_WEBHOOK_SECRET_OVERLAP_HOURS`: an `int`, default 24, min 1.
  - `NODE_WEBHOOK_DELIVERY_RETENTION_DAYS`: an `int`, default 30, min 1.
- `getWebhookEncryptionKeyRing()`: returns the parsed `VersionedKey[]` for the secret-encryption key ring.
- `getWebhookSubscriptionCap()`: the maximum number of subscriptions one tenant may hold.
- `getWebhookSecretOverlapMs()`: `NODE_WEBHOOK_SECRET_OVERLAP_HOURS` converted to milliseconds with `HOUR_MS`. It is how long a superseded ring secret keeps signing after its replacement was minted (the Standard Webhooks bounded overlap).
- `getWebhookDeliveryRetentionDays()`: how many days a delivery row lives before Mongo's TTL index removes it.

## Relationships
- `@infrastructure/config/define` supplies `defineConfig`. `@infrastructure/config/fields` supplies `int` and `versionedKeyRing`.
- `@infrastructure/security/versioned-secret` supplies the `VersionedKey` type.
- `@domain-primitives/time` supplies `HOUR_MS`, used for the overlap conversion.
- `./secrets.ts` uses the key ring to encrypt each subscription's secret ring.
- `services/subscriptions.ts` checks the subscription cap before every create, then again by insertion rank after the create.
- `services/reencrypt.ts` is a graph neighbor. This file shows no direct interaction with it.

## Notes
- The encryption key has a placeholder, and the config rejects it. Otherwise anyone who has read the repo could recover every stored secret. The file says this is the same failure shape `NODE_TOTP_ENCRYPTION_KEY` guards against.
- The key ring is parsed like `getTotpEncryptionKeyRing` in `account/session/config.ts`. See `parseVersionedKeyRing` for the env var's wire format.
- The subscription cap guards fan-out cost, since one event with N subscriptions means N deliveries. The post-create rank check catches nearly every race at the boundary. A rare extra subscription can stay, and that is accepted.
- Retention days is the exception to the "read per call" rule in practice. The model reads it once at import, so changing it requires a restart.
