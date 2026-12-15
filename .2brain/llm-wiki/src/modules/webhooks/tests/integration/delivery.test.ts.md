---
source: src/modules/webhooks/tests/integration/delivery.test.ts
source_sha256: cb17071568c142e98ecc35646102e5141848e73f2587381983d8261a59c7de8a
context_sha256: bd58cd0fc5b0418a8fe68653824ebb52f99f95983a2ab340a412e6b0f24c2ef0
generated_at: 2026-12-14T12:42:53.408673+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/integration/delivery.test.ts

## Purpose
End-to-end integration suite for the webhook delivery pipeline. It runs against a real test database and a real local HTTPS listener that the suite starts and stops itself, not the compose `webhook-tester` service. Per its header, it covers signed delivery, retry on a 500, auto-disable after sustained failure, replay, and the delivery log recording each step. It backs the "seeing it work" section of `docs/modules/webhooks.md`.

## Key elements
- **`jest.mock('node:https')`**: wraps the real `request` to inject the suite's throwaway CA (`TEST_CA_CERT`) into every call. The file notes that `NODE_TLS_REJECT_UNAUTHORIZED` does not work here.
- **`jest.mock('@infrastructure/adapters/ssrf-guard')`**: replaces `resolveSafeOutboundTarget` so loopback hosts pass. It returns a pinned `lookup` for the real TLS connection. The host `internal.example.test` is rejected with a real `SsrfRefusedError('unsafe-address', …)`, so a refused delivery can be read back.
- **`jest.mock('@infrastructure/observability/audit')`**: swaps in `auditPortMock()` from `@tests/ports`. A spy can't redefine the CommonJS namespace getter.
- **`setupTestDb()`**: sets up the test database.
- **`disabledFacts` with `beforeEach`/`afterEach`**: subscribes to `WEBHOOK_SUBSCRIPTION_AUTO_DISABLED` domain events to collect them, then calls `resetDomainEvents()`.
- **`context`**: a manager caller from `callerAs('manager')`, with `analyticsConsent: false`.
- **`createSubscription(url, eventTypes)`**: saves a subscription with one minted ring secret in `TEST_TENANT_ID`.
- **`createPendingDelivery(subscription, eventType)`**: creates a `pending`, attempt-1 delivery row. It returns a `PendingDeliveryFixture` holding `deliveryId`, `eventId`, `eventType`, `occurredAt` and `data`. Jobs are Claim Check style, so only `{ deliveryId }` is passed to the service.
- **`repointSubscription(id, url)`**: changes a subscription's URL to simulate an endpoint moving or recovering.
- **`backdateFailingStreak(id)`**: sets `failingSince` to older than `WEBHOOK_MIN_FAILING_MS`. Auto-disable is time-based, and the suite's chains exhaust in milliseconds.
- **`runChainToCompletion(deliveryId)`**: calls `webhooksService.processDeliveryJob({ deliveryId })` up to `WEBHOOK_MAX_ATTEMPTS` times, until the delivery leaves `pending`.
- **`total()` and `attemptsCounted(outcome)`**: read the `webhookSubscriptionsAutoDisabledTotal` and `webhookDeliveryAttemptsTotal` metric counters.
- **`describe('a successful delivery')`**: starts an HTTPS server answering 200. Visible tests check that:
  - the attempt is counted as a success only;
  - the request carries `webhook-id`, `webhook-timestamp` and a `webhook-signature` that verifies with `verifyWebhookSignatureForTest` against `activeRingSecrets`;
  - the body is the envelope `{ type, timestamp, data }`;
  - the delivery row ends `succeeded`, with `responseCode` 200 and `attempt` 1.

## Relationships
- **`src/modules/webhooks/services/index.ts`**: exports `webhooksService`, whose `processDeliveryJob` is the main entry point being exercised.
- **`src/modules/webhooks/services/deliveries.ts`**: supplies `replay`, imported as `replayDelivery`.
- **`src/modules/webhooks/repository.ts`**: `webhookSubscriptionRepository` and `webhookDeliveryRepository` are used to seed rows and read back state.
- **`src/modules/webhooks/secrets.ts`**: `mintRingSecret` and `activeRingSecrets` create and re-derive signing secrets.
- **`src/modules/webhooks/domain/index.ts`**: provides the constants `WEBHOOK_MAX_ATTEMPTS`, `WEBHOOK_MAX_CONSECUTIVE_FAILURES` and `WEBHOOK_MIN_FAILING_MS`.
- **`src/modules/webhooks/model.ts`**: supplies the `WebhookSubscriptionDocument` type.
- **`src/modules/webhooks/events.ts`** and **`src/kernel/events.ts`**: supply the auto-disabled event constant and the `onDomainEvent`, `resetDomainEvents` and `DomainEventMap` helpers.
- **`src/modules/webhooks/metrics.ts`**: the counters read in assertions.
- **`src/modules/webhooks/audit.ts`** and **`src/infrastructure/observability/audit.ts`**: `webhooksAuditActions` is imported, and the audit port is mocked. `auditPort` and `observePort` are also imported.
- **`src/modules/webhooks/tests/verify-signature.fixture.ts`**: verifies signatures independently of the production code.
- **`tests/support/callers.ts`**: supplies `callerAs` and `TEST_TENANT_ID`.
- **`src/kernel/access/tenant.ts`**: `DEPLOYMENT_TENANT_ID` is imported.

## Notes
- The SSRF guard is mocked on purpose. The real guard always refuses loopback, and its own cases live in `src/modules/webhooks/tests/fuzz/webhook-ssrf.fuzz.test.ts`.
- Signing, the TLS request, retry scheduling, auto-disable and replay all run for real.
- Each `runChainToCompletion` round re-sends the same `{ deliveryId }`. `claimPending` reads the row's current `attempt`, so the test doesn't track it.
- Several imports (`replayDelivery`, `WEBHOOK_MAX_CONSECUTIVE_FAILURES`, `DEPLOYMENT_TENANT_ID`, `auditPort`, `observePort`, `webhooksAuditActions`, `repointSubscription`, `backdateFailingStreak`) are used by tests beyond the visible portion of the file.
