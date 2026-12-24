---
source: src/kernel/registry.ts
source_sha256: e86c19dbbd1488773029165ac2430745bdcf5fb595788a509928b38938e21717
context_sha256: f938bb0afa79a178e098e862922b3a6eef2f7a44de06263b1edeb41e0a59ef54
generated_at: 2026-12-24T04:25:58.784115+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/registry.ts

## Purpose
The module registry: the kernel-level type contract that turns the generated module list in `src/modules.ts` into a running application. A module is a typed value (a manifest object) declaring everything it needs the application to do for it. This file defines the manifest's supporting types. Those types let infrastructure and kernel code use module-provided behavior without importing `src/modules/*`, which the ESLint boundary rules forbid.

## Key elements
The visible part of the file defines these interfaces. Each is registered under a key on a module's manifest.

- **`ImageTarget`** (`imageTargets`): a `writeback(documentId, key, urls)` callback. The image digest worker, or the no-broker inline fallback, uses it to persist `imageUrl`/`thumbnailUrl` on the module's collection. It only writes if the document's `pendingImageKey` still equals `key`, so stale or duplicate deliveries are no-ops. It returns whether a document matched.
- **`ModuleConsumer`** (`consumers`): a module's queue consumer declaration.
  - Fields: `queue`, `kind` (a `JobKind`: `external` for I/O, `heavy` for CPU/memory), `handler`, `schema` (a Zod contract), optional `prefetch` (default 1), and optional `fallbackSweep`.
  - `handler` returns `true` to ack and `false` to park (a permanent rejection). Throwing nacks and retries.
  - `handler` is declared as a method so each module keeps its own payload type.
  - `fallbackSweep` is for work with its own durable row (such as webhook deliveries). It sends what the broker would have carried while the broker is down.
- **`TranslatableTarget`** (`translatables`, keyed by `entityType`): lets the translation machinery work on a module's collection without importing it. It has:
  - `collection`
  - `revisionOf`: the version and ETag source, or `undefined` if the entity is missing
  - `cacheTag`
  - `sourceOf`: the default-language text
  - `markEdited`: bumps the entity's version
  - `fieldRules`: a required Zod object of per-locale field rules
- **`PublicEventProjection`**: a `{ eventType, data }` pair describing a webhook-visible event.
- **`PublicEventTarget`** (`publicEvents`, keyed by domain event name): `toPublicEvent(payload)` returns a `PublicEventProjection` or `undefined`. The webhook module collects these through `resolvePublicEvents`. `payload` is typed `never`, as in `src/kernel/events.ts`'s handler map.
- **`SitemapEntry`**: `{ path, lastmod? }`, a page under `/<locale>/`, where `''` is the home page.
- A sitemap-sources declaration (`sitemapSources`) follows, but the visible content cuts off before its definition.

The file also imports `assertModuleConfig` from `@kernel/module-config` and `markDomainEventsWired` from `@kernel/events`. Types come from `@types`, `@infrastructure/config/define` (`ConfigSlice`), the audit and reencrypt modules, and `@infrastructure/adapters/job-kinds`. The visible part does not show how these are used.

## Relationships
- `src/infrastructure/adapters/job-kinds.ts`: supplies the `JobKind` type that `ModuleConsumer`'s `kind` field uses.
- `src/infrastructure/config/define.ts`: supplies `ConfigSlice`, imported as a type.
- `src/app/workers.ts`: according to the file's docs, this is what calls `consumeFromQueue` for each collected `ModuleConsumer`, once it knows the broker is enabled.
- Other neighbors (`src/app.ts`, `src/app/config.ts`, `src/app/jobs.ts`, `src/app/process-boot.ts`, `src/app/worker-process.ts`, the `scripts/` job, docs and contract generators, and `scenarios/support/demo.ts`) depend on this file. Their specific usage is not visible in the shown portion.

## Notes
- The recurring design is that the app tier sees every module and infrastructure and kernel code see none. Modules register declarations, and the generic code collects and calls them.
- `fieldRules` is required so that a module cannot compile without answering, like `personalData` elsewhere in the manifest.
- The module list is generated from the module folders (`npm run regenerate`), so enabling a domain means adding its folder.
- The manifest reference is `docs/understand/modules.md#the-manifest`.
