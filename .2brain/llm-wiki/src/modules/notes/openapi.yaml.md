---
source: src/modules/notes/openapi.yaml
source_sha256: 5c04b1cce00e42091527a1802a365d0b33cb724567e0ca21231e2420d8b5ee1f
context_sha256: 8f01aec9f54dd6dd58b6f9017467283247070d7d614395d7b94166abe1aae118
generated_at: 2026-12-24T23:34:34.455679+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/openapi.yaml

## Purpose
OpenAPI 3.1 contract for the `notes` module. It declares the module's tag, error codes, account-export section and HTTP operations. Per its own description, Notes is the small, complete reference module to copy when starting a new one, and it anchors the core tests. It is standalone: it depends on no module, and no module depends on it.

## Key elements
- **`tags`**: a single `Notes` tag (`x-family: Core`).
- **`x-error-codes`**: three 409 codes for status-transition conflicts: `NOTE_NOT_PUBLISHABLE`, `NOTE_NOT_ARCHIVABLE` and `NOTE_NOT_UNARCHIVABLE`. Each carries `errors[].details = { status }`, the note's current status. The matching `Note.actions.publish|archive|unarchive` flag says whether the transition is open.
- **`x-personal-data`**: the module's `notes` section of the `POST /account/export` response. It is an array of `ExportNote` and covers every owned note, including drafts and archived ones. It is empty, never absent. The bundler merges it into `AccountExportResponse`.
- **`/notes`**:
  - `GET listNotes`: paged, sortable list with `text` and `status` filters. It returns the caller's own notes, or everyone's with `readAll:Note`.
  - `POST createNote`: creates a draft. It supports the `Idempotency-Key` header, returns `201` with a `Location` header, and can also return 409, 422 and 429.
- **`/notes/search`**: `POST searchNotes`, the DTO-body equivalent of `listNotes` (`x-alias-of: listNotes`).
- **`/notes/{id}`**:
  - `GET getNoteById`: public for `published` notes. Owners, and holders of `readAll:Note`, can also read drafts and archived notes. Anything else gets `404`, never `403`.
  - `PUT replaceNoteById`: full replacement. `title` and `body` are required.
  - `PATCH updateNoteById`: RFC 7396 merge patch. It accepts both `application/json` and `application/merge-patch+json`.
  - The status-transition operations (`publish`, `archive`, `unarchive`) are referenced in descriptions, but the visible portion of the file ends before them.
- **Schemas referenced** (`#/components/schemas/…`): `Note`, `NotesResponse`, `NoteSort`, `NoteStatus`, `CreateNoteRequest`, `SearchNotesRequest`, `ReplaceNoteRequest`, `UpdateNoteRequest`, `ExportNote`.

## Relationships
- **`shared/contracts/openapi.root.yaml`**: supplies the shared `$ref` targets:
  - parameters: `PageParam`, `PageSizeParam`, `TextParam`, `IdPathParam`, `IdempotencyKeyHeader`
  - responses: `Unauthorized`, `Forbidden`, `NotFound`, `Conflict`, `ValidationError`, `TooManyRequests`
  - headers: `Location`
- **`src/modules/notes/authorization.yaml`** and **`shared/authorization-keys.generated.yaml`**: the operations' `security` scopes (`read:Note`, `create:Note`, `update:Note`) and `readAll:Note` are permission keys. They are presumably defined in those files, but the visible content doesn't show the link.
- **`src/modules/notes/module.yaml`**: the module's own descriptor. The visible content doesn't show how it uses this file.

## Notes
- `x-versioned` makes the bundler add `ETag` and `Content-Location` to the 2xx answers on `/notes`. On `/notes/{id}` it lists `[get, put, patch, delete]` and adds `If-Match` and a 412 to the writes, plus `ETag` to the 200s.
- `x-cache: private-no-cache` on the GETs. The by-id answer varies by caller and language, so it is never shared-cached.
- `getNoteById` allows anonymous access (`security: - {}`) alongside bearer, API key, personal token and cookie auth.
- Per-operation `x-error-codes` (for example `IDEMPOTENCY_IN_FLIGHT` on 409 and `IDEMPOTENCY_KEY_MISMATCH` on 422 for `createNote`) name codes that are not defined in this file.
- A comment says `createNoteLimiter` sits in front of `POST /notes` (see `routes.ts`), which explains the 429.
- `$ref` paths to the root contract are relative (`../../../shared/contracts/…`).
