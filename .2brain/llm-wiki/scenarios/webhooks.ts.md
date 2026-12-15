---
source: scenarios/webhooks.ts
source_sha256: e17e2f553eddab00aa48b7a2bd36c045786f99a5430c81491c45f15f57cc7ddb
context_sha256: 1f629a22e6dfbe1826155fb48cb09b4670c0e5f0441d186325138314935b5df6
generated_at: 2026-12-14T09:55:38.696566+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/webhooks.ts

## Purpose
Provides the webhooks module's slice of the demo dataset. It seeds a single demo webhook subscription that points at a local sink (`webhook-tester`, behind TLS, or the frontend's Cypress listener). It is inert by default: it seeds nothing unless `NODE_WEBHOOK_DEMO_SINK_URL` is set, so developers who never enable the `integrations` profile don't get a dead subscription.

## Key elements
- `seedWebhooksCollection()` reads the sink base URL from `demoSinkConfig()`. If the URL is unset, it resolves to `[]`. Otherwise it builds one subscription and upserts it with `insertIfAbsent`, returning `[outcome]` (a `SeedOutcome[]`).
- `moduleFixture` (`{ seed: seedWebhooksCollection }`) is this module's entry in the `shop` fixture table.
- Constants:
  - `WEBHOOK_SUBSCRIPTION_ID` is a fixed `_id`, so re-seeding is a no-op.
  - `WEBHOOK_SESSION_ID` is a fixed session UUID. `webhook-tester` auto-creates sessions on the first POST.
  - `WEBHOOK_DEMO_SECRET_ID` is the fixed id of the single ring-secret entry.
  - `WEBHOOK_DEMO_SECRET` is a fixed plaintext `whsec_…` secret. It decodes to "demo-webhook-secret-do-not-use-in-production" and is documented in `.env-example`.
- The subscription document has these fields:
  - `tenant` is `DEPLOYMENT_TENANT_ID`.
  - `url` is the base URL with trailing slashes stripped, plus `/<session id>`.
  - `eventTypes` is `['*']`.
  - `consecutiveFailures` is `0`.
  - `secrets` holds one entry with an encrypted `ciphertext` and `createdAt: new Date()`.

## Relationships
- `scenarios/config.ts`: supplies `demoSinkConfig()`, the source of `NODE_WEBHOOK_DEMO_SINK_URL`.
- `scenarios/seed.ts`: supplies `insertIfAbsent` and the `SeedOutcome` type.
- `src/kernel/access/tenant.ts`: supplies `DEPLOYMENT_TENANT_ID`, used as the subscription's tenant.
- `src/modules/webhooks/repository.ts`: `webhookSubscriptionRepository` is the target of the insert.
- `src/modules/webhooks/secrets.ts`: `encryptRingSecret` encrypts the demo plaintext, bound to the secret id.
- `tests/integration/scenarios/webhooks-seed.test.ts`: the integration test for this seed.

## Notes
- The URL is `https://`, so the edit form can save it. It passes the SSRF guard only because the development doubles register the sink's origin as an exception. The sink's certificate comes from the test CA in `scenarios/support/tls/`.
- The secret is a fixed plaintext rather than one from `mintRingSecret()`. A minted plaintext only exists in the response that created it, so the seed couldn't share it with `webhook-tester` for signature checks. It is for demos only and must never be used as a real secret.
- `createdAt` is set explicitly to satisfy the ring entry's type. Mongoose keeps a supplied `createdAt`, so this value is the one stored.
- The module registry is generated (by `npm run regenerate`), so deleting this file removes its fixture entry.
