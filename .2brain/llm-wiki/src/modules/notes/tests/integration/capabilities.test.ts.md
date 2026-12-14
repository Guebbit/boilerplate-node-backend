---
source: src/modules/notes/tests/integration/capabilities.test.ts
source_sha256: b6d12bbfe98935fb6eb204e0bbdc1b69b3d9fcb8768a19e585d8a7c0eeccaed7
context_sha256: e25e787df519d43e9a37b70879cbb2139580264198efa69903b4f34054d20510
generated_at: 2026-12-14T08:18:21.416404+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/integration/capabilities.test.ts

## Purpose
Integration tests that prove the notes module's optional capabilities one by one against a real test database: setting a cover image, exporting and erasing personal data, and the two writes the `locales` (translation) port makes on the notes collection. The last describe block is cut off in the visible content, so its cases are not documented here.

## Key elements
- **Mocks**
  - `@infrastructure/adapters/image-store` is mocked so only `imageStore.remove` is stubbed. The rest of the module is real, including the pure `applyImageWriteback`. The test re-imports the mock as `imageStore` to assert on removals.
  - `@infrastructure/observability/audit` is replaced by `auditPortMock()` from `@tests/ports`.
- **`setupTestDb()`**: sets up the database for the suite.
- **`afterEach`**: clears the translation port with `registerTranslationPort(undefined)`, calls `resetServedLanguages()`, then `jest.restoreAllMocks()` and `jest.clearAllMocks()`. Spies are restored here so a failing assertion cannot leak one into the next case.
- **`someone()`**: returns a fresh owner `{ id, email }` with a new ObjectId hex id.
- **`image(name)`**: returns the three upload fields (`imageUrl`, `thumbnailUrl`, `pendingImageKey: undefined`).
- **`describe('setCover')`**
  - Stores the url and thumbnail, and emits an audit event with `notesAuditActions.NOTE_COVER_CHANGED`.
  - Deletes the replaced cover via `imageStore.remove` once the new one is saved, and never the new one.
  - When the post-commit image hand-off fails (a `pendingImageKey` with nothing quarantined under it), the cover is still saved. The failure is logged through the `logger` as `Post-commit step failed: image enqueue.`.
  - Returns 404 for another user's note and leaves `imageUrl` unchanged.
- **`describe('personal data')`**
  - `collectPersonalData` exports all of the subject's notes, drafts included, and none of anyone else's.
  - It adds a `translations` map per note from the registered `TranslationPort.resolve`:
    - one language per read, with a single-entry chain;
    - only the served languages (the fallback locale is not asked for);
    - only for notes where a translation is stored.
  - Without a registered port, there is no `translations` key.
  - A list of 101 notes is read in pages (100, then 1), so `resolve` is called twice per language.
  - A subject with no notes gets `[]`.
  - `eraseForUser(userId, session)`, run inside `withTransaction`:
    - deletes only the subject's rows;
    - calls `TranslationPort.removeAll('note', ids, session)` once, with only the subject's note ids;
    - returns an after-commit step, and cover files are removed only when that step runs.

## Relationships
- Exercises `noteService` (`src/modules/notes/services/index.ts`) for `setCover`, plus `collectPersonalData` and `eraseForUser` from `src/modules/notes/services/personal-data.ts`.
- Uses `noteRepository` (`src/modules/notes/repository.ts`) to save notes and to check counts and survivors after erasure.
- Uses `notesAuditActions` (`src/modules/notes/audit.ts`) together with the mocked `src/infrastructure/observability/audit.ts` port, observed with `observePort`.
- Registers and clears a `TranslationPort` through `src/kernel/translation.ts`, and sets or resets served languages and reads the fallback locale through `src/infrastructure/i18n/index.ts`.
- Wraps erasure in `withTransaction` from `src/infrastructure/runtime/database.ts`.
- Spies on the `logger` from `src/infrastructure/adapters/logger.ts`.
- Uses `createNote` and `fieldOf` from `src/modules/notes/tests/factories.ts`, `callerContextAs` from `tests/support/callers.ts`, `MISSING_ID` from `tests/support/ids.ts`, and `NoteStatus` from `src/types/index.ts`.
- `@tests/*` helpers (`setup-test-db`, `ports`, `response`, `stub`) provide DB setup, port observation, response unwrapping (`asSuccess`/`asReject`) and typed stubs.

## Notes
- Translation tests stub the port with `asStub<TranslationPort>({ resolve })` or `{ removeAll }`, so only the method under test exists.
- Image-store deletion is deliberately deferred until after commit, and the tests assert that it has not run before the returned step is called.
