---
source: src/modules/notes/probes.ts
source_sha256: 7089dd8de62a18e90fa3b09f9114d7412dd322129bb4ab068ac3299af6f8a198
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T08:15:06.826954+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/probes.ts

## Purpose
Declares the notes module's probe collection: requests the OpenAPI contract cannot describe, which the generated API client collection runs as probes. The definition of a probe is owned by `scripts/contracts/client-collections-bundle.ts`. The file is marked for deletion once every refusal the module has is reachable from its contract. See `scripts/contracts/fragments.ts`.

## Key elements
- `probes: Probe[]` is the only export. `Probe` is a type imported from `@guebbit/openapi-runnable-collections`. Each entry has `name`, `why`, `method` and `path`, plus optional `auth` and `body`. It holds three probes:
  - **Read an absent note, no credentials:** `GET /notes/000000000000000000000000`. It expects a 404, identical to the answer for someone else's draft, so a stranger can't tell the two apart.
  - **Publish an absent note:** `POST /notes/000000000000000000000000/publish` with `auth: 'bearer'`. It expects a 404 rather than 409, because the door checks that the caller may edit the note before it checks whether the move is legal.
  - **Edit with a malformed id:** `PATCH /notes/not-an-object-id` with `auth: 'bearer'` and body `{ title: 'x' }`. It expects a 404. `Id` is a plain string in the contract, so the Mongo-shaped check lives in the controller, which refuses an id it cannot build an ObjectId from, the same as an absent one.

## Relationships
No graph neighbors. The file only imports the `Probe` type from the external `@guebbit/openapi-runnable-collections` package. The doc comments reference the bundle script and the fragmentation doc, but the file does not import them.

## Notes
- Each probe's `why` text explains what the contract can't express: it can describe the 404 but not a request that earns one.
- The all-zero 24-character hex id is used as a well-formed id that no note holds.
- The shared theme is not leaking information: absent ids, other people's notes and malformed ids all produce the same 404.
