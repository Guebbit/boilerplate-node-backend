---
source: tests/support/api.ts
source_sha256: 81d1a574840d5fa68352c4a1821ec21423b22144c054d49b43a451d3fa10d751
context_sha256: c48294e6dbb63013913740ff39b3ae1128d5ace97c829e1f5bfd451a94645700
generated_at: 2026-12-25T00:50:12.187345+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/api.ts

## Purpose
Gives tests a bare supertest client for the fully mounted express app, with no module-specific helpers attached. It builds the app once with `createApp()`, which starts no server, no Mongo connection, no Redis and no queue. It is kept separate from `http.ts` so a test that needs only the app still works when a build omits the modules `http.ts` imports.

## Key elements
- `api()`: returns a fresh `supertest` agent (`request(app)`) bound to the shared app, for one request.
- Module-level `const { app } = createApp()`: one app instance, shared by every test in the process. It is not exported.

## Relationships
- `src/app.ts`: supplies `createApp()`, which this file calls at import time to get the app.
- Contract tests under `src/modules/account/tests/contract/` (`account-view`, `api`, `code-delivery`, `lifecycle`, `login-paths`, `oauth`, `reauth`, `session-view`, `two-factor`) and the integration tests (`auth-events`, `auth-hardening`, `auth-races`) sit in its dependency neighborhood. They are the likely consumers of `api()` for making HTTP requests.
- `src/modules/account/tests/contract/support.ts` and `src/modules/account/tests/factories.ts` are test-support neighbors in the same graph area. The file content shows no direct interaction with them.

## Notes
- Because `createApp()` runs once at module load, all importers in the same process share one app instance. Tests should not assume per-test app state.
- The `api` export is a function, so call it as `api().get(...)`. Each call gives a new agent, so no state such as cookies carries over between calls.
