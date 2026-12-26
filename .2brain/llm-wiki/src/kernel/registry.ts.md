---
source: src/kernel/registry.ts
source_sha256: e86c19dbbd1488773029165ac2430745bdcf5fb595788a509928b38938e21717
context_sha256: f457bc1de43a345d4103a7dba489390ad2fc387dc75397bbca3ba6069099da5e
generated_at: 2026-12-24T23:49:50.039904+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/registry.ts

## Purpose
The module registry: the kernel layer that turns the typed module list in `src/modules.ts` (generated from module folders via `npm run regenerate`) into a running application. A module is a typed value, and everything it needs the app to do *for* it is declared in one manifest object. This file defines the manifest-side contract types. They let the app tier see every module while infrastructure and kernel code (which may not import `src/modules/*`) see none of them.

## Key elements
- **`ImageTarget`**: registered under `imageTargets`. It has one `writeback(documentId, key, urls)` method that persists `imageUrl`/`thumbnailUrl` for a finished image digest. The write only applies if the document's `pendingImageKey` still equals `key`, so stale or duplicate deliveries are no-ops. It returns whether a document matched. The image worker resolves it by the job payload's `collection` string.
- **`ModuleConsumer`**: registered under `consumers`. It declares a module's own queue consumer. Its fields are:
  - `queue`: the queue name, one of the generated `WORKER_CHANNELS`.
  - `kind`: a `JobKind`, either `external` (I/O) or `heavy` (CPU/memory), which decides the worker process that takes the job.
  - `handler(message)`: returns `true` to ack and `false` to park (a permanent rejection). Throwing means a transient failure that is nacked and retried. It is declared as a method so each module keeps its own payload type.
  - `schema`: a required Zod contract schema, and the handler receives the parsed output.
  - `prefetch?`: defaults to 1.
  - `fallbackSweep?`: for work that has its own durable rows (e.g. webhook deliveries). The worker runs it while the broker is down. Work without it is held in the `jobs` fallback queue.
- **`TranslatableTarget`**: registered under `translatables`, keyed by `entityType`. It lets the translation resolver validate and cache-invalidate user-authored content without importing modules. Its members are:
  - `collection`
  - `revisionOf` (edit counter or `undefined`, used for 404s and the ETag)
  - `cacheTag`
  - `sourceOf` (default-language text, session-aware)
  - `markEdited` (bumps the entity's version, returns `false` if the document is gone)
  - `fieldRules` (a required Zod object of per-locale field rules; its keys are the translatable fields)
- **`PublicEventProjection`**: `{ eventType, data }`, the webhook-visible form of a domain event.
- **`PublicEventTarget`**: registered under `publicEvents`, keyed by domain event name. `toPublicEvent(payload: never)` returns a projection or `undefined`. The webhook module subscribes generically through `resolvePublicEvents`. `payload` is typed `never` so each module's concretely typed function is assignable.
- **`SitemapEntry`**: `{ path, lastmod? }`, one page under `/<locale>/` (`''` is home). Part of the `sitemapSources` declaration, which is cut off in the visible portion.

The file also imports `assertModuleConfig`, `markDomainEventsWired`, `ConfigSlice`, `Config`, `RateLimitBudget`, `AuditAction`, `ReencryptReport` and `JobKind`. Their use is not visible in the portion shown.

## Relationships
- Imports `JobKind` from `src/infrastructure/adapters/job-kinds.ts`, which types the `kind` field of `ModuleConsumer`.
- `src/app/workers.ts` is the code that calls `consumeFromQueue` for each collected `ModuleConsumer`. `src/app/worker-process.ts`, `src/app/jobs.ts` and `src/app/process-boot.ts` sit alongside it as app-tier consumers of the registry. The scripts under `scripts/ops/` (`prepare-job`, `run-job`, `reapply-erasures`) and `scripts/docs/` (`generate-jobs`, `jobs-render`, `generate-rate-limit-budgets`), plus `scripts/contracts/asyncapi-bundles.ts`, are also graph neighbors. They presumably read module declarations such as jobs and budgets, but the visible content doesn't confirm how.
- `src/app.ts` and `src/app/config.ts` are also neighbors, and `scenarios/support/demo.ts` is a graph neighbor too. The visible content doesn't show how they interact with this file.

## Notes
- The recurring design: infrastructure and kernel code cannot import `src/modules/*` (enforced by `boundaries/dependencies` in `eslint.config.ts`). Each module therefore registers a typed declaration on its manifest, and the consumer looks it up by a string key. The image worker (`infrastructure/adapters/image.worker.ts`) consumes `ImageTarget`, the translation resolver (`kernel/translation.ts`) consumes `TranslatableTarget`, and the webhook module consumes `PublicEventTarget`.
- `ModuleConsumer` is registered rather than calling `consumeFromQueue` in a module's `module.ts`. Otherwise the call would run on import, before `src/app/workers.ts` knows whether the broker is enabled.
- Several members (`fieldRules`, `sourceOf`, `markEdited`, `revisionOf`) are supplied by the owning module because the translation module cannot resolve another module's Mongoose model by collection name.
- Documentation reference: `docs/understand/modules.md#the-manifest`.
