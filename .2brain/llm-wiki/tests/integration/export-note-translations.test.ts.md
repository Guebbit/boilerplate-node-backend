---
source: tests/integration/export-note-translations.test.ts
source_sha256: 3b8ca697ad3758d3c51e7a478e1fb5cd1662b3f687518f512fa0134d3a4c0522
context_sha256: 617f13ddf031ee544660c97a77de2673f599f4337ba9679be6454a6c4ecdbf67
generated_at: 2026-12-14T13:08:52.779513+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/export-note-translations.test.ts

## Purpose
Integration test for the account data export. It checks that a note's export includes its titles in the languages the site is served in (under `translations`) and nothing else about its translations. The flow spans the `account`, `notes` and `locales` modules, which don't depend on each other, so the test lives here. It is gated by `// requires-module: account, notes, locales`. The strict contract judge reads the downloaded document.

## Key elements
- `setupTestDb()` plus `beforeEach`/`afterEach`/`afterAll` hooks:
  - `beforeEach` resets domain events, registers `enabledModules`, and gives `localeService` the translatables from `resolveTranslatables`.
  - `afterEach` calls `resetServedLanguages()`, awaits `settleInlineExports()`, then runs `emptyFileSandbox`.
  - `afterAll` clears the translatables.
- `ITALIAN_TITLE`, `FRENCH_TITLE`, `OTHER_ITALIAN_TITLE` — fixture titles. The first is expected in the export. The other two must not appear.
- `givenTranslatedNotes()` — the fixture builder:
  - Creates locales `en` and `it` (active) and `fr` (`active: false`).
  - Creates an admin, a `user` customer, and another customer.
  - Creates one note for the customer (published) and one for the other person.
  - As admin, writes `it` and `fr` titles (origin `human`) for both notes through the `/locales/translations/note/:id` endpoint.
  - Calls `refreshLocaleOverrides()`.
  - Returns the customer, admin, `mineId` and `theirsId`.
- Test 1: the customer's export has exactly one note, with `translations: { it: { title } }`. The text of the file must not contain the French title, the other note's title, the admin's id or email, or the other note's id.
- Test 2: after `setServedLanguages(['it', 'fr'], [])`, a stale in-memory list that still serves `fr`, the export still contains the Italian title and not the French one, because the database has switched `fr` off.

## Relationships
- `@infrastructure/i18n` (`index.ts`): supplies `refreshLocaleOverrides`, `setServedLanguages` and `resetServedLanguages`, which the tests use to load overrides and to simulate or clear a stale served-language list.
- `@modules/locales/services` and `@modules/locales/tests/factories`: the hooks configure the locale service with the resolved translatables, and `givenLocale` creates the locales.
- `@modules/notes/tests/factories`: `createNote` creates the notes.
- `@kernel/registry` and `@kernel/events`: `registerModules`, `resolveTranslatables` and `resetDomainEvents` set up module state per test.
- `src/modules.ts`: `enabledModules` is the module list that gets registered.
- `@modules/account/services/export`: `settleInlineExports` waits for the background export build.
- `@types`: provides `NoteStatus`.
- `tests/support/*` (via `@tests/...` aliases):
  - `account-export` provides `requestAndDownloadExport`.
  - `api` provides `api`, `authenticateAs` and `authenticateAsRole`.
  - `contract` is imported for its side effects.
  - `erasure-sweep` provides `textOf`, which flattens the export for substring checks.

## Notes
- Exports are built in the background and written to a file sandbox, so cleanup must settle them before emptying the sandbox.
- The absence checks lowercase each needle and compare it against the lowercased text, so they are case-insensitive.
- The draft language `fr` is excluded from the export through the database state (`active: false`), not through the in-memory served list.
