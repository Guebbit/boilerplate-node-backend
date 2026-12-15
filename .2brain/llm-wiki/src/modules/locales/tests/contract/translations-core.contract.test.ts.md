---
source: src/modules/locales/tests/contract/translations-core.contract.test.ts
source_sha256: 135b7635a6d1a258d6167f362e3ebac507091078938fe10ec3fe676ca625aa21
context_sha256: 6d941a1609c11be7304a4274961faf55779e91f8f55cd9ce1e1e3df7baa3dfdf
generated_at: 2026-12-14T11:55:24.788001+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/tests/contract/translations-core.contract.test.ts

## Purpose
Contract tests for the `/locales/translations/:entityType/:id` endpoints, using the `note` entity type. They check the "translation door" (GET, PATCH, PUT) for status codes and response shapes that match the spec.

## Key elements
- **`setupTestDb()`**: sets up the test database for the suite.
- **`describe('GET & PATCH ...')`**: covers read and merge-patch behavior:
  - GET on a note with no translations returns 200, `translations: []` and `source.fields` equal to `{ title: 'Cozy Bed' }`.
  - PATCH upserts a locale (`pt`) and returns it with `origin: 'human'` and `outdated: false`.
  - PATCH returns 422 when a locale entry has no `origin`, since a merge patch has no default to apply.
  - PATCH with a stale `If-Match` returns 412 and stores nothing. The ETag is read, then the note's title is edited via `PATCH /notes/:id`, and the entity tag changes because it is shared with the notes endpoint.
  - An unregistered `entityType` (`bogus`) returns 404.
  - `constructor`, `toString` and `__proto__` as `entityType` return 404, because inherited properties are not registered types.
  - A `null` or full entry for the default language (`en`) returns 422.
- **`describe('PUT ...')`**: covers full replace:
  - PUT deletes locales the body doesn't name. `pt` and `de` are seeded, then a PUT naming only `pt` leaves one translation.
  - PUT stores `origin: 'human'` when `origin` is omitted.
  - PUT naming the default language returns 422.

## Relationships
- `@tests/contract` is imported for its side effects, which presumably set up the contract-test environment.
- `@tests/setup-test-db` provides `setupTestDb`.
- `@tests/http` provides `api()` (the request client) and `authenticateAs('admin')`, which returns the `bearer` token and `user`.
- `@modules/notes/tests/factories` provides `createNote`, which creates the source entity for each test.
- `./support` provides `createLanguage(bearer, overrides?)`, which registers a locale (such as `pt`, or `de` with name overrides) before translations are written.
- The 412 test also calls the notes API (`PATCH /notes/:id`) to change the entity's tag.

## Notes
- Every test authenticates as `admin`.
- Locale entries need an explicit `origin` under PATCH, but PUT defaults it to `human`.
- The default language is `en`. It can't be written through either PATCH or PUT, and both return 422.
- Locales such as `pt` and `de` must be created with `createLanguage` before they can be written.
