---
source: tests/integration/draft-language-preview-core.test.ts
source_sha256: ab005d58987fe5a0fd26036c6b1368f128a1f8428b7855edff85cb7e259b598e
context_sha256: 4d2223b153a8e4360d70910f0253e355683461579ec9084e8416806a53387e43
generated_at: 2026-12-14T13:08:09.905420+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/draft-language-preview-core.test.ts

## Purpose
Integration test proving the "draft language preview" rule on a core entity (the note). A language that exists but is switched off (inactive) with a translation row can be previewed only by staff holding the `display:Locale` permission. Everyone else gets the live (fallback) language. The note item read is private by design, so this file covers who sees the draft, in what language, and how HTTP caching behaves.

## Key elements
- `setupTestDb()`: called at module level to set up the test database.
- `beforeAll` / `afterEach` / `afterAll`: register `localeService.readLocaleOverlay()` as the locale override provider, reset overrides after each test, and unregister the provider at the end.
- `DRAFT_TITLE` (`'Hundekorb'`) and `LIVE_TITLE` (`'Dog basket'`): the draft German title and the live fallback title.
- `givenDraftGerman()`: creates an active `en` locale and an inactive `de` locale. It creates a user and a published note titled in English with a body. It upserts a German `note` translation with only a `title` through `translationRepository.upsertEntityLocale`, then calls `refreshLocaleOverrides()`. It returns the note id.
- `asking(language, bearer?)`: builds `Accept-Language` and optional `Authorization` headers.
- Test groups:
  - **Staff credential holding only `display:Locale`** (from `credentialHolding`):
    - Gets the draft title with `Content-Language: de`, `Cache-Control` containing `no-store`, and no `Cache-Status` header.
    - Gets fields the draft lacks (the body) from the live chain.
    - Gets a 304 with an empty body, the same `ETag` and `no-store` when it sends its own `ETag` back in `If-None-Match`.
    - Gets a 200 with the draft when it sends a visitor's `ETag`.
    - Gets the live title in `en` when `Accept-Language: en, de;q=0.5` makes the draft a lower choice.
  - **Everyone else**: an anonymous visitor and a `customer` role both get a 200 with the live title and `Content-Language: en`.
  - **The oracle**: an admin calls `POST /locales/de/activate`. After that, a visitor's response body equals the earlier preview body, and `Content-Language` is `de`.

## Relationships
- `tests/support/*` (`setup-test-db`, `http`, `credentials`): DB lifecycle, the `api()` HTTP client, the `authenticateAs` and `authenticateAsRole` helpers, and `credentialHolding` for a credential with specific permissions. Imported through the `@tests` alias.
- `src/modules/{users,notes,locales}/tests/factories`: `createUser`, `createNote` and `givenLocale` seed the data.
- `src/modules/locales/repository` (`translationRepository`): writes the draft translation row directly.
- `src/modules/locales/services` (`localeService`): supplies the overlay used as the override provider.
- `src/infrastructure/i18n`: `registerLocaleOverrideProvider`, `refreshLocaleOverrides` and `resetLocaleOverrides` control the in-memory locale override state the request path reads.
- `src/types`: supplies the `NoteStatus` enum used to publish the seeded note.
- It exercises the `/notes/:id` and `/locales/:code/activate` HTTP routes end to end.

## Notes
- Overrides are cached in memory, so each test must call `refreshLocaleOverrides()` after seeding. `afterEach` resets them to prevent leakage between tests.
- The preview response is `no-store` and has no `Cache-Status`, so it stays out of shared caches. Conditional requests against it behave separately from the live answer's ETag.
- `Accept-Language` priority matters: the preview only applies when the draft language is the caller's first choice.
