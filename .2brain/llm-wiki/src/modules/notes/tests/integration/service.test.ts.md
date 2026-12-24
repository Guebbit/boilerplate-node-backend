---
source: src/modules/notes/tests/integration/service.test.ts
source_sha256: f903954d9b7f9dbbdb7a0c61d0b15a3bd7437ef7830a13f2b8e746161be610a3
context_sha256: 753714977da7e84ab3bd45318d23bdc7a5894aee7d93221371ff6ca1fd5a59cb
generated_at: 2026-12-24T04:29:03.752337+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/integration/service.test.ts

## Purpose
Integration tests for `noteService` running against a real test database. They cover the behaviours named in the module doc: ownership enforced in the query (own, any, or nothing), the status lifecycle enforced on write, `publishedAt` stamped once, a publish announced exactly once, and the body-length ceiling read from the environment.

## Key elements
- **Module mocks**
  - The audit port is replaced with `auditPortMock()` from `@tests/ports`. `jest.spyOn` can't redefine a CommonJS namespace getter.
  - `emitAnalyticsEvent` is a `jest.fn()`; the rest of the analytics module stays real.
  - `imageStore.remove` is stubbed to resolve `true`. The rest of the image-store module, including the pure `applyImageWriteback`, stays real.
- **Setup**
  - `setupTestDb()` provides the database.
  - `afterEach` calls `resetDomainEvents()`, calls `registerTranslationPort(undefined)` and runs `jest.clearAllMocks()`.
- **Helpers**
  - `aPerson`, `aCustomer` and `anAdmin` build users and caller contexts. A customer has the `editor` role and an admin has the `admin` role, which holds every `notes.*` key.
- **Describe blocks visible in the excerpt**
  - `create`:
    - Writes a trimmed draft owned by the caller, with `publishedAt` undefined.
    - Answers 401 for an anonymous caller.
    - Answers 422 for a body over `NODE_NOTE_BODY_MAX_LENGTH`, and writes nothing. A body exactly at the ceiling is accepted.
    - Emits a `NOTE_CREATED` audit event targeting the new note's id.
  - `who may read what`:
    - Owners read their own notes.
    - Someone else's note and a missing id both give `null`, not a refusal.
    - A caller with `readAll:Note` reads anyone's.
  - `getById on a published note`:
    - Published notes are readable by strangers and anonymous callers.
    - Draft and archived notes give `null` to strangers, identical to a missing id.
  - `search`:
    - Results are scoped to the caller's own notes, or to everyone's with `readAll:Note`.
    - Supports a status filter and text matching on title or body.
    - Ids matched through a translation port can't expose notes the caller may not read.
    - A caller with no notes key gets an empty list.
  - `updateById`:
    - The audit metadata lists only the names of the changed text fields (`changedFields`).
    - Edits to a caller's own note are trimmed.
    - Someone else's note answers 404 and stays untouched.
    - Further cases follow beyond what the excerpt shows.

## Relationships
- Exercises `noteService` and reads state through `noteRepository` (`repository.ts`), for example `count()`.
- Uses `notesAuditActions` (`audit.ts`) and `NOTE_PUBLISHED` (`events.ts`). `NOTE_PUBLISHED` is imported, but its use is beyond the excerpt.
- Uses `@kernel/events` (`markDomainEventsWired`, `onDomainEvent`, `resetDomainEvents`) for event assertions and cleanup.
- Uses `@kernel/outbox` (`outboxEventModel`, `settleOutboxNudges`), which relates to the outbox integration tests in `tests/integration/kernel/outbox.test.ts`.
- Uses `@kernel/translation` (`registerTranslationPort`, `TranslationPort`) to inject a stand-in translation search port.
- Mocks `infrastructure/observability/audit` and `analytics`.
- Uses `createNote` and `fieldOf` from `../factories`, `NoteStatus` from `src/types/index.ts`, and the support helpers in `tests/support` (`callers`, `environment`, `ids`, plus the `@tests` aliases for ports, response, stub and setup-test-db).

## Notes
- Another user's note gives `null` on read and 404 on update. It never gives a "forbidden" answer.
- Environment overrides such as the body ceiling are scoped with `withEnvironmentOverrides`, not set globally.
- `observePort(...)` wraps a mocked port so a test can inspect the calls made to it.
