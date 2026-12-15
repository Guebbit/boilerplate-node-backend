---
source: src/modules/notes/tests/integration/translations.test.ts
source_sha256: 10677065ce8aee6fb0e5ad97a7dbe82b3e5943b0cd121b7dc1195f7a8fc3feb7
context_sha256: fde5ff8367c5702c7ce9a62cbf7b8d8cdc6383d245a15aac4d5bc84d129a19dc
generated_at: 2026-12-14T12:06:18.201242+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/integration/translations.test.ts

## Purpose
Integration tests for translating a note's `title` through the `/locales` API. The tests check the full flow. The `notes` module registers itself as a translatable entity type. The default language is the row's own title, and the translations endpoint refuses it. Other languages are stored as separate translation rows that leave the note's title untouched. The file also covers reading and searching notes in the request's language.

## Key elements
- `setupTestDb()`: sets up the test database for the suite.
- `beforeAll` / `afterEach` / `afterAll`: register `localeService.readLocaleOverlay()` as the locale-override provider, reset the overrides after each test, and unregister the provider at the end.
- `registerLanguage(bearer, language)`: registers a language through the real `POST /locales` route, because a translation slot needs a real `locales` row.
- `adminWithLanguages()`: signs in as an admin and registers `en` (the fallback) and `it`.
- `publishedWithItalian(italianActive)`: creates a published note titled "Hello" with an Italian "Ciao" translation. It optionally deactivates `it` first, then calls `refreshLocaleOverrides()`.
- `noteWithItalian(bearer, userId, title, italian, extra)`: creates a published note owned by `userId`, saves its Italian row through the real route, and refreshes the served list.
- `found(response)`: extracts the result ids and `meta.totalItems` from a search response.
- `describe` blocks:
  - **Translating a note's title** (`PATCH /locales/translations/note/:id`):
    - Refuses the default language `en` with a 422 whose details are `{ field: 'en' }`.
    - Stores `it` and leaves the row's own title alone.
    - Refuses a field that isn't declared translatable (`body`).
    - Refuses a null title, a title over 200 characters, and a whitespace-only title. The error detail is `<locale>.title` and the row is unchanged.
    - Stores the title trimmed.
    - Returns 404 for an unknown note.
  - **Reading a note in the request's language** (`Accept-Language`):
    - `GET /notes/:id` resolves the translated title for anyone when the language is active.
    - A draft (deactivated) language is previewed only for staff. That response has `Content-Language: it` and `Cache-Control: private, no-store`. A visitor gets the English title and `Content-Language: en`.
    - The `GET /notes` list also resolves the translated title.
  - **Searching by a translated title**:
    - `GET /notes?text=…` and `POST /notes/search` both find a note by its Italian title when the request language is `it`, and don't find it in `en`.
    - Own-title and body matches still work in Italian.
    - Another person's Italian title finds nothing for an own-notes-only role (`support`) but is found by the admin.
    - A `support` user finds a note they own by its Italian title.
    - The file continues past this point, but the visible content ends mid-test.

## Relationships
- `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`): supplies `registerLocaleOverrideProvider`, `refreshLocaleOverrides` and `resetLocaleOverrides`. The tests use them to control the served-language overlay.
- `@modules/locales` (`src/modules/locales/index.ts`): exports `localeService`, whose `readLocaleOverlay()` is the provider the tests register. The `/locales` routes that the tests call belong to this module.
- `../factories` (`src/modules/notes/tests/factories.ts`): provides `createNote` to seed notes and `fieldOf` to read a stored field straight from the database.
- `@types` (`src/types/index.ts`): provides the `NoteStatus` enum, used to create published notes.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): provides `setupTestDb`.
- `@tests/http` (`tests/support/http.ts`): provides `api`, `authenticateAs` and `authenticateAsRole`.
- `src/infrastructure/i18n/overrides.ts`, `src/modules/locales/services/index.ts` and `tests/support/api.ts` are graph neighbors. This file doesn't import them directly, so the overrides and the locale service are reached through the `@infrastructure/i18n` and `@modules/locales` entry points.

## Notes
- Requests go through the real HTTP routes, and languages and translations are created through them. Only note rows are seeded directly through the factory.
- After saving a translation, the tests call `refreshLocaleOverrides()` so the served language list picks up the change. `resetLocaleOverrides()` runs after each test so state doesn't leak between tests.
- The tests that assert on `Content-Language` and `Cache-Control` encode the preview rule: staff see a draft language uncached, and visitors fall back to English.
