---
source: tests/support/etag-answers.ts
source_sha256: 26b174680e8d2677eeb484524b5ba317131a5b18dfc0004afc3c6a39895e362a
context_sha256: 2895be56df36ac710765269a9ac49865d3b13207bd96ca56fbec8a3f4350efe8
generated_at: 2026-12-14T08:47:15.292412+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/etag-answers.ts

## Purpose
Shared support for the "ETag on every answer" contract suite. It defines the shape of a write test case (a "door"), the edit body each resource accepts, a `post` helper, and a spec-driven census (`taggedWrites`) of which writes the OpenAPI contract expects to return an `ETag`.

## Key elements
- `Answered` (interface): what a write returned. It holds `answer` (status and headers), `resource` (the resource the tag belongs to), `bearer` (the bearer that wrote it and can also edit it), and `edit` (a PATCH body the resource accepts, used to test the tag).
- `Door` (interface): one write, with a `name` (test title) and `run()`, which performs the write and resolves to an `Answered`.
- `EDITS`: edit bodies by resource family. Currently only `note: { title: 'Afterwards' }`.
- `post(path, bearer, body?)`: POSTs via `api()` with an `Authorization` header. It sends no body when none is given, because a JSON content type on a body-less action would be refused with 415.
- `taggedWrites()`: returns `{ versioned, writes }`.
  - `versioned` is the set of schema names that a GET exposes with an `ETag` header on a "versioned read" route.
  - `writes` lists the operations (route, operationId, method, schema, sent headers) whose method is not GET, PUT or DELETE, whose 2xx body schema is versioned, and which are not in `EXEMPT`.
- Internal helpers:
  - `answers()`: walks the bundled spec and collects each operation's first 2xx status, the schema named by its JSON body `$ref`, and its declared response headers.
  - `isVersionedRead(route)`: true if the path ends in a path parameter and its PUT or PATCH references `#/components/parameters/IfMatchHeader`.
  - `bodySchemaName` and `successStatus`: small spec-parsing helpers.
  - `FLAT_COPIES` and `EXEMPT`: override maps, both empty ("none on the empty tier" / "none here").

## Relationships
- Imports `readSpec`, `listOperations` and `declaredResponseHeaders` from `@tests/spec-walk` (`tests/support/spec-walk.ts`) to read the contract and enumerate operations and their response headers.
- Imports `api` from `@tests/http` (`tests/support/http.ts`) for the HTTP client used by `post`.
- `tests/contract/etag-on-every-answer-core.test.ts` is the suite that holds the doors. It consumes the types, `EDITS`, `post` and `taggedWrites` from this file.

## Notes
- PUT answers are excluded from the census because they never carry a validator (RFC 9110 §9.3.4). DELETE is excluded because it is not tagged.
- Lists, dictionaries and address resources also send an `ETag`, but they are not edited under a tag, so `isVersionedRead` leaves them out.
- `FLAT_COPIES` maps a schema that restates a versioned resource's fields flat, instead of using `$ref`, to the versioned schema it copies, so the walk can still treat it as versioned. It is empty for now.
- `EXEMPT` is keyed by operationId and holds writes that are deliberately untagged, each with a reason. It is empty for now.
- The `answers()` result only includes operations that have an operationId, a 2xx status and a `$ref` JSON body schema.
