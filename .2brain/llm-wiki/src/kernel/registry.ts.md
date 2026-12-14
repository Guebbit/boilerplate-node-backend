---
source: src/kernel/registry.ts
source_sha256: e7502b97e701b17d04ff8ff380e393414904c0f9f3a02d8068cc9e2045f81c89
context_sha256: f938bb0afa79a178e098e862922b3a6eef2f7a44de06263b1edeb41e0a59ef54
generated_at: 2026-12-14T08:09:50.381949+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/registry.ts

## Purpose
The module registry: the kernel-level type contract that turns the generated module list (`src/modules.ts`) into a running application. A module is a typed value whose manifest declares everything it needs the application to do on its behalf. This file defines the interfaces for those declarations. They let the app tier, which sees every module, wire up infrastructure and kernel code that is not allowed to import `src/modules/*`.

## Key elements
- **`ImageTarget`**: `writeback(documentId, key, urls)` persists digested `imageUrl`/`thumbnailUrl` onto a module's own document. It only writes if the document's `pendingImageKey` still equals `key`, so stale or duplicate deliveries are no-ops. It returns whether a document matched. The image worker resolves it by the `collection` string in its job payload. Registered under `imageTargets`.
- **`ModuleConsumer`**: a module's queue consumer declaration, registered under `consumers`. Its fields are:
  - `queue`: one of `WORKER_CHANNELS`.
  - `kind`: a `JobKind`, `external` for I/O or `heavy` for CPU/memory, which decides the worker process.
  - `handler(message)`: returns `true` to ack and `false` to park. Throwing nacks and retries.
  - `schema`: a Zod contract; the handler receives the parsed output.
  - `prefetch?`: optional, default 1.
  - `fallbackSweep?`: optional, for work with its own durable row, run while the broker is down.
- **`TranslatableTarget`**: declares a collection that carries translatable user content. Registered under `translatables`, keyed by `entityType`. Its fields are:
  - `collection`
  - `revisionOf`: returns the edit counter, or `undefined` if there is no such document.
  - `cacheTag`
  - `sourceOf`: returns the default-language field text.
  - `markEdited`: bumps the entity version (ETag).
  - `fieldRules`: a required Zod object of per-locale field rules.
- **`PublicEventProjection`**: `{ eventType, data }`, the webhook-visible event produced from a domain event.
- **`PublicEventTarget`**: `toPublicEvent(payload: never)` returns a `PublicEventProjection` or `undefined`. It is registered under `publicEvents`, keyed by domain event name, and collected through `resolvePublicEvents`.
- **`SitemapEntry`**: `{ path, lastmod? }`, a page under `/<locale>/`, where `''` is the home page.
- The start of a sitemap-sources declaration, registered under `sitemapSources`.

The imports show that the manifest also touches `Router`, config slices, rate-limit budgets, audit actions, re-encryption reports, `assertModuleConfig` and `markDomainEventsWired`. Their exact use is not visible in the portion of the file shown here.

## Relationships
- `src/infrastructure/adapters/job-kinds.ts` supplies the `JobKind` type used by the `kind` field of `ModuleConsumer`.
- `src/infrastructure/config/define.ts` supplies `ConfigSlice`. `src/kernel/module-config` supplies `assertModuleConfig`. `src/kernel/events` supplies `markDomainEventsWired`.
- `@types` supplies `Config` and `RateLimitBudget`, and the generated `WORKER_CHANNELS` and contract validators referenced in the docs.
- `src/app/workers.ts` is described as the place that calls `consumeFromQueue` for each collected `ModuleConsumer`.
- Other neighbors such as `src/app.ts`, `src/app/config.ts`, `src/app/jobs.ts`, `src/app/process-boot.ts`, `src/app/worker-process.ts`, the `scripts/docs/*` generators and `scripts/ops/*` are not described in the visible content. They are likely consumers of the registry, but that is not shown here.

## Notes
- Every target interface exists because of a dependency wall. Infrastructure, the translation resolver, the webhook publisher and the sitemap builder may not import `src/modules/*` (enforced via `boundaries/dependencies` in `eslint.config.ts`). Modules register declarations instead.
- `ModuleConsumer.handler` is deliberately a method, not a property. That lets each module keep its own payload type instead of being forced down to `unknown`.
- `PublicEventTarget.toPublicEvent` takes `never` as its payload. Any concrete-payload function is assignable to it, so the owning module keeps full type safety.
- `fieldRules` on `TranslatableTarget` is required so a module cannot compile without answering the question.
- A module must not call `consumeFromQueue` at import time. `src/app/workers.ts` decides whether the broker is enabled first.
