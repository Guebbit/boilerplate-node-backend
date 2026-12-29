---
source: src/kernel/registry.ts
source_sha256: e86c19dbbd1488773029165ac2430745bdcf5fb595788a509928b38938e21717
context_sha256: 17878319d99bcd346c619e4f21079b1727051c396f606e916431ce9c69565082
generated_at: 2026-12-29T05:25:25.454916+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/registry.ts

## Purpose
The module registry: the typed contract that turns the generated module list in `src/modules.ts` into a running application. A module is a typed value (a manifest), and everything it needs the application to do for it is declared in that one object. The file defines the types a module uses to register capabilities with the app tier. This lets infrastructure and kernel code use those capabilities without importing `src/modules/*`.

## Key elements
- **`ImageTarget`**: a module's image-digest writeback. `writeback(documentId, key, urls)` persists `imageUrl` and `thumbnailUrl`. It only does so if the document's `pendingImageKey` still equals `key`. It returns whether a document matched. Registered under `imageTargets`; the image worker looks it up by the `collection` string in its job payload.
- **`ModuleConsumer`**: a module's own queue consumer declaration, registered under `consumers`. Fields:
  - `queue`: one of the generated `WORKER_CHANNELS`.
  - `kind`: a `JobKind`, `external` (I/O) or `heavy` (CPU/memory), which decides the worker process that takes the job.
  - `handler(message)`: returns true to ack and false to park (a permanent rejection). A throw nacks and retries.
  - `schema`: a Zod contract the message must satisfy.
  - `prefetch?`: defaults to 1.
  - `fallbackSweep?`: sends work from the module's own durable rows while the broker is down.
- **`TranslatableTarget`**: declares that a collection carries translatable user content, registered under `translatables`. Members:
  - `collection` and `cacheTag`.
  - `revisionOf`: the entity's version, or `undefined` if it doesn't exist.
  - `sourceOf`: the default-language field text.
  - `markEdited`: stamps the document so its `ETag` moves.
  - `fieldRules`: a required Zod object for one locale's fields.
- **`PublicEventProjection`** (`eventType`, `data`) and **`PublicEventTarget`** (`toPublicEvent(payload: never)`): map a domain event to a webhook-visible public event, or to `undefined` for none. Registered under `publicEvents`, keyed by domain event name. The webhook module consumes them through `resolvePublicEvents`.
- **`SitemapEntry`** (`path`, optional `lastmod`): one sitemap address, as a path under `/<locale>/`.
- The file also starts a sitemap-sources declaration, registered under `sitemapSources`.
- The imports include `assertModuleConfig` (from `@kernel/module-config`), `markDomainEventsWired` (from `@kernel/events`), and the types `ConfigSlice`, `Config`, `RateLimitBudget`, `AuditAction` and `ReencryptReport`. The listing is truncated, so how the manifest itself, the functions that consume these types and the sitemap type are defined isn't visible here.

## Relationships
- **`src/app/workers.ts`, `src/app/worker-process.ts`, `src/app/jobs.ts`**: the app tier collects `consumers`. `app/workers.ts` is what actually calls `consumeFromQueue` for each one. `JobKind` selects the worker process.
- **`src/infrastructure/adapters/job-kinds.ts`**: provides the `JobKind` type used by `ModuleConsumer.kind`.
- **`src/infrastructure/config/define.ts`**: provides `ConfigSlice`.
- **`src/infrastructure/observability/audit.ts`**: provides `AuditAction`.
- **`src/app.ts`, `src/app/config.ts`, `src/app/process-boot.ts`**: app-tier code that sits alongside the registry in the dependency graph.
- **`scripts/docs/generate-jobs.ts`, `scripts/docs/jobs-render.ts`, `scripts/docs/generate-rate-limit-budgets.ts`, `scripts/contracts/asyncapi-bundles.ts`, `scripts/ops/prepare-job.ts`, `scripts/ops/run-job.ts`**: scripts linked to the registry in the graph, probably because they read the registered module data for jobs, rate-limit budgets and contract bundles.
- Image worker, translation resolver and webhook module: these consume the target types without importing modules, as the file's doc comments describe.

## Notes
- The registry exists to keep import boundaries intact. Per the doc comments, `image.worker.ts`, `kernel/translation.ts` and the webhook publisher can't import `src/modules/*` (`boundaries/dependencies` in `eslint.config.ts`). Modules therefore register targets that those consumers resolve by key.
- `src/modules.ts` is generated from the module folders (`npm run regenerate`), so enabling a domain means adding its folder.
- `ModuleConsumer.handler` is declared as a method, not a property, so each module keeps its own job payload type. A property function type would force `unknown`.
- `PublicEventTarget.toPublicEvent` takes `never` as its payload, which lets an entry typed for one concrete payload be stored in a shared map.
- `ImageTarget.writeback` is guarded by `pendingImageKey`. This makes redelivered or superseded jobs a no-op.
- `TranslatableTarget.fieldRules` is required, so a module can't compile without answering.
