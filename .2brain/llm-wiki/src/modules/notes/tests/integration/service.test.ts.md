---
source: src/modules/notes/tests/integration/service.test.ts
source_sha256: 99e025fdc250bc8a82c4472710fbfaa62fd6c384afb95843b056a0a8c03a7ab6
context_sha256: 753714977da7e84ab3bd45318d23bdc7a5894aee7d93221371ff6ca1fd5a59cb
generated_at: 2026-12-14T12:05:46.921839+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/integration/service.test.ts

## Purpose
Integration tests for `noteService` running against a real test database. They cover ownership-scoped queries (own, any, or nothing), the status lifecycle enforced on write, one-time stamping of `publishedAt`, exactly-once announcement of a publish, and a body-length ceiling read from the environment.

## Key elements
- **Mocks (module level)**
  - `@infrastructure/observability/audit` is replaced with `auditPortMock()` from `@tests/ports`, because `jest.spyOn` can't redefine a CommonJS namespace getter.
  - `@infrastructure/observability/analytics` keeps its real exports, but `emitAnalyticsEvent` is a `jest.fn()`.
  - `@infrastructure/adapters/image-store` keeps its real exports, but `imageStore.remove` is stubbed. `applyImageWriteback` stays real.
- **`setupTestDb()`** provides the database for the file.
- **`afterEach`** calls `resetDomainEvents()`, calls `registerTranslationPort(undefined)` and clears all mocks.
- **Helpers**
  - `aPerson()` returns a random id.
  - `aCustomer()` returns a user and an `editor` caller context.
  - `anAdmin()` returns a user and an `admin` context, which holds every `notes.*` key.
- **`describe('create')`**
  - Writes a trimmed draft owned by the caller, with status 201 and no `publishedAt`.
  - Returns 401 for an anonymous caller.
  - Returns 422 for a body over `NODE_NOTE_BODY_MAX_LENGTH`, and writes nothing. A body exactly at the limit is accepted.
  - Emits an audit event with `NOTE_CREATED` and the new note's `targetId`.
- **`describe('who may read what')`**
  - An owner can read their own note.
  - Another user's note, and an unknown id, return `null` rather than a refusal.
  - A caller with `display:Note` (admin) can read anyone's note.
- **`describe('getById on a published note')`**
  - Anyone can read a published note, including strangers and anonymous callers.
  - Draft and archived notes return `null` to strangers, the same as a missing id.
- **`describe('search')`**
  - Results are limited to the caller's own notes. A caller with `display:Note` sees everyone's.
  - Supports a status filter and text search over title and body.
  - A translation-port match can't expose notes the caller may not read.
  - A caller with no notes key gets an empty list.
- **`describe('updateById')`** (visible part)
  - Emits an audit event with `NOTE_UPDATED` and metadata `{ changedFields: [...] }`. Only field names are recorded, and only fields that changed.
  - Updates the caller's own note and trims the text.
  - Returns 404 for someone else's note (the test is cut off before its assertions are visible).

## Relationships
- Exercises `noteService` (imported from `../../services`, resolving to the notes module's services index) and uses `noteRepository` (`src/modules/notes/repository.ts`) for count assertions.
- Uses `createNote` and `fieldOf` from `../factories` (`src/modules/notes/tests/factories.ts`) to seed notes.
- Asserts on `notesAuditActions` (`src/modules/notes/audit.ts`) and imports `NOTE_PUBLISHED` (`src/modules/notes/events.ts`). Only the import is visible in the shown portion.
- Replaces the audit port (`src/infrastructure/observability/audit.ts`) and the analytics port (`src/infrastructure/observability/analytics/index.ts`) with mocks.
- Uses the kernel modules:
  - `src/kernel/events.ts`: `markDomainEventsWired`, `onDomainEvent` and `resetDomainEvents`.
  - `src/kernel/translation.ts`: `registerTranslationPort` and the `TranslationPort` type.
  - `src/kernel/outbox.ts`: `outboxEventModel` and `settleOutboxNudges`.
- Takes `NoteStatus` from `@types` (`src/types/index.ts`).
- Uses the shared test support:
  - `callerContextAs` and `testCallerContext` from `@tests/callers` (`tests/support/callers.ts`).
  - `withEnvironmentOverrides` from `@tests/environment` (`tests/support/environment.ts`).
  - `MISSING_ID` from `@tests/ids` (`tests/support/ids.ts`).
  - `observePort` and `auditPortMock` from `@tests/ports`.
  - `asSuccess` and `asReject` from `@tests/response`.
  - `asStub` from `@tests/stub`.
  - `setupTestDb` from `@tests/setup-test-db`.
- `tests/integration/kernel/outbox.test.ts` is a neighbor in the graph. No direct interaction is visible in the shown portion.

## Notes
- A caller with no identity (`testCallerContext`) is treated differently by operation:
  - `create` returns 401.
  - `search` returns an empty list.
  - `getById` returns `null`, except for published notes.
- Unreadable notes return `null` on read and 404 on update. The tests deliberately make "forbidden" indistinguishable from "missing".
- The body ceiling is overridden per test through `withEnvironmentOverrides` rather than by changing config globally.
- Several imports (`markDomainEventsWired`, `onDomainEvent`, `outboxEventModel`, `settleOutboxNudges`, `NOTE_PUBLISHED`, `fieldOf`, `imageStore`) are not used in the visible portion. They presumably serve the publish-announcement and image tests later in the file.
