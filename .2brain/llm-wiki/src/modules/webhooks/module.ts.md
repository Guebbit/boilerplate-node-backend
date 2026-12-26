---
source: src/modules/webhooks/module.ts
source_sha256: d17f99f873a142ccbe95cfe80e1fbe082ce61c51f399e73dda0ae701bdcc9c9e
context_sha256: 5d62ddb0a165067719a78dcdc04b2a51e73c6b10a14fc9b3365a818d6e0b40f9
generated_at: 2026-12-25T00:39:24.915829+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/module.ts

## Purpose
Manifest entry for the `webhooks` module: outbound webhook subscriptions, the delivery log, and the admin surface over both. It subscribes to domain events that other modules declare as `publicEvents` in their manifests. The webhooks module never imports the publishing modules, and they never import it.

## Key elements
- **Default export** is an `AppModule` (checked with `satisfies`). Its fields:
  - `name: 'webhooks'`.
  - `mounts`: the `router` from `./routes`, mounted at `/webhooks`.
  - `jobs`: `webhooksJobs`.
  - `locales`: the `locales` directory next to this file.
  - `config`: `[webhooksConfig.slice]`, which covers the secret-ring key, the subscription cap and the retention setting.
  - `reencrypt`: `webhooksService.reencryptWebhookSecrets`. Each subscription's signing-secret ring is encrypted at rest.
  - `consumers`: one queue consumer, described below.
  - `personalData`: one entry, described below.
  - `onRegistered`: the hook described below.
- **`onRegistered(modules)`** runs once all enabled modules are known. It does three things:
  1. It calls `webhooksService.subscribeToWebhookEvents(resolvePublicEvents(modules))`.
  2. It calls `webhooksService.registerWebhookCatalog(...)` with the module names.
  3. If `isQueueEnabled()` is false, it logs a warning. Without a broker, deliveries go out through the per-minute retry sweep (`npm run job sweep:webhook-retries`) instead of immediately.
- **Consumer**:
  - Queue: `WORKER_CHANNELS.WEBHOOK_DELIVER`, kind `external`.
  - Handler: `processDeliveryJob`.
  - Schema: `WebhookDeliverJobPayloadSchema`.
  - `prefetch: 5`.
  - `fallbackSweep`: `sendDueWebhookDeliveries`.
- **`personalData`**: section `webhookOwnership`.
  - `collect` resolves `undefined`, so the section never appears in an export.
  - `erase` calls `webhooksService.forgetOwner(userId, session)`.

## Relationships
- `@kernel/registry` (`src/kernel/registry.ts`) supplies the `AppModule` type and `resolvePublicEvents`, which turns the modules' `publicEvents` declarations into event subscriptions.
- `src/modules/webhooks/services/index.ts` provides `webhooksService`, which holds all the behaviour wired in here.
- `src/modules/webhooks/routes.ts`, `config.ts` and `jobs.ts` provide `router`, `webhooksConfig` and `webhooksJobs`.
- `src/infrastructure/adapters/queue.ts` provides `isQueueEnabled`. The queue's `handleDelivery` validates payloads against `schema` before it calls the handler.
- `src/infrastructure/adapters/logger.ts` provides the no-broker warning.
- `src/types/index.ts` provides `WORKER_CHANNELS` and `WebhookDeliverJobPayloadSchema`.
- `src/modules/webhooks/module.yaml` sits next to this file as the module's descriptor. This file doesn't reference it.
- The tests that cover this module are `src/modules/webhooks/tests/unit/module.test.ts`, `src/modules/webhooks/tests/integration/reencrypt.test.ts`, `tests/cross-cutting/webhook-event-producers-core.test.ts` and `tests/integration/erasure.test.ts`.

## Notes
- Subscription happens in `onRegistered`, not `subscribe()`. The full module list that `resolvePublicEvents` needs only exists at that point. The `locales` module's `translatables` lookup is built here for the same reason.
- The handler has no guard of its own. The queue layer already rejects payloads that fail `schema`, so a second check would be redundant.
- `prefetch: 5` is meant to keep a burst of jobs from piling up behind a dead endpoint's hard timeout. Each job is one signed POST and is I/O-bound.
- The delivery row is the durable store for this work. When the broker is down, no `jobs` row is created and `fallbackSweep` picks the delivery up instead.
- `ownerUserId` on a subscription is only a pointer to whoever configured the integration, either an operator or an API key. It copies no personal data, and no email is stored. Erasing that account forgets the pointer.
