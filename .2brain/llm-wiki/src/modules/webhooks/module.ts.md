---
source: src/modules/webhooks/module.ts
source_sha256: 59a6caa4ab905fda01fb0a7488e7ef5e0817160c46e4e2ee254f2db3c4b662a0
context_sha256: f46e8dd9df76673ca6aac6fbba81379785ce36c311ab12a0d7aa7492f0ea8ebb
generated_at: 2026-12-29T06:39:30.247567+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/module.ts

## Purpose
Manifest entry for the `webhooks` module: outbound webhook subscriptions, the delivery log, and the admin surface over both. It wires the module's routes, jobs, queue consumer, config, re-encryption and personal-data handling into the kernel registry. It reacts to domain events that other modules name in their manifests' `publicEvents`. Neither side imports the other.

## Key elements
- **`onRegistered(modules)`** runs once all enabled modules are known. It does three things:
  - Calls `webhooksService.subscribeToWebhookEvents(resolvePublicEvents(modules))`.
  - Calls `webhooksService.registerWebhookCatalog` with the module names.
  - Logs a warning if `isQueueEnabled()` is false. In that case deliveries go out via the retry sweep (`npm run job sweep:webhook-retries`, run per minute) instead of immediately.
- **Default export** is the `AppModule` manifest (`satisfies AppModule`), with these fields:
  - `mounts`: two routers, `router` and `secretRouter`, both at `/webhooks`.
  - `jobs`: `webhooksJobs`.
  - `locales`: the `locales` directory next to this file.
  - `consumers`: one consumer on `WORKER_CHANNELS.WEBHOOK_DELIVER`, with `kind: 'external'`, `handler: webhooksService.processDeliveryJob`, `schema: WebhookDeliverJobPayloadSchema` and `prefetch: 5`. Its `fallbackSweep` is `webhooksService.sendDueWebhookDeliveries`.
  - `config`: `[webhooksConfig.slice]`.
  - `reencrypt`: `webhooksService.reencryptWebhookSecrets`, because each subscription's signing-secret ring is encrypted at rest.
  - `personalData`: one entry, section `webhookOwnership`. `collect` resolves `undefined`, so nothing appears in exports. `erase` calls `webhooksService.forgetOwner(userId, session)`.

## Relationships
- `@kernel/registry` (`src/kernel/registry.ts`) supplies the `AppModule` type and `resolvePublicEvents`.
- `routes.ts` and `secret-routes.ts` provide the two mounted routers.
- `services/index.ts` provides `webhooksService`: event subscription, catalog registration, the delivery job handler, the fallback sweep, secret re-encryption and owner erasure.
- `config.ts` provides `webhooksConfig.slice`. `jobs.ts` provides `webhooksJobs`.
- `infrastructure/adapters/queue.ts` provides `isQueueEnabled`. Its `consumeFromQueue`/`handleDelivery` also runs the consumer's schema check.
- `infrastructure/adapters/logger.ts` is used for the no-broker warning.
- `src/types/index.ts` provides `WORKER_CHANNELS` and `WebhookDeliverJobPayloadSchema`.
- `openapi.yaml` is the module's API spec and sits alongside the routes.
- Tests that exercise the module include `tests/unit/module.test.ts`, `tests/integration/reencrypt.test.ts`, `tests/cross-cutting/webhook-event-producers-core.test.ts` and `tests/integration/erasure.test.ts`.

## Notes
- Event subscription is done in `onRegistered`, not `subscribe()`, because the full module list that `resolvePublicEvents` needs only exists by then. The `locales` module's `translatables` lookup is built the same way.
- `processDeliveryJob` is used directly as the handler with no guard in front of it. The consumer `schema` already rejects jobs missing required fields before the handler runs.
- `prefetch: 5` reflects that each job is one I/O-bound signed POST. A dead endpoint's hard timeout in `transport/webhook-delivery.ts` shouldn't let a burst of jobs pile up serially.
- The delivery row is the work's own durable store, so no `jobs` row is created while the broker is down. The `fallbackSweep` picks up due deliveries instead.
- `ownerUserId` on a subscription is only a pointer to the operator or API key that configured the integration. No personal data or email is copied or stored. The pointer is cleared when that account is erased.
