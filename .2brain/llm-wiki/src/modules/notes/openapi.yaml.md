---
source: src/modules/notes/openapi.yaml
source_sha256: ea491891ae4bba46cd47f49da2aef6d4183c956a867c47df8e707f356a33d3c7
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T05:26:49.612163+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/openapi.yaml

## Purpose
OpenAPI 3.1 contract (v0.1.0) for the `notes` module. It describes the Notes HTTP API, the module's error codes, and the module's section of the account data export. The module is described as the small, complete reference domain to copy when starting a new one, and as the anchor of the core tests. It is standalone: it depends on no module, and no module depends on it.

## Key elements
- **`tags`**: a single `Notes` tag, with `x-family: Core`.
- **`x-error-codes`** (module level): three 409 codes for state-transition conflicts.
  - `NOTE_NOT_PUBLISHABLE`: only a draft can be published.
  - `NOTE_NOT_ARCHIVABLE`: only a draft or published note can be archived.
  - `NOTE_NOT_UNARCHIVABLE`: only an archived note can go back to draft.
  - Each reports `errors[].details = { status }`, the status the note holds now. The matching `Note.actions.*` field says whether that transition is allowed.
- **`x-personal-data`**: adds a `notes` array of `ExportNote` to `POST /account/export`. It covers every note the account owns, including drafts and archived ones, and it is empty rather than absent when there are none. The bundler merges it into `AccountExportResponse`.
- **`/notes`**
  - `GET listNotes`: lists the caller's own notes, newest first by default. A caller with `readAll:Note` sees everyone's. It takes page, page size, `sort` (JSON:API style, e.g. `-createdAt,title`), `text` and `status` parameters. It is marked `x-cache: private-no-cache`.
  - `POST createNote`: creates a draft owned by the caller. It supports `Idempotency-Key` (409 `IDEMPOTENCY_IN_FLIGHT`, 422 `IDEMPOTENCY_KEY_MISMATCH`). It returns 201 with a `Location` header, and 429 is possible (rate limited by `createNoteLimiter`, see routes.ts).
- **`/notes/search`**: `POST searchNotes` is the request-body form of `GET /notes`, marked `x-alias-of: listNotes`.
- **`/notes/{id}`**
  - `GET getNoteById`: a `published` note is readable by anyone, including unauthenticated callers (`security` includes `{}`). The owner also reads their drafts and archived notes, and a `readAll:Note` holder reads any. Everything else returns 404, never 403.
  - `PUT replaceNoteById`: full replacement. `title` and `body` are required, and status cannot be changed this way.
  - `PATCH updateNoteById`: RFC 7396 merge patch. It accepts `application/json` and `application/merge-patch+json`.
  - Per the `PUT` description, status moves through `POST /notes/{id}/publish|archive|unarchive`. The visible part of the file ends before those paths and the schemas.
- **Schemas referenced**: `Note`, `NotesResponse`, `NoteSort`, `NoteStatus`, `CreateNoteRequest`, `SearchNotesRequest`, `ReplaceNoteRequest`, `UpdateNoteRequest`, `ExportNote`.

## Relationships
- Reuses shared definitions from `../../../shared/contracts/openapi.root.yaml`: the parameters `PageParam`, `PageSizeParam`, `TextParam`, `IdPathParam` and `IdempotencyKeyHeader`, the `Location` header, and the responses `Unauthorized`, `Forbidden`, `NotFound`, `Conflict`, `ValidationError` and `TooManyRequests`.
- Mentions the account export (`POST /account/export`) and a bundler that merges `x-personal-data` into it. It also refers to `routes.ts` for the `createNoteLimiter` rate limiter.
- It has no dependency-graph neighbors, which is consistent with the module being standalone.

## Notes
- Security uses `bearerAuth`, `apiKeyAuth` and `personalTokenAuth` with per-operation scopes (`read:Note`, `create:Note`, `update:Note`). `getNoteById` allows anonymous access and also lists `cookieAuth`.
- `x-versioned` on `/notes` (`post`) and `/notes/{id}` (`get`, `put`, `patch`, `delete`) is a bundler instruction. It adds `ETag` and `Content-Location` to 2xx answers, and on the by-id writes it adds an `If-Match` parameter and a 412 response. These do not appear in the source.
- `GET /notes/{id}` is never shared-cached, because the answer varies by caller and language.
- `text` matches title and body, and also the title in the request's language.
