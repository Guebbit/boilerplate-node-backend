---
source: tests/integration/draft-language-preview-core.test.ts
source_sha256: 10508ad8eef5ded365dda4927d1d9cb5261c9dea333f05c17de9cc08c7822fdf
context_sha256: 4d2223b153a8e4360d70910f0253e355683461579ec9084e8416806a53387e43
generated_at: 2026-12-25T00:46:57.284680+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/draft-language-preview-core.test.ts

## Purpose
Integration test proving the "draft language preview" rule on a core entity (the note). A staff credential holding `readAll:Locale` can read a note in a draft (inactive) language. Everyone else, including anonymous visitors and customers, gets the live language. The note's item read is private by design, so this file covers the preview side of the rule: who sees the draft, in which language, and under which cache validator.

## Key elements
- `setupTestDb()` plus `beforeAll`/`afterEach`/`afterAll` hooks. They register `localeService.readLocaleOverlay()` as the locale override provider, reset overrides after each test, and unregister the provider at the end.
- `DRAFT_TITLE` (`'Hundekorb'`) and `LIVE_TITLE` (`'Dog basket'`): the draft German title and the live fallback title.
- `givenDraftGerman()`: creates an active `en` locale and an inactive `de` locale. It creates a published note titled `LIVE_TITLE` with body `'Soft bed'`. It upserts a German `title`-only translation row (`'human'` source) via `translationRepository.upsertEntityLocale`, then calls `refreshLocaleOverrides()`. It returns the note id.
- `asking(language, bearer?)`: builds `Accept-Language` and optional `Authorization` headers.
- Test groups:
  - **Staff credential holding only `readAll:Locale`** (built with `credentialHolding`):
    - Gets the draft title with `Content-Language: de`, `Cache-Control` containing `no-store`, and no `Cache-Status` header.
    - Fields missing from the draft (the body) fall back to the live chain.
    - Gets an empty 304 on a repeated request with its own ETag, still with `ETag` and `no-store`.
    - Gets a 200 with the draft when it sends a visitor's ETag.
    - Gets the live language (`en`) when `Accept-Language` is `en, de;q=0.5`.
  - **Everyone else:** an anonymous visitor and a `customer` (via `authenticateAsRole`) both get a 200 with the live title and `Content-Language: en`.
  - **The oracle:** after an admin (`authenticateAs('admin')`) calls `POST /locales/de/activate`, a visitor's body equals the earlier preview body and the language is `de`.

## Relationships
- `@tests/setup-test-db`, `@tests/http`, `@tests/credentials`: test DB lifecycle, the `api()` client, the auth helpers, and the credential with chosen permissions.
- `@modules/users/tests/factories`, `@modules/notes/tests/factories`, `@modules/locales/tests/factories`: seed the user, note and locale fixtures.
- `@modules/locales/repository` (`translationRepository`): writes the draft translation row.
- `@modules/locales/services` (`localeService`): supplies the overlay used as the override provider.
- `@infrastructure/i18n`: the override provider registration, refresh and reset functions.
- `@types` (`NoteStatus`): used to mark the note published.

## Notes
- The "oracle" test treats the preview as a prediction. Activating the language must make the public response match the preview body exactly.
- `refreshLocaleOverrides()` must run after seeding, and `resetLocaleOverrides()` runs after each test, so overrides don't leak between tests.
- The draft translation covers only `title`, so each test that checks the body depends on the field-by-field fallback.
