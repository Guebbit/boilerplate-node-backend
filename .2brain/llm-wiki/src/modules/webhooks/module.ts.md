---
source: src/modules/webhooks/module.ts
source_sha256: ad1962c50698f08075878dd4d7e7bf505a91b43c14f4a8edf7a6a3012c2ec015
context_sha256: 5d62ddb0a165067719a78dcdc04b2a51e73c6b10a14fc9b3365a818d6e0b40f9
generated_at: 2026-12-14T12:37:39.499087+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/module.ts

## Purpose
Manifest entry for the `webhooks` module (outbound webhooks: subscriptions, the delivery log, and the admin surface over both). It wires the module's routes, jobs, queue consumer, config, re-encryption and personal-data handling into the kernel registry. It reacts to domain events through the event bus, based on the `publicEvents` that other modules declare in their manifests. It never imports the modules that publish those events, and they never import it.

## Key elements
- **Default export** (`satisfies AppModule`): the manifest.
  - `name: 'webhooks'`.
  - `mounts`: the `router` from `./routes` at `/webhooks`.
  - `jobs`: `webhooksJobs`.
  - `locales`: the `locales` directory next to this file.
  - `config`: `[webhooksConfig.slice]`, covering the secret-ring key, the subscription cap and retention.
  - `reencrypt`: `webhooksService.reencryptWebhookSecrets`. Each subscription's signing-secret ring is encrypted at rest.
  - `consumers`: one entry for the `WORKER_CHANNELS.WEBHOOK_DELIVER` queue (see below).
  - `personalData`: one entry, section `webhookOwnership`.
- **`onRegistered(modules)`**: runs once all enabled modules are known. It:
  - calls `webhooksService.subscribeToWebhookEvents(resolvePublicEvents(modules))`;
  - calls `webhooksService.registerWebhookCatalog` with the module names;
  - logs a warning if `isQueueEnabled()` is false.
- **Delivery consumer**:
  - `kind: 'external'`, `prefetch: 5`.
  - `handler` is `webhooksService.processDeliveryJob`.
  - `schema` is `WebhookDeliverJobPayloadSchema`.
  - `fallbackSweep` is `webhooksService.sendDueWebhookDeliveries`.
- **`personalData` entry**:
  - `collect` resolves `undefined`, so the section appears in no export.
  - `erase` calls `webhooksService.forgetOwner(userId, session)`.

## Relationships
- `@kernel/registry` (`src/kernel/registry.ts`): provides `AppModule` and `resolvePublicEvents`, which turns the modules' `publicEvents` declarations into subscription targets.
- `./routes`, `./services`, `./config` and `./jobs`: supply the router, the service functions used as handler, hooks and sweep, the config slice, and the jobs.
- `src/infrastructure/adapters/queue.ts`: `isQueueEnabled` decides whether the no-broker warning is logged. `consumeFromQueue` in that file runs the consumer and applies the schema.
- `src/infrastructure/adapters/logger.ts`: used for the no-broker warning.
- `src/types/index.ts`: provides `WORKER_CHANNELS` and `WebhookDeliverJobPayloadSchema`.
- `module.yaml`: sits next to this file as the module's descriptor.
- Tests: `src/modules/webhooks/tests/unit/module.test.ts`, `src/modules/webhooks/tests/integration/reencrypt.test.ts`, `tests/cross-cutting/webhook-event-producers-core.test.ts` and `tests/integration/erasure.test.ts` are related to this file through the dependency graph.

## Notes
- Event subscription happens in `onRegistered`, not `subscribe()`. The full module list that the registry lookup needs only exists at that point.
- There is no separate guard before `processDeliveryJob`. The `schema` already rejects jobs missing required fields before the handler runs.
- Without a broker, deliveries go through the retry sweep (`npm run job sweep:webhook-retries`, once per minute) instead of being sent immediately. The delivery row is the durable store, so no `jobs` row is created while the broker is down.
- `ownerUserId` on a subscription is a pointer to the operator who configured the integration, not a copy of personal data. No email is stored. The pointer is forgotten when that account is erased.
