---
source: src/infrastructure/http/preconditions.ts
source_sha256: 619d9dbdc0056f3dd4a9cf85100d638db48a2cf5291bd12f092e0583c7cf7a22
context_sha256: 8c03ca72dccbf8b833458f835d0b82fe97e7d9e73c3e075b6e60d2195abcec71
generated_at: 2026-12-14T10:44:26.006417+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/preconditions.ts

## Purpose
The HTTP half of conditional writes (RFC 9110 §13.1.1). It reads `If-Match` off a write request, opens the precondition scope that the repository checks, and puts the `ETag` on responses. The version itself and the check live in `src/infrastructure/persistence/versioning.ts`. This file knows nothing about row shape.

## Key elements
- `preconditionOf(request, id)`: parses `If-Match` into a `Precondition` for one row.
  - It returns `undefined` when no header is sent, which means the write is unconditional.
  - `*` becomes `etags: 'any'`.
  - Otherwise it returns the list of tags, with any `W/` prefix kept.
  - A malformed header yields an empty tag list, so nothing matches and the write is refused with 412.
- `withIfMatch(request, id, work)`: runs `work` inside `runWithPrecondition(preconditionOf(...))`.
- `setEtag(response, row)`: wraps the response's `json` method so that, when it runs, it sets `ETag` to `etagOf(version, digestOf(body))`.
  - The tag has the form `"<editRevision>.<digest of body>"`.
  - The digest is the first 16 characters of a base64url sha256 of `JSON.stringify(body)`.
  - It does nothing if `versionOf(row)` is `undefined`.
- `keepEtag(response)`: marks a response's `ETag` as one this API made. It is also used for idempotent replays that put back the stored tag.
- `answerAsResource(response, row, uri)`: calls `setEtag` and, for non-GET/HEAD requests, sets `Content-Location` to `uri`. Unversioned rows are answered untagged.
- `dropUnownedValidators`: an Express `RequestHandler` that wraps `writeHead` on non-GET/HEAD requests.
  - It removes `ETag` from any response not marked as owned.
  - It always removes `ETag` and `Last-Modified` from PUT answers.

## Relationships
- Depends on `src/infrastructure/persistence/versioning.ts` for `etagOf`, `versionOf`, `runWithPrecondition` and the `Precondition` type.
- The neighbor files include the create/update/delete/restore controller factories in `src/infrastructure/surfaces/`, the account and locales controllers, and `idempotency.ts`. They sit on the HTTP side of conditional writes, so they are the natural users of `withIfMatch`, `setEtag`, `answerAsResource` and `keepEtag`. The file content itself shows only the exports, not which neighbor calls which.
- The idempotency middleware's replay path is the case the `keepEtag` doc comment names. A replay puts back the tag the first answer stored.
- `dropUnownedValidators` is a middleware, so it is presumably mounted in the app setup (possibly `src/app/security.ts`). The file does not say where.

## Notes
- For reads, `If-None-Match` compares the whole tag, so a body change (price, language, the caller's `actions`) changes the digest and prevents stale 304s. A write's `If-Match` compares only the edit-revision part, as handled in `versioning.ts`.
- The `setEtag` wrapper is installed after the Redis cache's wrapper, so it runs first and the cache stores the tag.
- The digest assumes `JSON.stringify` matches Express's wire bytes. This holds because nothing in `src` sets `json spaces`, `replacer` or `escape`.
- `ownTags` is a `WeakSet<Response>`. Any `ETag` on a write that was not marked via `setEtag` or `keepEtag` is treated as Express's byte-hash and dropped.
- The `writeHead` wrapper is hand-written because `on-headers` is not a dependency.
- An `If-Match` on a PUT is still honoured on the way in. Only the answer loses its validators.
