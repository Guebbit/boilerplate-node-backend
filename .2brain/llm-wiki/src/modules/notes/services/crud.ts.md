---
source: src/modules/notes/services/crud.ts
source_sha256: 0b8248713fe7adc3f900f06ce80a7c50cec314ef3a8d3415074aac0fffac9773
context_sha256: 6d745b92c4f54a36e4b2dc381784459a7ec57217af69482eb580e7efaffbf573
generated_at: 2026-12-14T12:03:15.047665+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/crud.ts

## Purpose
The notes module's service layer for create, read, search, update and delete. It applies domain rules, talks to the repository, and records audit entries and metrics. It also compiles the caller's access keys into query filters, so a row the caller may not touch is simply "not found". Status changes are not handled here; they go through `./transition.ts`.

## Key elements
- `create(payload, context)`: Creates a draft owned by the caller.
  - Returns 401 for an anonymous caller (null id) and 422 if the body exceeds the configured limit.
  - Trims title and body, and sets the status to `initialNoteStatus`.
  - Increments `noteCreatedTotal`, records a `NOTE_CREATED` audit entry, and returns 201.
- `getById(id, context)`: Returns one note or `null`.
  - It first looks for a row within the caller's `read` scope.
  - If none is found, it falls back to `publishedById`, which returns a note only if it is published.
  - The result is run through `applyTranslations` for the request's language.
- `search(filters, context)`: Paginated search over the notes the caller may read.
  - `page` and `pageSize` may arrive as strings.
  - `status` is applied as a scope rather than as a search field.
  - If `text` is given, it also matches notes whose translated title matches, using `searchTranslatedEntityIds` over the locale candidates and the draft-preview tag.
  - Rows are presented with `presentNoteRow` and `actionsForRows`, then translated.
- `updateById(id, changes, context)`: Shared by PUT and PATCH.
  - Returns 422 for an over-long body.
  - Loads the note within the `update` scope and returns 404 if it is not found.
  - Otherwise delegates to `applyUpdate`.
- `applyUpdate` (internal): Trims and assigns `title` and `body`, saves, and records a `NOTE_UPDATED` audit entry. The audit metadata comes from `auditChanges` and lists the changed fields by name only.
- `removeById(id, context)`: Loads the note within the `delete` scope, returns 404 if it is not found, and otherwise calls `deleteLoaded`.
- `deleteLoaded` (internal): Inside `withTransaction`, deletes the note and its translations. After the commit it removes the cover image via `imageStore.remove`, then records a `NOTE_DELETED` audit entry and returns 200.
- `scopeOf` and `bodyTooLong` (internal): `scopeOf` compiles the access filter for an action. `bodyTooLong` checks the body against `notesConfig().NODE_NOTE_BODY_MAX_LENGTH` and returns a 422 reject if it is too long.

## Relationships
- **Access**: `@kernel/access/query` (`accessibleFilterFor`) supplies the per-action scope. `withScope` and `toObjectId` from `create-repository` combine filters and convert ids.
- **Persistence**: `noteRepository` (`../repository`) does the reads and writes. `search.ts` provides `toSearchPattern` and `PaginatedMeta`. `versioning.ts` provides `rearmPrecondition`. `runtime/database` provides `withTransaction`.
- **Translation and i18n**: `@kernel/translation` provides `applyTranslations`, `removeTranslations`, `searchTranslatedEntityIds` and `previewDraftTag`. `@infrastructure/i18n` provides `t`, `getCurrentLocale` and `localeCandidatesFor`.
- **Responses**: `http/response` provides `generateSuccess` and `generateReject`.
- **Observability**: `observability/audit` (`recordAudit`), `observability/audit-changes` (`auditChanges`), and `../audit` (`notesAuditActions`). `../metrics` provides `noteCreatedTotal`.
- **Images**: `adapters/image-store` removes the cover image on delete.
- **Module-local helpers**: `../config` provides the body-length limit. `../domain`, `../presenter`, `./present` and `./actions` provide domain rules and shaping of results.

## Notes
- A draft that is not the caller's gets the same answer as a missing id, because the status is part of the query for the published fallback.
- The translated-title `$or` in `search` sits beside the scope and not inside it, so a translated match never exposes a row the scope hides.
- `deleteLoaded` calls `rearmPrecondition()` inside the transaction. This makes a driver retry compare the caller's `If-Match` again, so a retry cannot delete unchecked.
- The note and its translations are deleted atomically. The cover image is a file, so it is removed after the commit, outside the transaction.
- The audit metadata for updates records `title` and `body` by name only, never their values.
- The body-length limit is an environment setting and can be lower than the contract's own maximum.
