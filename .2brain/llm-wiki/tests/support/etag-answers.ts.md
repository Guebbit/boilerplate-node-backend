---
source: tests/support/etag-answers.ts
source_sha256: 629712b8a8aa9ed16132909d01f481a1efb0a3aba26995a7a837583d7ba2a40f
context_sha256: 3b7541a904311a3eb1efb57b7303cfec4791c392cf26161baa240c8c00c78be0
generated_at: 2026-12-14T13:26:04.692068+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/etag-answers.ts

## Purpose
Shared support module for the "ETag on every answer" contract suite. It defines the shape of a write ("door"), the PATCH edit each versioned resource accepts, a `post` helper, and a spec-driven census (`taggedWrites`) of which write operations the OpenAPI contract requires to return an `ETag`.

## Key elements
- `Answered` (interface): what a write returned: `answer` (status and headers), the `resource` path the tag belongs to, the `bearer` that wrote it (and can edit it), and an `edit` PATCH body to test the tag with.
- `Door` (interface): one write, with a `name` for the test title and a `run()` that performs it and resolves to an `Answered`.
- `EDITS`: valid edit bodies per resource family: `user`, `note`, `subscription`, `language`, `account`.
- `post(path, bearer, body?)`: POSTs through `api()` with an `Authorization` header. When `body` is omitted, nothing is sent, because body-less actions would be refused with 415 if a JSON content type were set.
- `taggedWrites()`: returns `{ versioned, writes }`.
  - `versioned` is the set of schema names that some GET hands out with an `etag` header and that pass `isVersionedRead`.
  - `writes` is the list of operations whose method is not `get`, `put` or `delete`, whose 2xx body schema is versioned, and whose `operationId` is not in `EXEMPT`.
- Internal helpers:
  - `FLAT_COPIES` maps schemas that restate a versioned schema's fields flat to the original (`WebhookSubscriptionCreated` → `WebhookSubscription`, `Account` → `AccountView`).
  - `EXEMPT` lists writes that are deliberately untagged, with the reason (currently `signup`).
  - `bodySchemaName` and `successStatus` pull the first 2xx status and its JSON `$ref` schema name out of a response.
  - `isVersionedRead` is true when a route ends in a path parameter or is `/account`, and its PUT or PATCH references `IfMatchHeader`.
  - `answers()` walks every operation and records its route, `operationId`, method, 2xx schema and the headers declared for that status.

## Relationships
- Imports `declaredResponseHeaders`, `readSpec` and `listOperations` from `tests/support/spec-walk.ts` to read the bundled spec and enumerate operations and their declared response headers.
- Imports `api` from `tests/support/http.ts`, which `post` uses. `api.ts` is a graph neighbor, but this file does not import it.
- `tests/contract/etag-on-every-answer-core.test.ts` is the consumer. Its module doc says that test "holds the doors". It uses these types, edits and the census.

## Notes
- The census is derived from the spec, not hand-listed. Only `EXEMPT` and `FLAT_COPIES` are manual overrides, so new versioned writes are picked up automatically.
- PUT and DELETE answers are excluded from the census. A PUT answer never carries a validator (RFC 9110 §9.3.4) and a delete is not tagged.
- Lists, dictionaries and address reads can send an `ETag` but are not "versioned" here, since they are not edited under `If-Match`.
- `FLAT_COPIES` exists because `allOf` of two closed objects fails ajv, so some answer schemas copy fields instead of using `$ref`.
- The `@tests/...` import aliases are used here, while the neighbors are listed under `tests/support/`.
