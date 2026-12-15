---
source: tests/integration/draft-language-never-leaks-core.test.ts
source_sha256: cdb55cfb6f18ca48b8b16ff89195b0bb020e41c6869064d76bfdbadafc96ef47
context_sha256: 39877678e7a0fa320c9cedd915e3ab1168ab5ec80b851e0b041cb4ab026555b3
generated_at: 2026-12-14T13:07:50.967999+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/draft-language-never-leaks-core.test.ts

## Purpose
Integration test asserting that note text stored for a draft (inactive) language is visible only to the editor. Visitors and customers never receive it, and a staff preview made just before a visitor's read doesn't change what that visitor gets.

## Key elements
- **`setupTestDb()`**: Sets up the test database. A `beforeEach` then resets domain events, registers `enabledModules`, and gives `localeService` the translatables resolved from those modules. An `afterAll` clears the translatables with `setTranslatables({})`.
- **`DRAFT_TITLE`**: The constant `'Tazza segreta'`, the draft French title that must not leak.
- **`noteWithDraftFrench()`**: Fixture helper that does the following:
  - Creates locales `en` and `it` (live) and `fr` (`active: false`).
  - Creates a published note titled "Blue mug" owned by a new user.
  - Writes Italian ("Tazza blu") and draft French translations through `localeService.updateEntityTranslations`.
  - Returns the note id.
- **`every reader but the editor`**:
  - A parametrized test (`en`, `it`, `fr`) fetches `GET /notes/:id` as a visitor and as a customer with `Accept-Language`. It checks that the serialized responses don't contain `DRAFT_TITLE`.
  - A second test calls `activateLanguage('fr')` and checks that `title` then equals `DRAFT_TITLE`.
- **`the editor`**: An admin calling `GET /locales/translations/note/:id` gets 200, and `translations` contains the `fr` row with the draft title.
- **`a staff preview just before a visitor's read`**: A visitor reads the note in `fr`, then an admin previews it (200), then the visitor reads again. The two visitor bodies are equal and neither contains the draft title.

## Relationships
- `tests/support/setup-test-db.ts`, `tests/support/http.ts` (and `tests/support/api.ts`) supply the DB setup, the `api()` client and the `authenticateAs` / `authenticateAsRole` helpers.
- `users`, `notes` and `locales` test factories (`createUser`, `createNote`, `givenLocale`) build the fixture data.
- `src/modules/locales/services` (`localeService`) stores translations, activates languages and receives the translatables.
- `src/kernel/registry.ts` (`resolveTranslatables`, `registerModules`) and `src/modules.ts` (`enabledModules`) wire up the real modules.
- `src/kernel/events.ts` (`resetDomainEvents`) clears event state between tests.
- `src/types` provides `NoteStatus`.

## Notes
- The tests run against the real module registration and HTTP routes, not mocks.
- The test names say the leak check covers every reader except the editor. The editor's access is checked only through the translations endpoint (`/locales/translations/note/:id`), not through `/notes/:id`.
