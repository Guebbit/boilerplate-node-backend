---
source: src/modules/notes/module.ts
source_sha256: 490172917c4a1abc1d6f9402735cfd58bc2b764ca707e2471df573c321c333f5
context_sha256: 6c75f2f5f3bdf676156ad20dd2dbb18eccce26bbd7fcfdc52e46614c69d8d0cf
generated_at: 2026-12-14T12:00:21.308536+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/module.ts

## Purpose
Declares the `notes` module's manifest, which is everything the module asks the application to do for it. Notes are small items with an owner and a draft, published, archived lifecycle. The file doubles as the template to copy when starting a new domain, and the core tests are anchored on it. The header comment says the module should stay standalone: it depends on no module, and no module depends on it. It also says the module's shape should not change lightly. Nothing enforces either rule.

## Key elements
- **Default export**: the manifest object, checked with `satisfies AppModule`. Its fields:
  - `name: 'notes'`
  - `mounts`: mounts `router` at `/notes`.
  - `config`: `[notesConfig.slice]`.
  - `rateLimits`: `notesRateLimits`.
  - `publicEvents`.
  - `sitemapSources`: `{ notes: notesSitemapSource }`.
  - `imageTargets`: maps `NOTE_IMAGE_COLLECTION` to a `writeback` taken from the note repository.
  - `translatables`: a `note` entry with collection `notes`, cache tag `notes`, the repository's translatable settings spread in, and `fieldRules: noteTranslationFieldRules`.
  - `personalData`: one `notes` section, with `collect: collectPersonalData` and an `erase` that calls `eraseForUser(userId, session)`.
  - `locales`: the `locales` directory next to the file, resolved with `__dirname`.
- **`publicEvents`** (local const): maps `NOTE_PUBLISHED` to a `toPublicEvent` projection. It produces `eventType: 'note.published'` with `data: { noteId, title }`.
- The header table lists the module's optional capabilities, the files behind each, and the manifest entry that enables each one. Some capabilities, such as metrics, probes and analytics, are found by file name and have no manifest entry.

## Relationships
- `src/kernel/registry.ts`: supplies the `AppModule` and `PublicEventTarget` types. The registry is how `webhooks` and `sitemap` consume this module's entries without importing it by name.
- `src/kernel/events.ts`: supplies `DomainEventMap`, which types the `NOTE_PUBLISHED` payload.
- `src/modules/notes/events.ts`: provides the `NOTE_PUBLISHED` event constant.
- `src/modules/notes/config.ts`: provides `notesConfig`, whose `slice` is registered.
- `src/modules/notes/rate-limits.ts`: provides `notesRateLimits`.
- `src/modules/notes/routes.ts`: provides the `router` that is mounted.
- `src/modules/notes/sitemap.ts`: provides `notesSitemapSource`.
- `src/modules/notes/repository.ts`: provides `noteRepository`, from which the image writeback and the translatable settings are taken.
- `src/modules/notes/model.ts`: provides `noteTranslationFieldRules`.
- `src/modules/notes/services/cover.ts`: provides `NOTE_IMAGE_COLLECTION`.
- `src/modules/notes/services/personal-data.ts`: provides `collectPersonalData` and `eraseForUser`.
- `src/modules/notes/tests/unit/manifest.test.ts`: covers the manifest.
- `tests/cross-cutting/webhook-event-producers-core.test.ts` and `tests/integration/erasure.test.ts`: cross-cutting tests that exercise what the manifest registers (webhook events and erasure).

## Notes
- Each capability is one manifest entry plus its own files, so each can be deleted on its own.
- The comments say translated titles live in `locales`' own rows, which go with the note. An erasure deletes the notes and every translated title inside its transaction.
- For patterns this module doesn't show, the header points to `orders` (a step-up-gated key, a scheduled job, a CSV export), `users` (PII at rest, soft delete) and `payments` (an outbound port).
- The documentation reference is `docs/understand/modules.md#the-module-template`.
