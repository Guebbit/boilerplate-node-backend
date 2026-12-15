---
source: src/kernel/registry.ts
source_sha256: e7502b97e701b17d04ff8ff380e393414904c0f9f3a02d8068cc9e2045f81c89
context_sha256: f457bc1de43a345d4103a7dba489390ad2fc387dc75397bbca3ba6069099da5e
generated_at: 2026-12-14T11:05:05.297356+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/registry.ts

## Purpose
The module registry: the layer that turns the typed module list into a running application. A module is a typed value, and everything it needs the application to do for it is declared in one manifest object. This file defines the types for those declarations. The "app tier sees every module, infrastructure and kernel see none" boundary rule exists so that infrastructure and kernel code can't import `src/modules/*`. Modules register callbacks and descriptors instead.

## Key elements
- `ImageTarget` (manifest key `imageTargets`): a `writeback(documentId, key, urls)` callback that persists `imageUrl`/`thumbnailUrl` after image digest. It only writes if the document still names `key` as its `pendingImageKey`. This makes stale or duplicate deliveries a no-op. It returns whether a document matched. The image worker resolves it by the `collection` string in its job payload.
- `ModuleConsumer` (key `consumers`): a module's own queue consumer declaration. Its fields:
  - `queue`: one of `WORKER_CHANNELS`.
  - `kind`: a `JobKind`, either `external` (I/O) or `heavy` (CPU/memory), which decides which worker process takes it.
  - `handler(message)`: returns `true` to ack and `false` to park (a permanent rejection). Throwing nacks and retries. It is a method rather than a property so each module keeps its own payload type.
  - `schema`: required; the handler receives parsed output.
  - `prefetch`: optional.
  - `fallbackSweep`: optional; for work with its own durable row (for example webhook deliveries), it sends from those rows while the broker is down.
- `TranslatableTarget` (key `translatables`, keyed by `entityType`): lets the translation machinery work on a module's collection without importing it. Its members:
  - `collection`
  - `revisionOf` (returns the edit counter, or `undefined` if there is no such document)
  - `cacheTag`
  - `sourceOf` (default-language text)
  - `markEdited` (bumps the document's version/ETag; returns `false` if the document is gone)
  - `fieldRules` (a required Zod object of per-locale field rules)
- `PublicEventProjection` and `PublicEventTarget` (key `publicEvents`, keyed by domain event name): `toPublicEvent(payload)` maps a domain event to a webhook-visible `{ eventType, data }`, or `undefined` for none. The webhook module subscribes generically through `resolvePublicEvents`. `payload` is typed `never` so that one registry slot can hold handlers for any event payload.
- `SitemapEntry`: a `path` under `/<locale>/` (`''` is home) and an optional `lastmod`. A module's sitemap source (manifest key `sitemapSources`) provides these.
- The file also imports `assertModuleConfig`, `markDomainEventsWired`, `ConfigSlice`, `Router`, `AuditAction`, `ReencryptReport`, `RateLimitBudget` and `Config`. This suggests the manifest type covers routes, config, audit, re-encryption and rate limits too. The visible portion doesn't show those definitions, nor `resolvePublicEvents`.

## Relationships
- `src/infrastructure/adapters/job-kinds.ts`: supplies the `JobKind` type that `ModuleConsumer` uses for its `kind` field.
- `src/app/workers.ts`: collects each module's `consumers` and calls `consumeFromQueue` for them, only once it has decided the broker is enabled.
- `src/app/jobs.ts`, `src/app/worker-process.ts`, `src/app/process-boot.ts`, `src/app.ts`, `src/app/config.ts`: app-tier files that consume the registry.
- `scripts/docs/generate-jobs.ts`, `scripts/docs/jobs-render.ts`, `scripts/docs/generate-rate-limit-budgets.ts`, `scripts/contracts/asyncapi-bundles.ts`, `scripts/ops/prepare-job.ts`, `scripts/ops/run-job.ts`, `scripts/ops/reapply-erasures.ts` and `scenarios/support/demo.ts`: scripts and scenarios in the graph that depend on the registry, probably to read the module list and its declarations. The visible content doesn't show how each one uses it.

## Notes
- The architecture rule is enforced by the `boundaries/dependencies` ESLint rule in `eslint.config.ts`. Adding a cross-module capability means adding a new registry target type, not an import.
- `ImageTarget.writeback`'s `pendingImageKey` guard is what makes redelivery safe.
- `fieldRules` is required on `TranslatableTarget`, so a module can't compile without answering the question.
- Park (return `false`) and retry (throw) mean different things in `ModuleConsumer.handler`.
- The module list is generated from the module folders into a typed file (`npm run regenerate`). The image worker, the translation resolver and the webhook module read `ImageTarget`, `TranslatableTarget` and `PublicEventTarget` respectively, instead of importing modules.
