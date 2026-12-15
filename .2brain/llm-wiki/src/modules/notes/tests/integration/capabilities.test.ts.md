---
source: src/modules/notes/tests/integration/capabilities.test.ts
source_sha256: b6d12bbfe98935fb6eb204e0bbdc1b69b3d9fcb8768a19e585d8a7c0eeccaed7
context_sha256: e25e787df519d43e9a37b70879cbb2139580264198efa69903b4f34054d20510
generated_at: 2026-12-14T12:05:21.189836+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/integration/capabilities.test.ts

## Purpose
Integration tests that prove the notes module's optional capabilities one at a time: the cover image (`setCover`), personal-data export and erasure, and the writes the `locales` (translation) port makes on the notes collection. It runs against a real test database (`setupTestDb`). The image store and the audit port are mocked.

## Key elements
- **Mocks**
  - `@infrastructure/adapters/image-store` is mocked so that only `imageStore.remove` is stubbed (resolving `true`). Other exports, such as `applyImageWriteback`, stay real. The test pulls the mock back out with `jest.requireMock` to assert on removals.
  - `@infrastructure/observability/audit` is replaced by `auditPortMock()` from `@tests/ports`.
- **`afterEach`** unregisters the translation port, calls `resetServedLanguages()`, then runs `jest.restoreAllMocks()` and `jest.clearAllMocks()`. A failing assertion therefore can't leak spies into the next case.
- **Helpers**
  - `someone()` returns a random owner `{ id, email }`.
  - `image(name)` builds the three upload fields: `imageUrl`, `thumbnailUrl` and `pendingImageKey`.
- **`describe('setCover')`**
  - Stores the URL and thumbnail, and emits a `NOTE_COVER_CHANGED` audit event.
  - Deletes the replaced cover through `imageStore.remove`, and never the new one.
  - If the image hand-off fails after the commit (a `pendingImageKey` with nothing quarantined under it), the cover is still saved. The logger's `error` method is called with `'Post-commit step failed: image enqueue.'`.
  - Returns 404 for another user's note and leaves `imageUrl` unchanged.
- **`describe('personal data')`**
  - `collectPersonalData` exports all of the subject's notes, drafts included, and none of anyone else's. It returns `[]` when the subject has no notes.
  - Translated titles appear under `translations`, one language per `resolve` call, and only for the served languages. The fallback locale is not requested. Notes with no stored translation get no `translations` key.
  - With no translation port registered, no `translations` key is added.
  - A list of 101 notes is read in pages of 100 and then 1, so each language costs two `resolve` calls.
  - `eraseForUser(subject.id, session)` runs inside `withTransaction`. It deletes only the subject's rows and calls the port's `removeAll('note', ids, session)` once, with exactly the subject's two note ids. It returns a deferred step. The cover files are removed only when that step is awaited.
- **`describe('the writes `locales` makes on this …')`**: the last block, whose content is cut off in the source I was given. It is not described here.

## Relationships
- `noteService` (`src/modules/notes/services/index.ts`) provides `setCover`. `collectPersonalData` and `eraseForUser` come from `src/modules/notes/services/personal-data.ts`.
- `noteRepository` (`src/modules/notes/repository.ts`) is used to save a note with a cover and to `count` and `findById` after erasure.
- `notesAuditActions` (`src/modules/notes/audit.ts`) supplies `NOTE_COVER_CHANGED`. The spy is placed with `observePort` on the mocked `emitAuditEvent` from `src/infrastructure/observability/audit.ts`.
- `src/kernel/translation.ts` provides `registerTranslationPort` and the `TranslationPort` type. The tests register stubs built with `asStub`.
- `src/infrastructure/i18n/index.ts` provides `setServedLanguages`, `resetServedLanguages` and `getFallbackLocale`. `src/infrastructure/i18n/catalog.ts` and `src/infrastructure/i18n/served.ts` are among its neighbors, but this file doesn't import them directly.
- `src/infrastructure/runtime/database.ts` provides `withTransaction`.
- `src/infrastructure/adapters/logger.ts` supplies the `logger` whose `error` method is spied on.
- `src/modules/notes/tests/factories.ts` provides `createNote` and `fieldOf`. `src/types/index.ts` provides `NoteStatus`.
- `tests/support/callers.ts` (`callerContextAs`) and `tests/support/ids.ts` (`MISSING_ID`) supply the caller context and a missing-id constant. `MISSING_ID` is imported, but no use of it appears in the visible portion.
- The test helpers `setupTestDb`, `observePort`, `asSuccess`, `asReject` and `asStub` come from `@tests/*`.

## Notes
- The mock for `imageStore` replaces only `remove`, so tests that need file removal checked must assert on `imageStore.remove`. Nothing touches the filesystem.
- Erasure is two-phase by design. Database rows go with the transaction, and file deletion waits for the returned post-commit function.
- Translation resolution is asserted to be one language per call and one page of ids per call. Tests check call arguments directly (`resolve.mock.calls`).
