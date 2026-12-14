---
source: src/modules/notes/tests/integration/service.test.ts
source_sha256: 99e025fdc250bc8a82c4472710fbfaa62fd6c384afb95843b056a0a8c03a7ab6
context_sha256: 753714977da7e84ab3bd45318d23bdc7a5894aee7d93221371ff6ca1fd5a59cb
generated_at: 2026-12-14T08:18:32.467046+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/integration/service.test.ts

## Purpose
Integration tests for `noteService` running against a real test database. They cover ownership-scoped reads and searches (own, any, or nothing), the status lifecycle on write, one-time `publishedAt` stamping, exactly-once publish announcements, and an environment-configured body-length ceiling.

## Key elements
- **Module mocks**
  - The audit port (`auditPortMock()` from `@tests/ports`) is replaced rather than spied on. The file's comment explains that `jest.spyOn` can't redefine the non-configurable getter a CommonJS namespace import exposes.
  - `imageStore` stubs only `remove`, leaving the rest of the module real, and is exposed so cases can assert on removals.
  - `emitAnalyticsEvent` is a `jest.fn()`.
- **`setupTestDb()`** provides the database. An `afterEach` calls `resetDomainEvents()`, `registerTranslationPort(undefined)` and `jest.clearAllMocks()`.
- **Helpers**
  - `aPerson()` returns an object with only an `id`.
  - `aCustomer()` returns `{ user, context }` with an `editor` caller context.
  - `anAdmin()` returns the same shape with an `admin` context, which holds every `notes.*` key.
- **`describe('create')`**
  - A trimmed draft is written, owned by the caller, with no `publishedAt`.
  - A caller with no identity gets 401 and nothing is written.
  - A body over `NODE_NOTE_BODY_MAX_LENGTH` gets 422 and nothing is written. A body exactly at the limit is accepted (tested with `withEnvironmentOverrides`).
  - The creation is audited with `NOTE_CREATED` against the new id.
- **`describe('who may read what')`**
  - An owner reads their own note.
  - Another user's note gives `null`, not a refusal.
  - A caller with `display:Note` (admin) can read anyone's note.
  - A missing id gives `null`.
- **`describe('getById on a published note')`**
  - Published notes are readable by anyone, including strangers and anonymous callers.
  - Draft and archived notes give `null` to a stranger, the same as a missing id.
- **`describe('search')`**
  - Results are scoped to the caller's own notes, or to everyone's for an admin.
  - Filters: status, and text across title and body.
  - A caller with no notes key gets an empty list.
  - A translation-port match can't expose a note the caller may not read (a stubbed `TranslationPort` returns ids).
- **`describe('updateById')`**
  - The audit records changed field names only (`changedFields: ['title']`), not values.
  - An owner's edit trims the written text.
  - A start of a case for someone else's note, which expects 404 and no change. The visible content ends mid-case.

## Relationships
- Exercises `noteService` (`../../services`) and uses `noteRepository` (`../../repository`) for direct `count()` checks.
- Builds fixtures with `createNote` from `../factories`, and uses `fieldOf` from the same file.
- Asserts audit behaviour via `notesAuditActions` (`../../audit`) and the replaced `@infrastructure/observability/audit` port. It imports `NOTE_PUBLISHED` from `../../events`.
- Imports `markDomainEventsWired`, `onDomainEvent` and `resetDomainEvents` from `@kernel/events`, `outboxEventModel` and `settleOutboxNudges` from `@kernel/outbox`, and `registerTranslationPort` and `TranslationPort` from `@kernel/translation`. The visible portion uses only `resetDomainEvents` and `registerTranslationPort`.
- Replaces `@infrastructure/observability/analytics` with a mock `emitAnalyticsEvent`.
- Uses shared test support from `@tests/*`: `setup-test-db`, `environment`, `ports`, `response`, `callers`, `ids` and `stub`.
- Uses `NoteStatus` from `@types`.

## Notes
- `getById` returns `null` rather than a 403 or 404-style refusal for unreadable notes. Hidden drafts and archived notes are indistinguishable from missing ids. By contrast, `updateById` on someone else's note answers 404.
- Caller contexts are built with `callerContextAs(role, userId)`. `testCallerContext` represents an anonymous caller.
- Several imports (`NOTE_PUBLISHED`, `onDomainEvent`, `outboxEventModel`, `settleOutboxNudges`, `fieldOf`) are not used in the visible portion. They are presumably for later cases on publish events and the outbox.
