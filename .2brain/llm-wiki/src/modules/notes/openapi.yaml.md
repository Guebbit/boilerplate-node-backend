---
source: src/modules/notes/openapi.yaml
source_sha256: ea491891ae4bba46cd47f49da2aef6d4183c956a867c47df8e707f356a33d3c7
context_sha256: 9ce8ac7f813dc0c993c27e6220de423de33a15a35e58ec8a68d2931d5841b57b
generated_at: 2026-12-29T06:31:06.267586+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/openapi.yaml

## Purpose
This is the OpenAPI 3.1.0 contract for the `notes` module. It describes the module's HTTP operations, its error codes, and its section of the account data export. The `Notes` tag describes the module as the small, complete domain to copy when starting a new one. It is also the anchor of the core tests. It is standalone: it depends on no module, and no module depends on it.

## Key elements
- **`tags`**: declares `Notes` (`x-family: Core`).
- **`x-error-codes`** (module level): `NOTE_NOT_PUBLISHABLE`, `NOTE_NOT_ARCHIVABLE` and `NOTE_NOT_UNARCHIVABLE`. All three are 409s. Each carries `errors[].details` as `{ status }`, the note's current status. The matching `Note.actions.publish|archive|unarchive` says whether the transition is open.
- **`x-personal-data`**: adds a `notes` array of `ExportNote` to `AccountExportResponse` for `POST /account/export`. It covers every note the account owns, drafts and archived included, and is empty rather than absent. Removing the module removes the section.
- **`/notes`**:
  - `get` (`listNotes`) lists the caller's own notes, newest first by default. It takes the shared `PageParam` and `PageSizeParam` parameters, plus `sort` (JSON:API style, e.g. `-createdAt,title`), the shared `TextParam` and `status`. A caller with `readAll:Note` sees everyone's notes. It is marked `x-cache: private-no-cache`.
  - `post` (`createNote`) creates a draft owned by the caller. It accepts an `Idempotency-Key` header. It can return 409 `IDEMPOTENCY_IN_FLIGHT` and 422 `IDEMPOTENCY_KEY_MISMATCH`. It also has a 429 (an inline comment says `createNoteLimiter` sits in front of the route; see `routes.ts`). It returns 201 with a `Location` header.
- **`/notes/search`**: `post` (`searchNotes`) takes `SearchNotesRequest`. It is marked `x-alias-of: listNotes`, the JSON-body equivalent of `GET /notes`.
- **`/notes/{id}`** (`x-versioned: [get, put, patch, delete]`):
  - `get` (`getNoteById`) allows anonymous access (`security: - {}`) as well as bearer, API key, personal token and cookie auth. A `published` note is open to anyone. Owners also read their own drafts and archived notes, and `readAll:Note` reads any. Everything else returns `404`, never `403`.
  - `put` (`replaceNoteById`) replaces the whole representation, so `title` and `body` are required. Status changes go through `POST /notes/{id}/publish|archive|unarchive`.
  - `patch` (`updateNoteById`) is an RFC 7396 merge. It accepts `application/json` and `application/merge-patch+json`.
- **Schemas referenced**: `Note`, `NotesResponse`, `CreateNoteRequest`, `ReplaceNoteRequest`, `UpdateNoteRequest`, `SearchNotesRequest`, `NoteSort`, `NoteStatus` and `ExportNote`.
- **Auth**: operations use `bearerAuth`, `apiKeyAuth` and `personalTokenAuth` with `read|create|update:Note` scopes.

## Relationships
- **`src/modules/api-keys/openapi.yaml`, `src/modules/personal-tokens/openapi.yaml`**: this file uses their `apiKeyAuth` and `personalTokenAuth` security schemes on its operations.
- **`src/modules/notes/module.ts`, `rules.yaml`, `asyncapi.domain-events.yaml`, `frontend-links.yaml`**: these sit beside this contract as the module's other definition files. The visible content does not show how they interact with it.
- **`../../../shared/contracts/openapi.root.yaml`**: supplies the shared parameters (`PageParam`, `PageSizeParam`, `TextParam`, `IdPathParam`, `IdempotencyKeyHeader`), responses (`Unauthorized`, `Forbidden`, `NotFound`, `Conflict`, `ValidationError`, `TooManyRequests`) and the `Location` header via `$ref`.

## Notes
- `x-versioned` is applied by the bundler. It adds `ETag` and `Content-Location` to 2xx answers on `/notes`. On `/notes/{id}` it adds `If-Match` and a 412 to the listed writes, and `ETag` to the 200s.
- `GET /notes/{id}` answers vary by caller and language, so they are never shared-cached.
- `GET /notes` filters are query-only. The DTO form is `POST /notes/search`.
- Idempotency conflict codes are listed per operation under `x-error-codes`, keyed by HTTP status.
