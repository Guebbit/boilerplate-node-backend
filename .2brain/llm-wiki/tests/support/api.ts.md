---
source: tests/support/api.ts
source_sha256: 5e7c56256b67c6c044fe0d79469209a65c23b7277b0b49b9c3697b593497bf52
context_sha256: 870d53a0369489c6b5dc881165c66a481dc2dce59e984ab37bffb20ccca41753
generated_at: 2026-12-14T08:45:17.854758+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/api.ts

## Purpose
Provides test helpers that expose the Express app as a client sees it, via supertest, with no module-specific helpers attached. It is kept separate from `http.ts` so a test that only needs the app still works in a build that omits the modules `http.ts` imports.

## Key elements
- `app` (module-private): built once at import time with `createApp()` and shared by every test in the process. `createApp()` builds the fully mounted app synchronously and starts no server, Mongo connection, Redis or queue.
- `api()`: returns a fresh supertest agent against the shared app, for one request.
- `apiWithEnv(env)`: builds a NEW app with the given environment overrides (`AppOptions['env']`, where `undefined` unsets a variable) and returns a supertest agent over it. It is meant for tests about boot-time environment decisions such as `NODE_ADMIN_KEY`.

## Relationships
- Imports `createApp` and the `AppOptions` type from `src/app.ts`.
- Sibling of `tests/support/http.ts`, which takes on the module-specific helpers. This file deliberately avoids depending on it.
- The graph lists these as related files: `tests/contract/system.test.ts`, `tests/integration/app-health.test.ts`, `cors.test.ts`, `mongo-down-fails-fast.test.ts`, `security-middleware.test.ts`, `trust-proxy-warning.test.ts`, `src/modules/admin-key/tests/integration/admin-key.test.ts` and `src/modules/notes/tests/contract/api.contract.test.ts`. They are the tests that exercise the app through these helpers.

## Notes
- `apiWithEnv` is process-wide, like the config slices: the last app built wins. Tests that call it can affect others in the same process.
- `api()` uses the app built at import time, so it does not see environment overrides passed to `apiWithEnv`.
