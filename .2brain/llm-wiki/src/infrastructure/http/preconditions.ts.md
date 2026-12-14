---
source: src/infrastructure/http/preconditions.ts
source_sha256: 619d9dbdc0056f3dd4a9cf85100d638db48a2cf5291bd12f092e0583c7cf7a22
context_sha256: b141f5540dc50e6e68817e890a95af2599c9ad4c17679c5ef7d5c58341d8342b
generated_at: 2026-12-14T07:53:36.070781+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/preconditions.ts

## Purpose
The HTTP half of conditional writes (RFC 9110 §13.1.1). It reads `If-Match` off a write request, opens the precondition scope that the repository checks, and sets the `ETag` (and `Content-Location` for writes) on the response. The version itself and the check live in `src/infrastructure/persistence/versioning.ts`. This file knows nothing about row shape.

## Key elements
- `preconditionOf(request, id)` parses `If-Match` into a `Precondition` for one row.
  - No header gives `undefined`, so the write is unconditional.
  - `*` gives `etags: 'any'`.
  - A list of tags gives those tags, with any `W/` prefix kept.
  - A header that fails the syntax check gives an empty tag list, so nothing matches and the write is refused with 412 instead of running unconditionally.
- `withIfMatch(request, id, work)` runs a module's write inside `runWithPrecondition(preconditionOf(...), work)`.
- `setEtag(response, row)` wraps the response's `json` method so the header is set once the body is known. The tag is `etagOf(version, digestOf(body))`, i.e. `"<editRevision>.<digest>"`.
  - The digest is the first 16 characters of the base64url sha256 of `JSON.stringify(body)`.
  - It does nothing if `versionOf(row)` is `undefined`.
  - Express keeps this tag and answers `If-None-Match` itself, so a 304 needs a match on the whole tag.
- `keepEtag(response)` marks a response's `ETag` as one this API made, for tags set outside `setEtag`. An idempotent replay uses it to restore the stored tag.
- `answerAsResource(response, row, uri)` is for write answers (create, restore, action). It calls `setEtag` and, for non-GET/HEAD requests, sets `Content-Location: uri`. A row with no version is answered untagged.
- `dropUnownedValidators` is a `RequestHandler` that wraps `response.writeHead` on non-GET/HEAD requests.
  - A PUT answer loses both `ETag` and `Last-Modified`.
  - Any other write keeps its `ETag` only if `setEtag` or `keepEtag` marked it. This drops Express's own byte-hash tag.

## Relationships
- `src/infrastructure/persistence/versioning.ts` supplies `etagOf`, `versionOf`, `runWithPrecondition` and the `Precondition` type. It does the actual comparison, and only the edit-revision part of the tag is compared for `If-Match`.
- `src/infrastructure/http/middlewares/idempotency.ts` fits the `keepEtag` use for replays, where the first answer's stored tag is put back.
- The create, update, delete and restore controllers in `src/infrastructure/surfaces/` and the notes controllers (`post-note`, `post-note-event`, `delete-note`) are the neighbors that handle writes. They sit on the write path this file serves.
- `src/app/security.ts` is a graph neighbor.
- `tests/unit/infrastructure/http/preconditions.test.ts` and `tests/cross-cutting/request-headers-conformance.test.ts` cover this file's behavior.
- `scripts/docs/generate-role-matrix.ts` is a graph neighbor.

## Notes
- Strong comparison: a weak (`W/`) tag from the client never equals the strong tag this API sends.
- `setEtag` installs its `json` wrapper after the Redis cache's wrapper, so it runs first and the cache stores the tag.
- The digest uses `JSON.stringify`, which matches the wire bytes only because nothing in `src` sets Express's `json spaces`, `replacer` or `escape`.
- `writeHead` is wrapped by hand because `on-headers` is not a dependency. An `If-Match` is still honored on the way in, and only the answer loses its validators.
- The `ownTags` `WeakSet` records which responses carry an API-made tag.
