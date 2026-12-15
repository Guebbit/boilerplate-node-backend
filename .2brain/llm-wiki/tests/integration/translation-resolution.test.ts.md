---
source: tests/integration/translation-resolution.test.ts
source_sha256: f47cc9b8b9c945873686d5cc7b4757a909ced675578b3e52cef3f0c270074196
context_sha256: afdcf920f15ca8bae05e65bb2a91d672830b43e7c3844f41f67cf63e7336255b
generated_at: 2026-12-14T13:17:45.366286+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/translation-resolution.test.ts

## Purpose
Integration tests verifying that note reads resolve to the caller's negotiated language (`Accept-Language`). Single notes and whole pages should resolve in one batched query, and untranslated content should fall back to the source text instead of being blanked. It lives at the top level rather than under a module's `tests/` because it spans the notes read path and a row owned by the `locales` module.

## Key elements
- `FALLBACK` — the constant `'en'`, the fallback locale for this suite's environments (the file's comment points to `.env-note`).
- `publishedNote(title, ownerId?)` — creates a published note (`NoteStatus.published`, `publishedAt: now`). It uses the given owner, or creates a fresh user if none is passed.
- `givenTranslation(noteId, locale, title)` — stores a translation through `translationRepository.upsertEntityLocale('note', …)` with source `'human'`. For non-fallback locales it also passes the extra `'digest'` argument.
- `GET /notes/:id` tests:
  - `Accept-Language: it` returns the Italian title.
  - An untranslated note returns the source title.
  - `it-CH` resolves to the base `it` translation.
- `GET /notes` tests (authenticated as `admin`):
  - Every item on the page is translated.
  - A page mixing translated and untranslated items keeps the fallback title for the untranslated ones.

## Relationships
- `@tests/contract` is imported for its side effects, and `setupTestDb()` from `tests/support/setup-test-db.ts` is called to set up the test database.
- `api` and `authenticateAs` from `tests/support/http.ts` make the HTTP requests and supply the admin bearer token.
- `createUser` (users factories), `createNote` (notes factories), and `givenLocale` (locales factories) seed the data.
- `translationRepository` from `src/modules/locales/repository.ts` writes translations directly.
- `NoteStatus` comes from `src/types/index.ts`.

## Notes
- Locales must be registered with `givenLocale('it')` before translations are stored. The fallback test skips this because no translation exists.
- The `GET /notes` tests assert titles sorted or keyed by id, so they don't depend on response order.
- The "one query" claim is stated in the header comment. These tests check the resolved titles, not the query count.
