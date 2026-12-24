---
source: src/modules/notes/services/crud.ts
source_sha256: 76aa80ae4779148a7ec7d27e89b47d44c4ad34de154b0c18746b908516908074
context_sha256: 6d745b92c4f54a36e4b2dc381784459a7ec57217af69482eb580e7efaffbf573
generated_at: 2026-12-24T04:27:46.943793+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/crud.ts

## Purpose
The notes service's create/read/search/update/delete door. It applies domain rules (body-length ceiling, initial status), talks to the notes repository, and announces outcomes via audit and a metric. Row visibility and editability come from the caller's keys, compiled into the query, so a row the caller may not touch is simply "not found". Status changes are not handled here (`./transition.ts` owns them).

## Key elements
- `create(payload, context)`: Returns 401 for an anonymous caller and 422 for an over-long body. Otherwise it creates a draft owned by the caller with trimmed title and body, increments `noteCreatedTotal`, records a `NOTE_CREATED` audit entry, and returns 201.
- `getById(id, context)`: Finds the note within the caller's `read` scope. If that finds nothing, it falls back to a published note, which is open to anyone. Otherwise it returns `null`. The result is translated into the request's language.
- `search(filters, context)`: Runs a paginated search within the caller's `read` scope.
  - `status` is applied as a scope rather than as a search field.
  - `text` also matches translated titles. The translated-id `$or` sits beside the scope, never inside it.
  - Rows are presented with per-row actions and then translated.
  - `page` and `pageSize` may arrive as strings.
- `updateById(id, changes, context)`: Handles PUT and PATCH. It returns 422 for an over-long body and 404 if the caller's `update` scope finds no note. Otherwise it applies the change through `applyUpdate`.
- `removeById(id, context)`: Returns 404 if the caller's `delete` scope finds no note. Otherwise it delegates to `deleteLoaded`.
- Internal helpers:
  - `scopeOf` compiles the caller's keys for an action.
  - `bodyTooLong` checks the body against `notesConfig().NODE_NOTE_BODY_MAX_LENGTH`.
  - `publishedById` and `translatedOne` support `getById`.
  - `applyUpdate` writes only title and body, and records `NOTE_UPDATED` with change metadata.
  - `deleteLoaded` does the deletion described under Notes.

## Relationships
- **Access:** `@kernel/access/query` (`accessibleFilterFor`) supplies the per-action scope filters.
- **Persistence:**
  - `noteRepository` (`../repository`) does the finds, saves and deletes.
  - `create-repository` supplies `toObjectId` and `withScope`.
  - `search` supplies `toSearchPattern` and `PaginatedMeta`.
  - `versioning` supplies `rearmPrecondition`.
  - `runtime/database` supplies `withTransaction`.
- **Translation:** `@kernel/translation` supplies `applyTranslations`, `removeTranslations`, `searchTranslatedEntityIds` and `previewDraftTag`. `@infrastructure/i18n` supplies `t`, `getCurrentLocale` and `localeCandidatesFor`.
- **Observability:**
  - `audit` (`recordAudit`), `audit-changes` (`auditChanges`) and `../audit` (`notesAuditActions`) record audit entries.
  - `../metrics` supplies `noteCreatedTotal`.
- **HTTP:** `http/response` supplies `generateSuccess` and `generateReject`, which build the `ResponseSuccess` and `ResponseReject` results.
- **Files:** `adapters/image-store` removes the cover image on delete.
- **Config and domain:**
  - `../config` supplies the body-length ceiling.
  - `../domain` supplies `fitsBodyLength` and `initialNoteStatus`.
  - `../presenter` and `./present` shape rows for the caller or for the public.
  - `./actions` supplies the per-row actions in search results.

## Notes
- A draft that isn't the caller's gives the same answer as a missing id (`null` or 404).
- The environment's body ceiling (`config.ts`) can be lower than the contract's own.
- Delete runs in a transaction that removes the note and its translated titles together. The cover image is removed after the commit, because it is a file.
- `deleteLoaded` calls `rearmPrecondition()` inside the transaction, so a driver re-run compares the caller's `If-Match` again instead of deleting unchecked.
- `applyUpdate` reads the audit diff before assigning the new values. Title and body are audited by name only, not by value.
