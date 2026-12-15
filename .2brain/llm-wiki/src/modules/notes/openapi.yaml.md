---
source: src/modules/notes/openapi.yaml
source_sha256: 7a333fdfbde9946d259f9c9ec6862db7cd3f37888ff8fbbc4aecc7061f94e23a
context_sha256: 83d5533b1b3dac3101ff0afef18491542a13d313a2d203dc5af764484b3b482e
generated_at: 2026-12-14T12:00:45.698231+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/openapi.yaml

## Purpose
OpenAPI 3.1 contract for the `notes` module (version `0.1.0`). It declares the module's HTTP operations, request and response schemas, error codes and personal-data export section. The `Notes` tag description calls the module the small, complete domain to copy when starting a new one, and the anchor of the core tests. It is standalone: it depends on no module and no module depends on it.

## Key elements
- **`tags`**: a single `Notes` tag, with `x-family: Core`.
- **`x-error-codes`**: module-specific 409 codes. These are `NOTE_NOT_PUBLISHABLE`, `NOTE_NOT_ARCHIVABLE` and `NOTE_NOT_UNARCHIVABLE`. Each carries `{ status }` in `errors[].details`. The matching `Note.actions.publish|archive|unarchive` flags say whether the transition is open.
- **`x-personal-data`**: adds a `notes` array (items `ExportNote`) to the `POST /account/export` response, which the bundler merges into `AccountExportResponse`. It lists every note the account owns, drafts and archived included, and is empty rather than absent.
- **`/notes`**:
  - `GET listNotes` needs `read:Note`. It takes page, page-size, `sort` (JSON:API style, e.g. `-createdAt,title`), `text` and `status` parameters, and returns `NotesResponse`. Callers see only their own notes unless they hold `display:Note`.
  - `POST createNote` needs `create:Note`. It creates a draft and supports `Idempotency-Key`. It returns 201 with a `Location` header and a `Note` body, and can also return 409, 422 and 429.
- **`/notes/search`**: `POST searchNotes` takes a `SearchNotesRequest` body. It is declared `x-alias-of: listNotes` and is the DTO form of the same filters.
- **`/notes/{id}`**:
  - `GET getNoteById` allows anonymous, bearer or cookie auth. Published notes are public. Owners can read their own drafts and archived notes, and `display:Note` holders can read any. Anything else returns 404, never 403.
  - `PUT replaceNoteById` (`update:Note`) replaces the whole representation, so `title` and `body` are required.
  - `PATCH updateNoteById` (`update:Note`) does an RFC 7396 merge and accepts `application/json` or `application/merge-patch+json`.
  - `DELETE deleteNoteById` (`delete:Note`) removes the note and its cover image.
- **Schemas referenced**: `Note`, `NotesResponse`, `NoteSort`, `NoteStatus`, `CreateNoteRequest`, `ReplaceNoteRequest`, `UpdateNoteRequest`, `SearchNotesRequest` and `ExportNote`. The status transitions go through `POST /notes/{id}/publish|archive|unarchive`.

## Relationships
- **`shared/contracts/openapi.root.yaml`**: supplies shared parameters (`PageParam`, `PageSizeParam`, `TextParam`, `IdPathParam`, `IdempotencyKeyHeader`), responses (`Unauthorized`, `Forbidden`, `NotFound`, `Conflict`, `ValidationError`, `TooManyRequests`) and the `Location` header, all by relative `$ref`.
- **`src/modules/notes/module.ts`**: the module code behind this contract.
- **`authorization.yaml`, `rules.yaml`, `asyncapi.domain-events.yaml`, `frontend-links.yaml`**: sibling contract files in the same module. The permission names used in `security` (`read:Note`, `create:Note`, `update:Note`, `delete:Note`, `display:Note`) are the authorization vocabulary. This file does not otherwise reference them in the portion shown.

## Notes
- A comment on the `POST /notes` 429 response says a `createNoteLimiter` sits in front of that route.
- `x-versioned` is a bundler directive. On `/notes` it applies to `post`, where the bundler adds `ETag` and `Content-Location` to 2xx answers. On `/notes/{id}` it applies to `get`, `put`, `patch` and `delete`, where the bundler adds `If-Match` and a 412 to the writes and `ETag` to the 200s.
- `x-cache: private-no-cache` on the GETs means answers are never shared-cached, because they vary by caller and language.
- `text` search matches title and body, and also the title in the request's language.
- Only part of the file was available when this page was written. The `/notes/{id}` DELETE response and any later paths, such as the publish, archive and unarchive operations, are not covered here.
