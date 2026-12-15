---
source: tests/integration/scenarios/webhooks-seed.test.ts
source_sha256: c2d5f68dd14fd727ccde7025ef7c4be69b4d6426eb2654a4485fc50a8a53f7cc
context_sha256: 07ed17fd588f88d8dadf9e77d9ab7a42a5327618d15813692044d4e0f5dc2702
generated_at: 2026-12-14T13:16:00.478815+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scenarios/webhooks-seed.test.ts

## Purpose
Integration test guarding that the demo's seeded webhook subscription is an ordinary, editable one. Every webhook URL is `https://`, so the row the seeder writes directly to the database must be accepted by the contract's own edit body and saved by the service. Otherwise the demo would hold a record its own form cannot save. The sink's origin is exempted from the SSRF private-address check only, so a loopback `https://` URL passes.

## Key elements
- `SINK_URL` — `https://127.0.0.1:3070`, the sink address as the live recipe and `.env-example` give it.
- `ORIGINAL_ROOTS` — the process's default TLS CA certificates, captured before the sink's CA is added.
- `context` — a manager caller (`callerAs('manager')`) with `tenantId` set to `DEPLOYMENT_TENANT_ID` and `analyticsConsent: false`. It is passed to `update`.
- `beforeEach` — sets `NODE_WEBHOOK_DEMO_SINK_URL` to `SINK_URL` and calls `registerWebhookSinkExemption()`, as the development doubles do.
- `afterEach` — calls `clearSsrfExemptOrigins()` and restores the roots with `tls.setDefaultCACertificates(ORIGINAL_ROOTS)`.
- `seededSubscription()` — runs `seedWebhooksCollection()`, then reads the one subscription through `webhookSubscriptionRepository.search` with `UNSCOPED`. It throws if none was written.
- Tests in `describe('seedWebhooksCollection')`:
  - Seeds nothing (`[]`) when `NODE_WEBHOOK_DEMO_SINK_URL` is unset.
  - The subscription URL matches `https://127.0.0.1:3070/<36-char uuid-like id>`.
  - The URL passes `UpdateWebhookSubscriptionBody.safeParse` (imported from `@api/schemas.zod`).
  - `update(...)` succeeds when moving the URL to `${SINK_URL}/another-session`.

## Relationships
- `scenarios/webhooks.ts` — provides `seedWebhooksCollection`, the unit under test.
- `scenarios/support/doubles/webhook-sink.ts` — provides `registerWebhookSinkExemption`, which registers the sink origin.
- `src/infrastructure/adapters/ssrf-exemptions.ts` — provides `clearSsrfExemptOrigins`, used for teardown.
- `src/modules/webhooks/repository.ts` — `webhookSubscriptionRepository` reads back the seeded row.
- `src/modules/webhooks/services/subscriptions.ts` — the `update` service exercised by the edit test.
- `src/infrastructure/persistence/create-repository.ts` — provides the `UNSCOPED` scope for the read.
- `src/kernel/access/tenant.ts` — provides `DEPLOYMENT_TENANT_ID`.
- `tests/support/callers.ts`, `environment.ts`, `setup-test-db.ts` — provide `callerAs`, `setEnvironment` and `setupTestDb()`, which sets up the test database.

## Notes
- `tls.setDefaultCACertificates` needs Node >= 24.5. It is called in `afterEach` so the sink's CA does not leak into other files when a runner shares the process (`--runInBand`, Stryker).
- The SSRF exemption must be registered before each test, and it is cleared after each one.
