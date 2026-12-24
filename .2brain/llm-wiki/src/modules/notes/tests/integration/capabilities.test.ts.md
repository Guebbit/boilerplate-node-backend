---
source: src/modules/notes/tests/integration/capabilities.test.ts
source_sha256: c6549bb40ee4567e895321d436b06f4ad13c475d43a3542a23235605089ca132
context_sha256: e25e787df519d43e9a37b70879cbb2139580264198efa69903b4f34054d20510
generated_at: 2026-12-24T04:28:32.101821+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/integration/capabilities.test.ts

## Purpose
Integration tests for the notes module's optional capabilities, each proved on its own: the cover image (`setCover`), personal-data export and erasure, and the two writes the `locales` (translation) port makes on the notes collection. It runs against a real test database, with only the image store's `remove` and the audit port mocked.

## Key elements
- **Module mocks**
  - `@infrastructure/adapters/image-store` keeps the real module but replaces `imageStore` with `{ remove: jest.fn() }`. The test file reads it back through `jest.requireMock` as `imageStore`.
  - `@infrastructure/observability/audit` is replaced with `auditPortMock()` from `@tests/ports`.
- **`setupTestDb()`**: sets up the database for the suite.
- **`afterEach`**: calls `registerTranslationPort(undefined)` and `resetServedLanguages()`, then `jest.restoreAllMocks()` and `jest.clearAllMocks()`. A failing assertion therefore can't leak a spy into the next case.
- **Helpers**
  - `someone()` builds an owner with a new id and an email.
  - `image(name)` builds the three upload fields: `imageUrl`, `thumbnailUrl` and `pendingImageKey`.
- **`describe('setCover')`**
  - It stores the URL and thumbnail, and emits an audit event with `notesAuditActions.NOTE_COVER_CHANGED`.
  - It removes the replaced cover from the image store, and not the new one.
  - If the image hand-off fails after the commit (a pending key with nothing quarantined), the cover is still saved. The failure is logged as `Post-commit step failed: image enqueue.`.
  - It returns 404 for another user's note and leaves `imageUrl` unchanged.
- **`describe('personal data')`**, which tests `collectPersonalData` and `eraseForUser`:
  - Export returns all of the subject's notes, drafts included, and none of anyone else's.
  - Export adds a `translations` map with titles from the other served languages. It makes one translation `resolve` call per language, with a single-locale chain and `'note'` as the type. It sends the ids of all the subject's notes in each call, never the fallback locale, and attaches translations only to notes that have one stored.
  - Export has no `translations` key when no translation port is registered.
  - Export reads every page of a long list. With 101 notes it makes two `resolve` reads for one language: one page of 100, then one page of 1.
  - Export returns `[]`, not nothing, for a subject with no notes.
  - Erasure runs inside `withTransaction`. It deletes only the subject's rows and calls the translation port's `removeAll('note', ids, session)` once with exactly the subject's note ids. It does not touch the cover files until the returned after-commit step is run, and then it calls `imageStore.remove` once.

## Relationships
- **Code under test**: `noteService` (`src/modules/notes/services/index.ts`), `collectPersonalData` and `eraseForUser` (`src/modules/notes/services/personal-data.ts`), and `noteRepository` (`src/modules/notes/repository.ts`) for saving, counting and finding rows.
- **`src/modules/notes/audit.ts`**: supplies `notesAuditActions`. Assertions on the audit event use `observePort` on `emitAuditEvent` from `src/infrastructure/observability/audit.ts`, which is mocked.
- **`src/kernel/translation.ts`**: `registerTranslationPort` and the `TranslationPort` type. Tests register stubs built with `asStub`.
- **`src/infrastructure/i18n/index.ts`** (the catalog and served modules are in the same area): `setServedLanguages`, `resetServedLanguages` and `getFallbackLocale` control which languages the export reads.
- **`src/infrastructure/runtime/database.ts`**: `withTransaction` wraps the erasure.
- **`src/infrastructure/adapters/logger.ts`**: the `logger` is spied on for the post-commit failure case.
- **`src/modules/notes/tests/factories.ts`**: `createNote` and `fieldOf` create notes and read a single stored field.
- **`src/types/index.ts`**: `NoteStatus`.
- **`tests/support`**: `callerContextAs` (from `callers.ts`) builds editor caller contexts, and `MISSING_ID` (from `ids.ts`) is imported. The `@tests/*` helpers `setupTestDb`, `observePort`, `asReject`, `asSuccess` and `asStub` are also used.

## Notes
- `applyImageWriteback` is a pure mutation and is deliberately left unmocked. Only the filesystem-touching `remove` is stubbed.
- Spies and mocks are restored in `afterEach`, not inline in the cases.
- The visible portion of the file ends partway through the erasure tests, so any later cases aren't described here.
