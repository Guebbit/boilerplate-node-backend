---
source: src/modules/notes/module.ts
source_sha256: 490172917c4a1abc1d6f9402735cfd58bc2b764ca707e2471df573c321c333f5
context_sha256: 44616a9a3974a38f5b2aa55e59f0bd2550b0be6bc6c9cc0782eb01293f58525e
generated_at: 2026-12-24T23:34:18.930836+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/module.ts

## Purpose
Declares the `notes` module's manifest, which is everything the module asks the application to do for it. Each optional capability is one manifest entry plus its own files, and each can be deleted on its own. The file's header calls `notes` the module to copy when starting a new domain, and the anchor of the core tests. A note has an owner and a draft, published, archived life.

## Key elements
- **`publicEvents`** (local const): maps `NOTE_PUBLISHED` to a `PublicEventTarget`. Its `toPublicEvent` returns `{ eventType: 'note.published', data: { noteId, title } }` for webhooks.
- **Default export**: the manifest object, checked with `satisfies AppModule`. Its entries are:
  - `name: 'notes'`
  - `mounts`: the `router` at `/notes`
  - `config`: `[notesConfig.slice]`
  - `rateLimits`: `notesRateLimits`
  - `publicEvents`
  - `sitemapSources`: `{ notes: notesSitemapSource }`
  - `imageTargets`: keyed by `NOTE_IMAGE_COLLECTION`, with `noteRepository.writebackImage` as the writeback
  - `translatables`: the `note` entry, with collection and cache tag `'notes'`, the repository's `translatable` spread in, and `fieldRules: noteTranslationFieldRules`
  - `personalData`: section `notes`, with `collectPersonalData` and an `erase` that calls `eraseForUser(userId, session)`
  - `locales`: the `locales` directory next to the file

## Relationships
- **`@kernel/registry`**: supplies the `AppModule` and `PublicEventTarget` types. The registry is how other modules, such as `webhooks` and `sitemap`, consume this manifest without importing `notes`.
- **`@kernel/events`**: supplies `DomainEventMap`, which types the `NOTE_PUBLISHED` payload.
- **`./events`**: provides `NOTE_PUBLISHED`.
- **`./config`**: provides `notesConfig`, whose `slice` goes into `config`.
- **`./rate-limits`**: provides `notesRateLimits`.
- **`./routes`**: provides the `router` that is mounted.
- **`./sitemap`**: provides `notesSitemapSource`.
- **`./repository`**: provides `noteRepository`, used for `writebackImage` and `translatable`.
- **`./model`**: provides `noteTranslationFieldRules`.
- **`./services/cover`**: provides `NOTE_IMAGE_COLLECTION`.
- **`./services/personal-data`**: provides `collectPersonalData` and `eraseForUser`.
- **`src/modules/notes/tests/unit/manifest.test.ts`** and **`module.yaml`**: listed as graph neighbors. The file content does not show how they interact with it.

## Notes
- The module should stay standalone. It depends on no other module, and no module depends on it. Nothing enforces this, and the header calls it "a strong alert, not a rule".
- Its shape should not change lightly, because the copies and the tests rest on it.
- Some capabilities listed in the header table are not wired in this file:
  - events are emitted by `src/modules/notes/services/transition.ts`
  - metrics, probes and analytics are "found by name"
  - the action endpoint and idempotent create live in the routes and controllers
- Erasure runs inside the caller's session, which the header says is its transaction. It removes the notes and every translated title.
- `title` is the default-language column. Other languages live in the locales' own rows, which go with the note.
- For other patterns, the header points to `orders` (step-up-gated key, scheduled job, CSV export), `users` (PII at rest, soft delete) and `payments` (outbound port).
