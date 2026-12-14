---
source: src/infrastructure/http/middlewares/route-flag.ts
source_sha256: 59d284374340e9a7e87266aad31d42152bb713c8dd4c12780964707645d3ea84
context_sha256: b85ae2dafb5261cfb0d9c4baf7141e92af5ce0923ffa57d52c295a8ad1afe7a1
generated_at: 2026-12-14T07:52:53.166478+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/route-flag.ts

## Purpose
Express middleware factory that turns a route-level detail spelled in the URL (e.g. a `/hard` path suffix) into a route param. `readInput` can then read it like any other param, so two spellings of one operation (`DELETE /notes/:id/hard` and `DELETE /notes/:id?hardDelete=true`) share one controller entry point.

## Key elements
- `routeFlag(field, value = 'true')`: returns an express `RequestHandler`. When the request passes through it, it sets `request.params[field] = value` and calls `next()`. The `_response` argument is unused.

## Relationships
- `tests/unit/infrastructure/http/middlewares/route-flag.test.ts` is the unit test for this middleware.
- The file's docs say `readInput` reads the injected param, but `readInput` is not imported here. The link is by convention only.

## Notes
- It writes to `request.params`, not `request.query`. Express 5 exposes `query` through a getter that isn't writable. The path segment also genuinely is a route param.
- The value is always a string, with a default of `'true'`.
- The middleware has to run on the route whose params the controller reads. It does no validation and never short-circuits.
