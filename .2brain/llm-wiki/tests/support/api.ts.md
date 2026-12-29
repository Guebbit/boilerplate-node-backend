---
source: tests/support/api.ts
source_sha256: 81d1a574840d5fa68352c4a1821ec21423b22144c054d49b43a451d3fa10d751
context_sha256: 9f0c9a42f30d0dd3555587f8635f05564e91af0789f94f0969cfd552fb0bd78b
generated_at: 2026-12-29T06:42:20.480801+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/api.ts

## Purpose
Gives tests a bare supertest client for the app, with no module-specific helpers attached. It calls `createApp()` once at module load and exposes a function that starts a request against that instance. It is kept separate from `http.ts` so a test that needs only the app still works in a build that omits the modules `http.ts` imports.

## Key elements
- `api()` — returns a fresh `supertest` agent (`request(app)`) bound to the shared app, for one request.
- Module-level `app` (not exported) — the result of `createApp()`. Every test in the same process shares this one instance.

## Relationships
- `src/app.ts` — supplies `createApp()`, which builds the fully mounted express app synchronously. It starts no server, Mongo connection, Redis or queue.
- The account module's contract tests (`account-view`, `api`, `code-delivery`, `lifecycle`, `login-paths`, `oauth`, `reauth`, `session-view`, `two-factor`) and the integration tests (`auth-events`, `auth-hardening`) sit next to this file in the dependency graph. They are the likely consumers of the `api()` client. `contract/support.ts`, `factories.ts` and `federated.ts` are also graph neighbors. The file's content shows no direct interaction with any of them.

## Notes
- The app is created at import time, so importing this file builds the app once per process. Tests share its state.
- `api()` takes no arguments. Callers chain the HTTP method and path onto the returned agent.
