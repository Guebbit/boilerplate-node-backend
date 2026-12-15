---
source: src/modules/notes/probes.ts
source_sha256: 7089dd8de62a18e90fa3b09f9114d7412dd322129bb4ab068ac3299af6f8a198
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T12:01:16.242317+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/probes.ts

## Purpose
Defines the notes module's "probe" collection: API requests the OpenAPI contract cannot describe, which the generated API client collection runs as probes. The file covers three refusal cases: an unreachable id read anonymously, a malformed id on a write, and a move of an absent note. Its header says to delete it if every refusal the module has becomes reachable from its contract.

## Key elements
- `probes: Probe[]`: the exported collection. `Probe` is a type imported from `@guebbit/openapi-runnable-collections`. Each entry has `name`, `why`, `method` and `path`. Entries may also have `auth` and `body`.
  - **Read missing note, no credentials**: `GET /notes/000000000000000000000000`. It expects 404, the same answer as for someone else's draft, so a stranger can't tell the two cases apart.
  - **Publish missing note**: `POST /notes/000000000000000000000000/publish` with `auth: 'bearer'`. It expects 404, not 409, because the door checks that the caller may edit the note before it checks whether the move is legal.
  - **Edit with an invalid ObjectId**: `PATCH /notes/not-an-object-id` with `auth: 'bearer'` and body `{ title: 'x' }`. It expects 404, the same as an absent id. `Id` is a plain string in the contract, so the Mongo-shaped check lives in the controller.

## Relationships
No graph neighbors. The file imports only the `Probe` type from the external package `@guebbit/openapi-runnable-collections`.

## Notes
- The expected status for each probe is recorded only in its `why` text. Each entry has no explicit status field.
- All three probes assert that responses don't reveal whether an id exists.
