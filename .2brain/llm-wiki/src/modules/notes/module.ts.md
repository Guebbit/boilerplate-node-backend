---
source: src/modules/notes/module.ts
generated_at: 2026-12-14T08:14:25.540137+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/module.ts

## Purpose
The `notes` module's manifest: a single default-exported object declaring everything the module asks the application to do for it (routes, config, rate limits, webhook events, sitemap, image writeback, translations, personal data, locales). It is documented as the template to copy when starting a new domain, and as the anchor of the core tests. Each optional capability is one manifest entry plus its own files and can be removed independently.

## Key elements
- **Default export** (`satisfies AppModule`): the manifest. Entries:
  - `name: 'notes'`
  - `mounts`: the `router` from `./routes` at `/notes`
  - `config`: a one-element array holding the config slice from `./config`
  - `rateLimits`: `notesRateLimits`
  - `publicEvents`
  - `sitemapSources`: `{ notes: notesSitemapSource }`
  - `imageTargets`: `{ [NOTE_IMAGE_COLLECTION]: { writeback: noteRepository.writebackImage } }`
  - `translatables`: a `note` entry with `collection: 'notes'`, `cacheTag: 'notes'`, the repository's `translatable` spread in, and `fieldRules: noteTranslationFieldRules`
  - `personalData`: a `notes` section with `collect` and `erase`
  - `locales`: the `locales` directory next to this file
- **`publicEvents`** (local const): maps `NOTE_PUBLISHED` to a `PublicEventTarget` whose `toPublicEvent` produces `{ eventType: 'note.published', data: { noteId, title } }`.

## Relationships
- `src/kernel/registry.ts` supplies the `AppModule` and `PublicEventTarget` types. Other modules such as `webhooks` and `sitemap` consume the manifest through the registry, so they never import `notes` by name.
- `src/kernel/events.ts` supplies `DomainEventMap`, which types the `NOTE_PUBLISHED` payload.
- `src/modules/notes/events.ts` defines `NOTE_PUBLISHED`.
- `src/modules/notes/config.ts` supplies the config slice (`notesConfig`).
- `src/modules/notes/rate-limits.ts` supplies `notesRateLimits`.
- `src/modules/notes/routes.ts` supplies `router`.
- `src/modules/notes/sitemap.ts` supplies `notesSitemapSource`.
- `src/modules/notes/model.ts` supplies `noteTranslationFieldRules`.
- `src/modules/notes/repository.ts` supplies `writebackImage` and `translatable`.
- `src/modules/notes/services/cover.ts` supplies `NOTE_IMAGE_COLLECTION`.
- `src/modules/notes/services/personal-data.ts` supplies `collectPersonalData` and `eraseForUser`.
- `src/modules/notes/tests/unit/manifest.test.ts` is a test of the manifest.
- `shared/rules/rate-limits.yaml` and `src/modules/notes/openapi.yaml` are related by the graph, but this file does not reference them directly.

## Notes
- The header says the module should stay standalone (it depends on no module and no module depends on it), and its shape should not change lightly because copies and tests rest on it. Nothing enforces this.
- Erasure is described as deleting the notes and every translated title inside its transaction. `erase` forwards `userId` and the `session`.
- `title` is the default-language column; other languages live in `locales`' own rows, which go with the note.
- The header's capability table also lists files that are not imported here and are found by name or by route: `metrics.ts`, `probes.ts`, `analytics.ts`, `services/transition.ts`, `services/actions.ts`, `domain/lifecycle.ts` (paths as written in the header, relative to the module), and the `idempotencyKey` in `./routes.ts`.
- The header points to `orders` (step-up-gated key, scheduled job, CSV export), `users` (PII at rest, soft delete) and `payments` (outbound port) for capabilities this module does not demonstrate.
