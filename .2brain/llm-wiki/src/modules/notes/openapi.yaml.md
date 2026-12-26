---
source: src/modules/notes/openapi.yaml
source_sha256: 5c04b1cce00e42091527a1802a365d0b33cb724567e0ca21231e2420d8b5ee1f
context_sha256: 71e295938fb6af7b52bf3419e8d8115a6174dedb4c343171eec8387bf8409318
generated_at: 2026-12-25T00:23:44.036191+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/openapi.yaml

## Purpose
OpenAPI 3.1 contract for the `notes` module. It is the reference example for starting a new module and the anchor of the core tests. It is standalone: it depends on no module, and no module depends on it. The file declares the module's tag, error codes, account-export section and HTTP paths. Shared parts (parameters, responses, headers) are referenced from the root contract.

## Key elements
- **`tags`**: a single `Notes` tag, with `x-family: Core`.
- **`x-error-codes`**: module-specific 409 codes, each with `errors[].details = { status }`, the note's current status:
  - `NOTE_NOT_PUBLISHABLE`: only a draft can be published.
  - `NOTE_NOT_ARCHIVABLE`: only a draft or published note can be archived.
  - `NOTE_NOT_UNARCHIVABLE`: only an archived note can go back to draft.
  - Each description points to the matching `Note.actions.publish|archive|unarchive` flag.
- **`x-personal-data`**: adds a `notes` array (`ExportNote` items) to the `POST /account/export` response, `AccountExportResponse`. It covers every note the account owns, including drafts and archived ones. The array is empty rather than absent when there are none.
- **`/notes`**:
  - `GET listNotes`:
    - Lists the caller's own notes, or everyone's with `readAll:Note`.
    - Query parameters: page, page size, `sort` (JSON:API style, e.g. `-createdAt,title`), `text`, `status`.
    - Marked `x-cache: private-no-cache`.
  - `POST createNote`:
    - Creates a draft owned by the caller.
    - Supports an `Idempotency-Key` header, with `IDEMPOTENCY_IN_FLIGHT` (409) and `IDEMPOTENCY_KEY_MISMATCH` (422).
    - Returns 201 with a `Location` header.
    - Has a 429 response, from `createNoteLimiter` (see `routes.ts`).
- **`/notes/search`**:
  - `POST searchNotes`:
    - Takes a JSON body (`SearchNotesRequest`).
    - Declared as `x-alias-of: listNotes`.
- **`/notes/{id}`**:
  - `GET getNoteById`:
    - A published note is public (`security` includes `{}`). Owners can also read their drafts and archived notes, and `readAll:Note` holders can read any.
    - Anything else returns 404, never 403.
    - Not shared-cached.
  - `PUT replaceNoteById`: full replacement, with `title` and `body` required.
  - `PATCH updateNoteById`: RFC 7396 merge patch. It accepts both `application/json` and `application/merge-patch+json`.
  - Status changes go through `POST /notes/{id}/publish|archive|unarchive` (mentioned in the PUT description).
- **Schemas referenced**: `Note`, `NotesResponse`, `NoteSort`, `NoteStatus`, `CreateNoteRequest`, `ReplaceNoteRequest`, `UpdateNoteRequest`, `SearchNotesRequest`, `ExportNote`.
- **Auth**: operations use `bearerAuth`, `apiKeyAuth` and `personalTokenAuth`, with scopes like `read:Note`, `create:Note`, `update:Note`. The by-id read also allows `cookieAuth`.

## Relationships
- **`shared/contracts/openapi.root.yaml`**:
  - Supplies the shared parameters (`PageParam`, `PageSizeParam`, `TextParam`, `IdPathParam`, `IdempotencyKeyHeader`), the `Location` header, and the standard responses (`Unauthorized`, `Forbidden`, `NotFound`, `Conflict`, `ValidationError`, `TooManyRequests`).
  - The bundler combines this file with the root contract. It adds the account-export section and applies the `x-versioned` behavior.
- **`src/modules/notes/authorization.yaml`**: not referenced in the visible portion of this file. The scopes used here (`read:Note`, `readAll:Note`, etc.) are presumably defined there, but that is not shown in the visible content.
- **`src/modules/notes/module.ts`**: not referenced in the visible portion of this file.

## Notes
- `x-versioned` on `/notes` (`post`) and `/notes/{id}` (`get`, `put`, `patch`, `delete`) makes the bundler add `ETag`, `Content-Location`, and for writes an `If-Match` parameter and a 412 response. Do not declare these by hand.
- `GET /notes/{id}` deliberately returns 404 instead of 403 so an id does not reveal who owns a note or whether a draft exists.
- `POST /notes/search` is the DTO form of the `GET /notes` filters, which are query-only.
- Because the notes module is the copy-me template, keep it small and self-contained.
