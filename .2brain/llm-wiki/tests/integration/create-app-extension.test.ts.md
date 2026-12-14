---
source: tests/integration/create-app-extension.test.ts
source_sha256: cf61e8650853881f2013f9e06dd40cbe2b195377f477e88322eec1ede3c15c31
context_sha256: d47e9b03c71bf538dba227c1d621e7a6b76af48d394c987de185a3779af14995
generated_at: 2026-12-14T08:36:53.330079+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/create-app-extension.test.ts

## Purpose
Integration tests for the `extension` option of `createApp`. The option lets a process add extra routes that are mounted before the 404 catch-all. The demo profile's control surface is the only user. The file also guards the production-relevant opposite case: an app built without an extension carries nothing extra.

## Key elements
- `describe('createApp({ extension })')` is the single test suite.
- Test "mounts the extension's routes ahead of the 404 catch-all":
  - Passes an `extension` whose `install(extended)` registers `GET /__extension`, which returns `{ mounted: true }`.
  - Requests the route through `supertest` and expects status 200 and body `{ mounted: true }`.
- Test "mounts nothing when no extension is passed":
  - Calls `createApp()` with no arguments.
  - Expects `GET /__extension` to return 404.

## Relationships
- Imports `createApp` from `src/app.ts` and uses the `{ app }` it returns.
- It relies on `createApp` accepting `extension: { install(app) }` and calling `install` with the Express-style app before the 404 handler is added.
- It drives `app` over HTTP using `supertest`, with no running server.

## Notes
- The header comment says `afterBoot`, the step between boot and listening, is the demo's first scenario build. This file does not test it.
- The route path `/__extension` is a test-only fixture.
