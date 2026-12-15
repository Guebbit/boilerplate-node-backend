---
source: tests/integration/language-negotiation.test.ts
source_sha256: e0ca1d36025ce62ee343794fa96df48e22d2af900b0b1c803d7b4e64bcec97af
context_sha256: 4e09054b79430a10bdfe029271c1dff6c62759defe1d3d98c97c56de5146d88a
generated_at: 2026-12-14T13:11:55.621810+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/language-negotiation.test.ts

## Purpose
Integration test suite that drives the real HTTP routes to check that one language is chosen per request, from all currently switched-on languages. It checks that note text, search, the `Content-Language` header, the API's own messages, the language saved at signup, and live admin activate/deactivate toggles all agree. It covers two cases: a language that exists only as database rows (Spanish, no deployed dictionary file) and a language with a deployed file that an admin switches off (Italian). It sits at the top level because it spans the locales, notes and account modules.

## Key elements
- **Setup hooks**: `setupTestDb()` prepares the test DB. `beforeAll` registers `localeService.readLocaleOverlay()` as the locale override provider. `afterEach` calls `resetLocaleOverrides()`. `afterAll` unregisters the provider.
- **`ENGLISH_NOT_FOUND`**: the English `notes.not-found` string from `translator('en')`. It is the expected fallback wording for Spanish errors.
- **`publishedNote(title)`**: creates a fresh user and a published note they own, so anyone can read it.
- **`givenSpanishNote(title, spanishTitle)`**: registers `es` through `givenLocale`, creates a published note, and upserts a Spanish `title` translation through `translationRepository.upsertEntityLocale`. It then calls `refreshLocaleOverrides()`, which stands in for the refresh timer, and returns the note id.
- **Database-rows-only language tests (Spanish)**:
  - Serves translated note text.
  - Sets `Content-Language: es`.
  - Words API errors in English, falling back per key.
  - Signup saves `locale: es` on the user.
  - English and Spanish responses don't mix across repeated requests.
  - Admin deactivation (`POST /locales/es/deactivate`) takes effect immediately, falling back to `en`.
  - Reactivation takes effect immediately.
  - Registering via `POST /locales` with an active language takes effect without waiting for the timer.
- **Deployed-file language tests (Italian)**:
  - After deactivation, `it` requests get the default language.
  - `GET /locales/it/dictionary` returns 404 for an inactive language.
- **Admin test**: an admin is answered in a switched-off language only when it comes first in `Accept-Language` (`es`). With `en, es;q=0.5`, the live pick (`en`) wins.

## Relationships
- **Test support** (`tests/support/*`): `contract` is imported for its side effects. `setup-test-db` provides DB setup. `http` provides `api()` and `authenticateAs('admin')`.
- **i18n** (`@infrastructure/i18n`): supplies `translator`, `refreshLocaleOverrides`, `registerLocaleOverrideProvider` and `resetLocaleOverrides`. The test wires the override provider to the locales service.
- **Locales module**: `localeService` supplies the overlay. `translationRepository` seeds note translations. `givenLocale` is the factory for locale rows.
- **Users and notes**: `createUser` and `PLAIN_PASSWORD` come from the users factories. `createNote` comes from the notes factories. `userModel` is used to verify the saved signup locale. `NoteStatus` comes from `@types`.

## Notes
- `Accept-Language` is set per request. Tests that need a language active at request time call `refreshLocaleOverrides()`, unless the route under test refreshes it itself (the admin activate/deactivate/create endpoints).
- The Italian deactivation test seeds its translation but does not call `refreshLocaleOverrides()`. It relies on `givenLocale('it')` and the admin deactivate route.
