---
source: src/modules/notes/services/crud.ts
source_sha256: 0b8248713fe7adc3f900f06ce80a7c50cec314ef3a8d3415074aac0fffac9773
context_sha256: 6d745b92c4f54a36e4b2dc381784459a7ec57217af69482eb580e7efaffbf573
generated_at: 2026-12-14T08:16:46.147081+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/crud.ts

## Purpose
The notes module's service for create, read, search, edit and delete. It applies domain rules, talks to the repository, translations, image store and audit, and returns contract-shaped responses. Status changes are not handled here; they belong to `./transition.ts`. Access control is not hand-written: each caller's keys are compiled into the query, so a row the caller may not touch is treated as not found.

## Key elements
- `create(payload, context)`: creates a draft owned by the caller.
  - Returns 401 for an anonymous caller and 422 if the body is too long.
  - Trims `title` and `body`, sets `initialNoteStatus`, increments `noteCreatedTotal`, records a `NOTE_CREATED` audit entry, and returns 201.
- `getById(id, context)`: loads a note through the caller's `read` scope. If nothing is visible, it falls back to a published note, which anyone may read. It returns `null` otherwise, and applies translations to the result.
- `search(filters, context)`: paginated search over the notes the caller may read.
  - `page` and `pageSize` may arrive as strings.
  - `status` is applied as a scope, not as a search field.
  - Free `text` also matches notes whose translated `title` matches, using the caller's locale candidates and the draft preview tag.
  - Rows are shaped with `presentNoteRow` and `actionsForRows`, then translated.
- `updateById(id, changes, context)`: serves both PUT and PATCH.
  - Checks the body length (422), loads through the `update` scope (404 if not found), then calls `applyUpdate`.
- `applyUpdate` (internal): changes only `title` and `body`, trimmed. It builds audit metadata with `auditChanges` before assigning, listing both fields by name only, and then saves and records `NOTE_UPDATED`.
- `removeById(id, context)`: loads through the `delete` scope (404 if not found), then calls `deleteLoaded`.
- `deleteLoaded` (internal): in one transaction, deletes the note and its translations. After the commit it removes the cover image, then records `NOTE_DELETED`.
- Helpers (internal):
  - `scopeOf` compiles the filter for an action.
  - `bodyTooLong` checks the body against `notesConfig().NODE_NOTE_BODY_MAX_LENGTH` and returns a 422 reject.
  - `publishedById` finds a published note, and `translatedOne` applies translations to a single note.

## Relationships
- **Persistence:** uses `noteRepository` (`findScoped`, `search`, `save`, `deleteOne`, `buildWhere`). From `src/infrastructure/persistence/create-repository.ts` it uses `toObjectId` and `withScope`, from `src/infrastructure/persistence/search.ts` `toSearchPattern` and `PaginatedMeta`, and from `src/infrastructure/persistence/versioning.ts` `rearmPrecondition`. `withTransaction` from `src/infrastructure/runtime/database.ts` wraps deletes.
- **Access:** `accessibleFilterFor` in `src/kernel/access/query.ts` compiles the caller's keys into the filter.
- **Responses:** `generateSuccess` and `generateReject` from `src/infrastructure/http/response.ts` build every result.
- **i18n:** `t`, `getCurrentLocale` and `localeCandidatesFor` come from the i18n barrel and supply messages and locale candidates. `src/kernel/translation.ts` supplies `applyTranslations`, `removeTranslations`, `searchTranslatedEntityIds` and `previewDraftTag`.
- **Audit:** `recordAudit` (`src/infrastructure/observability/audit.ts`) and `auditChanges` (`src/infrastructure/observability/audit-changes.ts`), with action names from `src/modules/notes/audit.ts`.
- **Storage:** `imageStore` from `src/infrastructure/adapters/image-store.ts` removes the cover image.
- **Module siblings:** `src/modules/notes/config.ts` (body ceiling), plus `../domain` (`fitsBodyLength`, `initialNoteStatus`), `../metrics`, `../model`, `../presenter`, `./present` and `./actions`.

## Notes
- A draft that isn't the caller's, a missing id, and a row outside the scope all give the same answer. Reads return `null`, and update and delete return 404.
- The body ceiling comes from environment config and may be lower than the contract's own limit.
- In `search`, the translated-title `$or` is combined with the visibility scope through `withScope`, so a translated match cannot expose a note the scope hides.
- `deleteLoaded` calls `rearmPrecondition()` inside the transaction so that a driver retry compares the caller's `If-Match` again.
- The cover image is deleted after the commit because it is a file and cannot take part in the transaction.
