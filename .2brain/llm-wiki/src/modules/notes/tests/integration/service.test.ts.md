---
source: src/modules/notes/tests/integration/service.test.ts
source_sha256: f903954d9b7f9dbbdb7a0c61d0b15a3bd7437ef7830a13f2b8e746161be610a3
context_sha256: 753714977da7e84ab3bd45318d23bdc7a5894aee7d93221371ff6ca1fd5a59cb
generated_at: 2026-12-25T00:25:37.593373+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/integration/service.test.ts

## Purpose
Integration tests for `noteService` running against a real test database. They cover ownership-scoped reads and searches, the status lifecycle on write, one-time `publishedAt` stamping, publish announcements, and the environment-configured body-length ceiling.

## Key elements
- **Module mocks**
  - The audit and analytics ports are replaced, because `jest.spyOn` can't redefine a CommonJS namespace getter. Audit uses `auditPortMock()` from `@tests/ports`. Analytics keeps the real module but swaps in a `jest.fn()` for `emitAnalyticsEvent`.
  - `imageStore` is stubbed so only `remove` is mocked. The rest of the module, including the pure `applyImageWriteback`, stays real.
- **Setup**
  - `setupTestDb()` provides the database.
  - An `afterEach` hook calls `resetDomainEvents()`, clears the translation port with `registerTranslationPort(undefined)`, and runs `jest.clearAllMocks()`.
- **Local helpers**
  - `aPerson()` builds an owner from a fresh ObjectId.
  - `aCustomer()` returns a user plus an `editor` caller context.
  - `anAdmin()` returns a user plus an `admin` caller context. Admins hold every `notes.*` key.
- **Test groups** (the file continues past the part shown here)
  - `create`
    - Trims input and creates a draft owned by the caller, with no `publishedAt`.
    - Returns 401 for a caller with no identity.
    - Returns 422 for a body over `NODE_NOTE_BODY_MAX_LENGTH` and writes nothing. A body exactly at the limit is accepted.
    - Emits an audit event for `NOTE_CREATED`.
  - `who may read what`
    - Owners can read their own notes.
    - Another user's note returns `null`, not a refusal.
    - A caller with `readAll:Note` can read anyone's.
    - A missing id returns `null`.
  - `getById on a published note`
    - Anyone can read a published note, including an anonymous caller.
    - Draft and archived notes return `null` for strangers, the same as a missing id.
  - `search`
    - Results are scoped to the caller's own notes, or to everyone's with `readAll:Note`.
    - Supports status filtering and text search over title and body.
    - Matches returned by a translation port never expose notes the caller can't read.
    - A caller with no notes key gets an empty list.
  - `updateById`
    - Audits `NOTE_UPDATED` with `changedFields` listing names only.
    - The owner's edit is trimmed.
    - Someone else's note returns 404 and is left untouched.

## Relationships
- Exercises `noteService` from `src/modules/notes/services/index.ts`. It reads and counts through `noteRepository` and builds fixtures with `createNote`/`fieldOf` from `../factories`.
- Asserts audit actions from `src/modules/notes/audit.ts` (`notesAuditActions`) through the mocked `src/infrastructure/observability/audit` port. It also mocks the `src/infrastructure/observability/analytics` port.
- Imports `NOTE_PUBLISHED` from `src/modules/notes/events.ts`. It uses the kernel event helpers (`onDomainEvent`, `markDomainEventsWired`, `resetDomainEvents`) from `src/kernel/events.ts` to check publish announcements.
- Uses `src/kernel/outbox.ts` (`outboxEventModel`, `settleOutboxNudges`) and `registerTranslationPort`/`TranslationPort` from `src/kernel/translation.ts`.
- Takes `NoteStatus` from `src/types/index.ts`.
- Uses test support from `tests/support`: `callers.ts`, `environment.ts`, and `ids.ts`. It also uses the `@tests` aliases for ports, response, stub, and setup-test-db.
- `tests/integration/kernel/outbox.test.ts` is a related neighbor in the graph. Nothing in the shown portion of this file interacts with it directly.

## Notes
- Unreadable notes return `null` or 404 rather than 403, so the existence of other users' notes isn't revealed.
- `NODE_NOTE_BODY_MAX_LENGTH` is overridden per test with `withEnvironmentOverrides`.
