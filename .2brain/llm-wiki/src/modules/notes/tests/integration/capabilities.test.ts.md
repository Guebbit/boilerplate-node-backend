---
source: src/modules/notes/tests/integration/capabilities.test.ts
source_sha256: c6549bb40ee4567e895321d436b06f4ad13c475d43a3542a23235605089ca132
context_sha256: e25e787df519d43e9a37b70879cbb2139580264198efa69903b4f34054d20510
generated_at: 2026-12-25T00:25:14.390872+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/integration/capabilities.test.ts

## Purpose
Integration tests for the notes module's optional capabilities, each proved on its own: the cover image (`setCover`), personal-data export and erasure, and the two writes the `locales` port makes on the notes collection. It runs against a real test database via `setupTestDb()`. The image store and the audit port are mocked.

## Key elements
- **Module mocks**
  - `@infrastructure/adapters/image-store` is replaced so only `remove` is stubbed (it resolves `true`). The rest of the real module is kept, because `applyImageWriteback` is a pure mutation.
  - `@infrastructure/observability/audit` is replaced with `auditPortMock()` from `@tests/ports`.
- **`afterEach`**: unregisters the translation port, resets served languages, then calls `jest.restoreAllMocks()` and `jest.clearAllMocks()`. A failing assertion therefore can't leak a spy into the next case.
- **`someone()`**: builds an owner with a fresh ObjectId hex string as `id`, plus an email.
- **`image(name)`**: builds the three upload fields (`imageUrl`, `thumbnailUrl`, `pendingImageKey`) for a cover called `name`.
- **`describe('setCover')`**
  - Stores the URL and thumbnail, and emits an audit event with `notesAuditActions.NOTE_COVER_CHANGED`.
  - Removes the replaced cover from the image store, but not the new one.
  - If the image hand-off fails after the commit (a pending key with nothing quarantined under it), the cover is still saved. The logger's `error` method is called with `Post-commit step failed: image enqueue.`
  - Returns 404 for someone else's note and leaves `imageUrl` unset.
- **`describe('personal data')`** covers `collectPersonalData` and `eraseForUser`:
  - Exports all of the subject's notes, drafts included, and none of anyone else's.
  - Adds `translations` for the other served languages. Each read resolves one language, so each `resolve` call gets a one-element chain. Only notes that have a stored translation get the key. The fallback locale is not asked for.
  - Omits the `translations` key when no translation port is registered.
  - Reads translations page by page. With 101 notes, the `it` language is resolved in two reads, one of 100 and one of 1.
  - Returns `[]` for a subject with no notes.
  - Erasure inside `withTransaction` removes only the subject's rows. It calls the translation port's `removeAll('note', ids, session)` once, with only the subject's note ids. Cover-file deletion is deferred: `imageStore.remove` is not called until the function returned by `eraseForUser` is run (`afterErase()`).

## Relationships
- Calls `noteService` (from `src/modules/notes/services/index.ts`) for `setCover`.
- Calls `collectPersonalData` and `eraseForUser` from `src/modules/notes/services/personal-data.ts`.
- Uses `noteRepository` (`src/modules/notes/repository.ts`) to save notes and to count and find them after erasure.
- Reads `notesAuditActions` from `src/modules/notes/audit.ts`.
- Spies on `emitAuditEvent` from `src/infrastructure/observability/audit.ts` through `observePort`.
- Spies on the `logger` from `src/infrastructure/adapters/logger.ts`.
- Wraps erasure in `withTransaction` from `src/infrastructure/runtime/database.ts`.
- Registers stub ports with `registerTranslationPort` and the `TranslationPort` type from `src/kernel/translation.ts`.
- Uses `setServedLanguages`, `resetServedLanguages` and `getFallbackLocale` from `src/infrastructure/i18n/index.ts`.
- Uses `createNote` and `fieldOf` from `src/modules/notes/tests/factories.ts`.
- Uses `NoteStatus` from `src/types/index.ts`.
- Uses the test helper `callerContextAs` from `tests/support/callers.ts`. It also imports `MISSING_ID` from `tests/support/ids.ts` and other `@tests/*` utilities (`setup-test-db`, `ports`, `response`, `stub`).

## Notes
- The excerpt imports `MISSING_ID`, but doesn't use it in the visible part of the file. The i18n `catalog.ts` and `served.ts` neighbours are not imported directly here.
- Translation ports are always stubbed with `asStub<TranslationPort>({...})`, which supplies only the methods under test (`resolve` or `removeAll`).
