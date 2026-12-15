---
source: src/modules/locales/tests/integration/repository.test.ts
source_sha256: f644ee1e3054a1f02fd1066ccc73700d3919e0dffbd8e12649b709b57a2fc453
context_sha256: 9870db181cd83382859fc2e7fd6ea6ec8cf5bec068e454113ed14f7fcaad00de
generated_at: 2026-12-14T11:56:37.426118+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/tests/integration/repository.test.ts

## Purpose
Runs the locales module's write paths against a real Mongo database. The header calls these unit tests in this repo's sense (no HTTP, no auth). They need a real database because an in-memory fake would satisfy these properties by construction. The properties are: the revision counter moving with a write, a cascade spanning two collections, and an import's effect on rows it was not given.

## Key elements
- `setupTestDb()` is called at module level to provision the test database.
- `FALLBACK` is the constant `'en'`, the deployment's fallback locale. The comment says it is set in `.env-example`.
- Helpers:
  - `givenLanguage(tag, entries?, overrides?)` creates a locale with `makeLocale`, then creates frontend entries for it with `makeLocaleEntry`.
  - `givenEntry(locale, app, key, value)` writes one row directly through the repository, bypassing the service, so the app is exactly what the test specifies.
  - `valuesOf(tag)` returns a `Map` of key to value for a language's frontend entries.
  - `revisionOf(tag)` returns the stored revision, or `-1` if the locale isn't found.
  - `failNextBump()` spies on `localeModel.findOneAndUpdate` and makes its next call throw `'bump failed'`.
- `describe('an entry write and its bump are one transaction')` covers `createEntry`, `saveEntryValue` and `removeEntry`. When the bump fails, each must roll back: no new row, the old value kept, the removed row kept. The comment's reasoning is that a row landing without its bump would let a stale import slip past the `If-Match` fence. `jest.restoreAllMocks()` runs in `afterEach`.
- `describe('the revision counter')` asserts each write path separately:
  - The revision moves to 1 when a key is added, a value is edited or a key is removed.
  - A whole import moves it once, not once per row.
  - It does not move when an edit repeats the stored value, when an import changes nothing, or on reads (`readMessages` and `searchEntries`).
  - Other languages' revisions are untouched.
- `describe('importEntries')` covers:
  - The `{created, updated, removed}` counts.
  - `replace: true` deletes keys the body didn't name, and `replace: false` keeps them. The two cases are deliberately asserted as a pair.
  - A replace with an empty body empties the language.
  - Only the language it was given is touched.
  - Transactional rollback (labelled D17e-2): if `localeEntryModel.deleteMany` throws, the upserts are rolled back.
- `describe('deleting a language')` starts with `localeService.removeLanguage('es')`. It expects `success` to be true and `data` to equal `{ removedEntries: 2, removedTranslations: 0 }`. The language must then be gone from `localeRepository.findByTag`. The visible content ends partway through this block.

## Relationships
- `src/modules/locales/repository.ts` supplies `localeRepository`, `localeEntryRepository` and `translationRepository`, which are the main code under test.
- `src/modules/locales/factories.ts` supplies `makeLocale` and `makeLocaleEntry`, used to build documents for setup.
- `src/modules/locales/model.ts` supplies `localeModel` and `localeEntryModel`, which are spied on to inject failures. It also supplies the `LocaleDocument` type.
- `src/modules/locales/services/index.ts` supplies `localeService`, used for `readMessages`, `searchEntries` and `removeLanguage`.
- `src/modules/locales/tests/unit/apps.fixture.ts` supplies the `BACKEND` and `FRONTEND` app identifiers. `FRONTEND` is the default app for the helpers.
- `tests/support/setup-test-db.ts` supplies `setupTestDb`, which sets up the database.

## Notes
- The failure-injection tests only work because the repository wraps the entry write and the counter bump in one transaction. They mock `findOneAndUpdate` (the bump) or `deleteMany` (the removal) and then check that nothing persisted.
- The "does NOT move" cases matter because a repeated PUT or a re-run import must not make clients re-download an unchanged dictionary.
- A comment says an empty-body replace emptying the language is intended. It is why the route sits behind an admin token and an audit record rather than a confirmation.
