---
source: tests/integration/create-app-extension.test.ts
source_sha256: cf61e8650853881f2013f9e06dd40cbe2b195377f477e88322eec1ede3c15c31
context_sha256: d47e9b03c71bf538dba227c1d621e7a6b76af48d394c987de185a3779af14995
generated_at: 2026-12-14T13:07:36.216535+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/create-app-extension.test.ts

## Purpose
Integration tests for the `extension` option of `createApp` from `src/app.ts`. The option lets a process mount extra routes before the 404 catch-all. The file's header comment says the demo profile's control surface is the only user. It also says the property that matters for production is that an app built without an extension carries nothing extra.

## Key elements
- `describe('createApp({ extension })')` is the single suite.
- Test "mounts the extension's routes ahead of the 404 catch-all":
  - It calls `createApp` with an `extension` whose `install(extended)` registers `GET /__extension`, returning `{ mounted: true }`.
  - It requests that route with supertest and expects status 200 and body `{ mounted: true }`.
- Test "mounts nothing when no extension is passed":
  - It calls `createApp()` with no arguments.
  - It requests `GET /__extension` and expects 404.

## Relationships
- It imports `createApp` from `src/app.ts` and uses the `app` it returns.
- It relies on `createApp` accepting an `extension` object with an `install(app)` callback.
- It drives the app through `supertest`'s `request(app)`, so no server needs to listen.

## Notes
- The header comment mentions an `afterBoot` step between boot and listening, described as the demo's first scenario build. This file does not test it.
- `/__extension` is a probe route that exists only in this test. It is not a real application route.
