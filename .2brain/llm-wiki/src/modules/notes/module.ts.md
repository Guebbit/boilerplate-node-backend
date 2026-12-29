---
source: src/modules/notes/module.ts
source_sha256: 490172917c4a1abc1d6f9402735cfd58bc2b764ca707e2471df573c321c333f5
context_sha256: 8a344e31dc68914c302e2424bb25fe94da49f7e3f190692d2f05de0cf035f94c
generated_at: 2026-12-29T05:26:33.096504+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/module.ts

## Purpose
Declares the `notes` module's manifest, the single object that tells the application everything this module needs. Notes are small items with an owner and a draft, published, archived life. The module is meant to be copied as the template for new domains and anchors the core tests. It is designed to stay standalone: it depends on no module, and no module depends on it. Nothing enforces this.

## Key elements
- **Default export** (`satisfies AppModule`): the manifest. Its fields are:
  - `name: 'notes'`
  - `mounts`: the `router` from `./routes` at `/notes`
  - `config`: `[notesConfig.slice]`
  - `rateLimits`: `notesRateLimits`
  - `publicEvents`
  - `sitemapSources`: `{ notes: notesSitemapSource }`
  - `imageTargets`: `{ [NOTE_IMAGE_COLLECTION]: { writeback: noteRepository.writebackImage } }`
  - `translatables`: a `note` entry with collection `notes` and cache tag `notes`. It spreads `noteRepository.translatable` and adds `noteTranslationFieldRules` as `fieldRules`.
  - `personalData`: one `notes` section, with `collect` set to `collectPersonalData` and `erase` delegating to `eraseForUser(userId, session)`
  - `locales`: the `locales` directory next to the file
- **`publicEvents`** (local const): maps `NOTE_PUBLISHED` to a `PublicEventTarget`. Its `toPublicEvent` produces `{ eventType: 'note.published', data: { noteId, title } }`.
- The header comment holds a table mapping each optional capability to its files and manifest entry. Capabilities listed include events, rate limits, webhook, translations, cover image, sitemap, typed setting, demo seed, metrics/probes/analytics, action endpoint, capabilities and idempotent create. It also points to `orders`, `users` and `payments` as examples of other features.

## Relationships
- `@kernel/registry` supplies the `AppModule` and `PublicEventTarget` types. Other modules such as `webhooks` and `sitemap` read these entries through the registry, so they never import this module by name.
- `@kernel/events` supplies `DomainEventMap`, which types the `NOTE_PUBLISHED` payload.
- `./config` provides `notesConfig`; `./events` provides `NOTE_PUBLISHED`; `./rate-limits` provides `notesRateLimits`; `./routes` provides `router`; `./sitemap` provides `notesSitemapSource`.
- `./model` provides `noteTranslationFieldRules`. `./repository` provides `noteRepository`, supplying `writebackImage` and `translatable`.
- `./services/cover` provides `NOTE_IMAGE_COLLECTION`. `./services/personal-data` provides `collectPersonalData` and `eraseForUser`.
- `tests/unit/manifest.test.ts` is a neighbor test file. `module.yaml`, `ARCHITECTURE.md` and `README.md` are related documentation or metadata.

## Notes
- Each capability is one manifest entry plus its own files, so each can be deleted on its own.
- Changing the module's shape is discouraged, because the copies and the tests rest on it. The header calls this "a strong alert, not a rule".
- Translations: `title` is the default-language column. Other languages live in `locales`' own rows, which go with the note.
- Personal-data erasure deletes the notes and every translated title inside its transaction.
- Some capabilities in the header table need no manifest entry. Metrics, probes and analytics are "found by name". The action endpoint and idempotent create live in the route, not in the manifest.
