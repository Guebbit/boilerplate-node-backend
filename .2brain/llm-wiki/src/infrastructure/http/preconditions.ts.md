---
source: src/infrastructure/http/preconditions.ts
source_sha256: 619d9dbdc0056f3dd4a9cf85100d638db48a2cf5291bd12f092e0583c7cf7a22
context_sha256: d79d44d2c604616dc5e32c44af9562e2b4452c92d87ecaa3b8038b4f7f365721
generated_at: 2026-12-29T06:07:11.117658+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/preconditions.ts

## Purpose
The HTTP half of conditional writes (RFC 9110 §13.1.1). It reads `If-Match` from a write request, opens the precondition scope that the repository checks, and sets the `ETag` on responses. The version value and the actual check live in `src/infrastructure/persistence/versioning.ts`. This file knows nothing about row shape.

## Key elements
- **`preconditionOf(request, id)`** parses `If-Match` into a `Precondition` for one row.
  - It returns `undefined` when the header is absent, so the write is unconditional.
  - `*` becomes `'any'`.
  - A valid list becomes its tags, with any `W/` prefix kept.
  - A malformed header becomes an empty tag list, so nothing matches and the write is refused with 412.
- **`withIfMatch(request, id, work)`** runs a module's write inside `runWithPrecondition(preconditionOf(...), work)`.
- **`setEtag(response, row)`** stamps `ETag` as `"<editRevision>.<digest of body>"`.
  - It does nothing if the row has no version.
  - It wraps `response.json` so the header is set once the body is known.
  - The digest is the first 16 characters of the base64url sha256 of `JSON.stringify(body)`.
  - Express then keeps this tag and answers `If-None-Match` itself.
- **`keepEtag(response)`** marks a response's `ETag` as this API's own. It is for tags set outside `setEtag`, such as an idempotent replay restoring the stored tag.
- **`answerAsResource(response, row, uri)`** answers a write with the row's tag.
  - It also sets `Content-Location` for non-GET/HEAD requests.
  - It does nothing for rows with no version.
- **`dropUnownedValidators`** is a `RequestHandler` that wraps `response.writeHead` for non-GET/HEAD requests.
  - For PUT, it removes `ETag` and `Last-Modified`.
  - For other writes, it removes `ETag` unless the response was marked by `setEtag` or `keepEtag`.

## Relationships
- Depends on `src/infrastructure/persistence/versioning.ts` for `runWithPrecondition`, `versionOf`, `etagOf` and the `Precondition` type.
- The neighbor list includes the surface controllers (`create-item`, `create-update`, `create-delete`, `create-restore`) and module controllers (account, locales). These presumably call `withIfMatch`, `setEtag` or `answerAsResource`, but their code isn't shown here.
- `src/app/security.ts` is a neighbor, but the file content doesn't show how they interact.
- `src/infrastructure/http/middlewares/idempotency.ts` is a neighbor. `keepEtag` is documented as serving idempotent replays that put back the first answer's tag.

## Notes
- On reads, `If-None-Match` is compared against the whole tag, so the digest changes whenever the body changes. A write's `If-Match` compares only the edit-revision part (see `versioning.ts`).
- The `setEtag` wrapper is installed after the Redis cache's wrapper, so it runs first and the cache stores the tag.
- The digest uses `JSON.stringify`. This matches the wire bytes only because nothing in `src` sets Express's `json spaces`, `replacer` or `escape`.
- `dropUnownedValidators` hand-wraps `writeHead` because `on-headers` is not a dependency. `If-Match` is still honored on the way in. Only the answer loses its validators.
