---
source: src/modules/notes/services/crud.ts
source_sha256: 76aa80ae4779148a7ec7d27e89b47d44c4ad34de154b0c18746b908516908074
context_sha256: 6d745b92c4f54a36e4b2dc381784459a7ec57217af69482eb580e7efaffbf573
generated_at: 2026-12-25T00:24:30.553451+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/crud.ts

## Purpose
The notes service's create, read, search, update and delete operations. It applies domain rules, talks to the notes repository, and records audit entries and metrics. Row-level access is not hand-coded: each caller's keys are compiled into the query filter, so a row the caller may not touch is simply "not found". Status changes are not handled here; `./transition.ts` owns them.

## Key elements
- `create(payload, context)`: Creates a draft note owned by the caller. It returns 401 if the caller has no id and 422 if the body is too long. Title and body are trimmed. On success it increments `noteCreatedTotal`, records a `NOTE_CREATED` audit entry and returns 201.
- `getById(id, context)`: Returns the note if the caller's `read` scope allows it. Otherwise it falls back to a published note with that id, which anyone may see. It returns `null` for a missing note or someone else's draft, and applies translations to the result.
- `search(filters, context)`: Paginated search limited to rows the caller may read.
  - `status` is added as a scope, not as a search field.
  - When `text` is given, it also matches notes whose translated title matches in the caller's locale chain (via `searchTranslatedEntityIds`). The `$or` is placed beside the scope, so a translated match cannot open a hidden note.
  - Rows are presented with their available actions and translated.
  - `page` and `pageSize` may arrive as strings.
- `updateById(id, changes, context)`: Handles both PUT and PATCH. It returns 422 for an over-long body and 404 if the `update` scope finds no row. Otherwise it calls `applyUpdate`.
- `removeById(id, context)`: Returns 404 if the `delete` scope finds no row. Otherwise it calls `deleteLoaded`.
- `applyUpdate` (internal): Builds audit metadata with `auditChanges` before mutating the note. `title` and `body` are recorded by name only, not by value. It then saves the note, records `NOTE_UPDATED` and returns 200.
- `deleteLoaded` (internal): Runs a transaction that deletes the note and its translations. It calls `rearmPrecondition()` first, so a retried transaction re-checks `If-Match`. After the commit it removes the cover image, then audits `NOTE_DELETED` and returns 200.
- `scopeOf` and `bodyTooLong` (internal): `scopeOf` compiles the caller's keys for an action. `bodyTooLong` enforces the deployment's `NODE_NOTE_BODY_MAX_LENGTH`.

## Relationships
- **Access:** `@kernel/access/query` (`accessibleFilterFor`) supplies the per-action filters. `withScope` and `toObjectId` from `persistence/create-repository` combine filters and convert ids.
- **Persistence:** `noteRepository` (`../repository`) does the reads and writes. `persistence/search` provides `toSearchPattern` and `PaginatedMeta`. `persistence/versioning` provides `rearmPrecondition`. `runtime/database` provides `withTransaction`.
- **Translation and i18n:** `@kernel/translation` applies, removes and searches translated titles and provides the staff draft preview tag. `infrastructure/i18n` provides `t`, `getCurrentLocale` and `localeCandidatesFor`.
- **Responses:** `infrastructure/http/response` provides `generateSuccess` and `generateReject`.
- **Observability:** `observability/audit` (`recordAudit`) and `observability/audit-changes` (`auditChanges`), with action names from `../audit`. `../metrics` provides the creation counter.
- **Config and domain:** `../config` provides the body-length ceiling. `../domain` provides `fitsBodyLength` and `initialNoteStatus`.
- **Presentation:** `./present` provides `presentForCaller` and `presentPublic`. `../presenter` provides `presentNoteRow`. `./actions` provides `actionsForRows`.
- **Storage:** `adapters/image-store` removes the cover file on delete.

## Notes
- Draft visibility: a draft that isn't the caller's gets the same answer as a missing id (`null` or 404).
- The deployment's body ceiling (`NODE_NOTE_BODY_MAX_LENGTH`) can be lower than the contract's own limit.
- Note and translation deletion are atomic. The image file is removed only after the commit, so a failed transaction leaves the cover in place.
- Write operations return `ResponseSuccess` or `ResponseReject`. `getById` and `search` return plain values.
