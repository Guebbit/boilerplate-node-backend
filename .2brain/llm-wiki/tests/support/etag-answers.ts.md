---
source: tests/support/etag-answers.ts
source_sha256: 0f4aa226f43cfa19e9567d5c77296810ecb9c5fd98aff3c22c9ee1fa8c323a58
context_sha256: 3b7541a904311a3eb1efb57b7303cfec4791c392cf26161baa240c8c00c78be0
generated_at: 2026-12-29T06:43:19.634137+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/etag-answers.ts

## Purpose
Shared support for the "ETag on every answer" contract suite. It defines the shape of a write ("door"), the edit body each resource accepts, a `post` helper, and a spec-driven census of which writes the OpenAPI contract expects to carry an `ETag`. The doors themselves live in `tests/contract/etag-on-every-answer-core.test.ts`.

## Key elements
- `Answered` (interface): what a write returned. It holds the `answer` (status and headers), the `resource` the tag belongs to, the `bearer` that wrote it, an `edit` body the resource accepts, and an optional `verb?: 'put'` for resources with no PATCH.
- `Door` (interface): one write, with a `name` for the test title and a `run()` that performs it and returns an `Answered`.
- `EDITS`: a `const` map of valid edit bodies for `user`, `note`, `subscription`, `language`, `account` and `entry`.
- `post(path, bearer, body?)`: POSTs through `api()` with an `Authorization` header and an optional body.
- `taggedWrites()`: the main export. It returns `{ versioned, writes }`.
  - `versioned` is the set of schema names that a GET hands out with an `ETag`, restricted to single-resource reads.
  - `writes` is the list of non-GET, non-PUT, non-DELETE operations whose 2xx body schema is versioned and that are not exempt.
- Internal helpers:
  - `answers()` lists each operation with its first 2xx status, the schema named by its JSON body `$ref`, and the response headers the spec declares for it.
  - `isVersionedRead(route)` is true when the path ends in a path parameter or is `/account`, and its PUT or PATCH references `IfMatchHeader`.
  - `bodySchemaName` and `successStatus` are small spec-parsing helpers.
- `FLAT_COPIES`: maps schemas that restate a versioned schema's fields flat, so the walk can't see the likeness, back to the versioned schema. The entries are `WebhookSubscriptionCreated` → `WebhookSubscription` and `Account` → `AccountView`.
- `EXEMPT`: operation IDs that are deliberately untagged, each with a reason. Currently only `signup`.

## Relationships
- `tests/contract/etag-on-every-answer-core.test.ts` is the consumer. It builds the doors from these types and `EDITS`, and it uses `taggedWrites()` for the census.
- `tests/support/spec-walk.ts` supplies `readSpec`, `listOperations` and `declaredResponseHeaders`, which together provide the contract data.
- `tests/support/http.ts` supplies `api()`, which `post` uses.
- `tests/support/api.ts` is listed as a graph neighbor. This file does not import it, and no interaction is visible here.

## Notes
- `post` sends no body at all when `body` is omitted. The comment says an action takes none, and a JSON content type would be refused with 415.
- PUT answers are excluded because, per the in-file comment, they never carry a validator (RFC 9110 §9.3.4). DELETE answers are excluded because they aren't tagged.
- A schema counts as versioned if it, or its `FLAT_COPIES` target, appears in `versioned`.
- Lists, dictionaries and addresses also send an `ETag`, but `isVersionedRead` skips them because they aren't edited under a tag.
