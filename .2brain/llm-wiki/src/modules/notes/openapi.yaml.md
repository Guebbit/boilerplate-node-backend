---
source: src/modules/notes/openapi.yaml
source_sha256: 7a333fdfbde9946d259f9c9ec6862db7cd3f37888ff8fbbc4aecc7061f94e23a
context_sha256: b17977e5b180a1b869c2aba2bb15f17d32b5c7af65284ffc9ead8693d1f3babe
generated_at: 2026-12-14T08:14:46.765225+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/openapi.yaml

## Purpose
OpenAPI 3.1 contract for the `notes` module (version `0.1.0`). Notes is described as the small, complete, standalone reference domain to copy when starting a new module, and the anchor of the core tests. It depends on no module and no module depends on it. The file declares the module's paths, error codes, schemas and its contribution to the account data export.

## Key elements
- **`tags`**: a single `Notes` tag (`x-family: Core`) that all operations file themselves under.
- **`x-error-codes`**: module-specific 409 codes, `NOTE_NOT_PUBLISHABLE`, `NOTE_NOT_ARCHIVABLE` and `NOTE_NOT_UNARCHIVABLE`. Each carries `errors[].details` of `{ status }` (the note's current status). The matching `Note.actions.publish|archive|unarchive` flag says whether the transition is open.
- **`x-personal-data`**: the module's section of `POST /account/export`. It adds a `notes` array of `ExportNote` (every note the account owns, drafts and archived included, empty and never absent). The bundler merges it into `AccountExportResponse`.
- **`/notes`**
  - `GET listNotes` (`read:Note`): paginated list with `PageParam`, `PageSizeParam`, `sort` (`NoteSort`, JSON:API style `-createdAt,title`), `TextParam` and `status`. It returns the caller's own notes, or everyone's for a caller holding `display:Note`. Marked `x-cache: private-no-cache`.
  - `POST createNote` (`create:Note`): creates a draft owned by the caller. Supports the `Idempotency-Key` header (409 `IDEMPOTENCY_IN_FLIGHT`, 422 `IDEMPOTENCY_KEY_MISMATCH`). It returns 201 with a `Location` header and can return 429 from `createNoteLimiter`.
- **`/notes/search`**: `POST searchNotes` (`read:Note`), the JSON-body form of `listNotes` (`x-alias-of: listNotes`), taking `SearchNotesRequest` and returning `NotesResponse`.
- **`/notes/{id}`**
  - `GET getNoteById`: public for `published` notes (security allows `{}`, bearer or cookie). The owner also reads their own drafts and archived notes, and `display:Note` reads any. Anything else answers `404`, never `403`. `x-cache: private-no-cache`.
  - `PUT replaceNoteById` (`update:Note`): full replacement, with `title` and `body` required (`ReplaceNoteRequest`).
  - `PATCH updateNoteById` (`update:Note`): RFC 7396 merge patch, accepting `application/json` and `application/merge-patch+json` (`UpdateNoteRequest`).
  - `DELETE deleteNoteById` (`delete:Note`): permanently removes the note and its cover image.
- **Schemas referenced** (from `#/components/schemas`): `Note`, `NotesResponse`, `NoteSort`, `NoteStatus`, `CreateNoteRequest`, `ReplaceNoteRequest`, `UpdateNoteRequest`, `SearchNotesRequest`, `ExportNote`.
- The status transitions are `POST /notes/{id}/publish|archive|unarchive`, named in the PUT description. Their definitions fall outside the visible portion of the file.

## Relationships
- **`shared/contracts/spectral.modules.yaml`**: a neighbor in the dependency graph. The file's `x-` extensions (`x-family`, `x-error-codes`, `x-personal-data`, `x-versioned`, `x-cache`, `x-alias-of`) look like module-contract conventions, but the content shown does not say that this ruleset lints them.
- **`src/modules/notes/authorization.yaml`**: a neighbor in the dependency graph. The scopes used here (`read:Note`, `create:Note`, `update:Note`, `delete:Note`, and the `display:Note` mentioned in descriptions) are the permissions that file would be expected to define. This is not confirmed in the visible content.
- **`src/modules/notes/module.ts`**: a neighbor in the dependency graph. The visible content does not show how it uses this contract.

## Notes
- The shared parameters (`PageParam`, `PageSizeParam`, `TextParam`, `IdPathParam`, `IdempotencyKeyHeader`), responses (`Unauthorized`, `Forbidden`, `NotFound`, `Conflict`, `ValidationError`, `TooManyRequests`) and the `Location` header are `$ref`s into the shared root contract, using relative paths (`../../../shared/contracts/...`).
- The `x-versioned` markers are instructions to the bundler. On `/notes`, `[post]` adds `ETag` and `Content-Location` to the 2xx answers. On `/notes/{id}`, `[get, put, patch, delete]` adds the `If-Match` parameter and 412 to the writes, and `ETag` to the 200s. These headers are not written out in the file.
- `GET /notes/{id}` returns `404` rather than `403` on purpose, so an id reveals nothing about ownership or whether a draft exists.
- Because the answer varies by caller and language, it is never shared-cached.
- `text` matches title and body, and the title in the request's language.
