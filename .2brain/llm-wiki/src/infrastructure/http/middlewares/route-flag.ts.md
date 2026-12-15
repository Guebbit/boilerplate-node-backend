---
source: src/infrastructure/http/middlewares/route-flag.ts
source_sha256: 59d284374340e9a7e87266aad31d42152bb713c8dd4c12780964707645d3ea84
context_sha256: 4b65352f627b69cb507b3f28f64811de2c0b7c3917f95b73094ecc0a1775a2d5
generated_at: 2026-12-14T10:43:42.517373+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/route-flag.ts

## Purpose
Provides an Express middleware factory that turns a route-level detail in the URL (for example a `/hard` path suffix) into a route param. The controller's `readInput` can then read it like any other param. This lets two spellings of one operation (`DELETE /notes/:id/hard` and `DELETE /notes/:id?hardDelete=true`) share a single controller entry point.

## Key elements
- `routeFlag(field, value = 'true')`: returns a `RequestHandler`. On each request it sets `request.params[field] = value` and calls `next()`. `value` defaults to the string `'true'`.

## Relationships
- `src/modules/users/routes.ts`: a route module, and the kind of place this middleware is meant to be mounted. The graph links the two files, but the file itself shows no usage.
- `tests/unit/infrastructure/http/middlewares/route-flag.test.ts`: unit tests for this middleware.

## Notes
- It writes to `request.params`, not `request.query`. Express 5 exposes `query` through a getter that isn't writable, and the path segment really is a route param.
- The value is always a string. The default `'true'` matches what a query-string flag would deliver.
- The flag is set only when the middleware runs, so it has to be mounted on the specific route (or suffix route) that should carry the flag.
