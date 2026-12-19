---
source: src/modules/notes/module.ts
source_sha256: 490172917c4a1abc1d6f9402735cfd58bc2b764ca707e2471df573c321c333f5
context_sha256: 7b1aaa0fb96800a20353b21a9ff9e3e13adc44bce0da6bd632ca42480b8cdcd9
generated_at: 2026-12-19T04:41:26.409625+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/module.ts

## Purpose
The manifest for the `notes` module: a small note with an owner and a draft, published, archived life. It declares everything the module asks the application to do, including routes, config, rate limits, webhook events, sitemap entries, image writeback, translations, and personal-data handling. It is the template to copy when starting a new domain, and the anchor of the core tests. Each optional capability is one manifest entry plus its own files, so each can be deleted on its own.

## Key elements
- **Default export** is the module manifest, typed with `satisfies AppModule`. Its entries:
  - `name: 'notes'`
  - `mounts`: the `router` from `./routes`, at `/notes`
  - `config`: `notesConfig.slice`
  - `rateLimits`: `notesRateLimits`
  - `publicEvents`
  - `sitemapSources`: `{ notes: notesSitemapSource }`
  - `imageTargets`
  - `translatables`
  - `personalData`
  - `locales`: the `locales` directory next to the file
- **`publicEvents`** (local const) maps `NOTE_PUBLISHED` to a `toPublicEvent` projection. The projection emits `eventType: 'note.published'` with `data: { noteId, title }`.
- **`imageTargets`** is keyed by `NOTE_IMAGE_COLLECTION` and writes the finished image digest back through `noteRepository.writebackImage`.
- **`translatables`** registers `note` with collection and cache tag `notes`. It spreads `noteRepository.translatable` and adds `fieldRules: noteTranslationFieldRules`. `title` is the default-language column, and other languages live in the locales' own rows.
- **`personalData`** has one `notes` section. `collect` is `collectPersonalData`, and `erase` calls `eraseForUser(userId, session)`. An export lists the person's notes and their titles in the served languages. An erasure deletes the notes and every translated title inside its transaction.

## Relationships
- `src/modules/notes/config.ts`, `src/modules/notes/rate-limits.ts`, `src/modules/notes/routes.ts`, `src/modules/notes/sitemap.ts`, `src/modules/notes/model.ts`, and `src/modules/notes/repository.ts` supply the values wired into the manifest.
- `src/modules/notes/events.ts` provides `NOTE_PUBLISHED`.
- `src/modules/notes/services/cover.ts` provides `NOTE_IMAGE_COLLECTION`.
- `src/modules/notes/services/personal-data.ts` provides the export and erase functions.
- `src/kernel/registry.ts` supplies the `AppModule` and `PublicEventTarget` types. The `webhooks` and `sitemap` modules consume `publicEvents` and `sitemapSources` through that registry and never import this module by name.
- `src/kernel/events.ts` supplies `DomainEventMap`, which types the published-event payload.
- `src/modules/notes/tests/unit/manifest.test.ts` is a neighbor test for this manifest.
- `shared/rules/rate-limits.yaml` is a neighbor in the graph. The file doesn't reference it directly.

## Notes
- The module should stay standalone: it depends on no module, and no module depends on it. Its shape should not change lightly, because the copies and the tests rest on it. Nothing enforces this, so treat it as a strong alert, not a rule.
- The header comment holds a table mapping each capability to its files and manifest entry. Capabilities found by name (metrics, probes, analytics) and others, such as the action endpoint and idempotent create, are not set in this manifest.
- The header points to `orders` (step-up-gated key, scheduled job, CSV export), `users` (PII at rest, soft delete), and `payments` (outbound port) for capabilities this module does not show. It also refers to `docs/understand/modules.md#the-module-template`.
