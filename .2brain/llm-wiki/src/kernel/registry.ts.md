---
source: src/kernel/registry.ts
source_sha256: e86c19dbbd1488773029165ac2430745bdcf5fb595788a509928b38938e21717
context_sha256: c2ddd689863ad14ca7d5e9fc9aac8cbe9b14973718ece032c9e599948feb3344
generated_at: 2026-12-29T06:14:38.069343+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/registry.ts

## Purpose
The module registry: it turns the typed module list in `src/modules.ts` into a running application. A module is a typed manifest object that declares everything it needs the application to do for it. This file defines the types for those declarations, so infrastructure and kernel code can use module-provided behavior without importing `src/modules/*`. The list is generated from the module folders with `npm run regenerate`.

## Key elements
The visible part of the file defines these contracts. Each is registered on a module's manifest under a named key.

- **`ImageTarget`** (manifest key `imageTargets`): a `writeback(documentId, key, urls)` callback for the image digest pipeline.
  - It writes `imageUrl` and `thumbnailUrl` only if the document's `pendingImageKey` still equals `key`. A stale or duplicate delivery is therefore a no-op.
  - It returns whether a document matched.
  - The image worker resolves it by the `collection` string in the job payload.
- **`ModuleConsumer`** (manifest key `consumers`): a module's own queue consumer declaration.
  - Fields: `queue`, `kind` (a `JobKind`: `external` for I/O, `heavy` for CPU or memory), `handler`, `schema` (a Zod type), optional `prefetch` (default 1), and optional `fallbackSweep`.
  - `handler` returns `true` to ack and `false` to park a permanent rejection. A throw nacks and retries.
  - `fallbackSweep` is for work that keeps its own durable row, such as webhook deliveries. The worker runs it while the broker is down. Work without such a row waits in the `jobs` fallback queue instead.
  - `app/workers.ts` is what calls `consumeFromQueue` for each declaration.
- **`TranslatableTarget`** (manifest key `translatables`, keyed by `entityType`): declares that a collection carries translatable user content.
  - Members: `collection`, `revisionOf` (the entity's version, used for the ETag and for a 404 before any write), `cacheTag`, `sourceOf` (default-language text), `markEdited` (bumps the document's version), and `fieldRules`.
  - `fieldRules` is a Zod object taken from the owning module's write contract. It is required, so a module can't compile without answering.
- **`PublicEventProjection`** and **`PublicEventTarget`** (manifest key `publicEvents`, keyed by domain event name): `toPublicEvent(payload)` maps a domain event to a webhook-visible `{ eventType, data }`, or to `undefined` to fire nothing.
  - `payload` is typed `never` so entries of different event types can share one map.
  - The webhook module subscribes to the collected entries through `resolvePublicEvents`.
- **`SitemapEntry`** (`path`, optional `lastmod`) and the start of a sitemap-source declaration (manifest key `sitemapSources`). The excerpt cuts off before that declaration ends.

The file also imports `assertModuleConfig` and `markDomainEventsWired` from the kernel, and `ConfigSlice`, `Config`, `RateLimitBudget`, `AuditAction`, `ReencryptReport`, `Router` and `ClientSession`. The visible portion doesn't show how they are used.

## Relationships
- **`infrastructure/adapters/job-kinds.ts`**: supplies the `JobKind` type used by `ModuleConsumer.kind`.
- **`infrastructure/config/define.ts`**: supplies `ConfigSlice`.
- **`src/app/workers.ts`**, **`worker-process.ts`** and **`jobs.ts`**: the comments say `app/workers.ts` registers the collected consumers with the queue layer. The other two are graph neighbors that likely use the registry for worker and job wiring.
- **`src/app.ts`**, **`app/config.ts`** and **`app/process-boot.ts`**: app-tier neighbors that likely consume the registry to assemble the application.
- **`scripts/docs/*`**, **`scripts/ops/*`** (`prepare-job.ts`, `run-job.ts`, `reapply-erasures.ts`) and **`scripts/contracts/asyncapi-bundles.ts`**: these scripts depend on the registry, probably to read module declarations such as jobs and rate-limit budgets. The visible portion doesn't show the exact interaction.

## Notes
- Infrastructure and kernel code (the image worker, the translation resolver, the webhook publisher, the sitemap builder) can't import `src/modules/*`. This is enforced by the `boundaries/dependencies` ESLint rule. Each target type exists so a module can register itself instead.
- `ModuleConsumer.handler` is declared as a method, not a property, so each module keeps its own generated payload type.
- A module must not call `consumeFromQueue` from its own `module.ts`. It would run at import time, before `app/workers.ts` has decided whether the broker is enabled.
