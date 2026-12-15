---
source: tests/support/api.ts
source_sha256: 81d1a574840d5fa68352c4a1821ec21423b22144c054d49b43a451d3fa10d751
context_sha256: 797576f05f2299cefa2a44b8b92530670d80edb1b6bf7d17fd2d4c171056ef0e
generated_at: 2026-12-14T13:22:53.286753+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/api.ts

## Purpose
Provides a bare supertest client for the fully mounted express app. It's meant for tests that need only the app, with no module-specific helpers. It is kept separate from `http.ts`, so a test that needs only the app still works in a build that omits the modules `http.ts` imports.

## Key elements
- `api()`: returns a fresh `supertest` agent (`request(app)`) bound to the shared app, for one request.
- Module-level `const { app } = createApp()`: builds the app once at import time. Every test in the same process shares this instance.

## Relationships
- `src/app.ts`: `createApp()` is imported from here. Per the file's docblock, it builds the mounted express app synchronously and starts no server, Mongo connection, Redis or queue.
- The account module's contract tests (`account-view`, `api`, `code-delivery`, `lifecycle`, `login-paths`, `oauth`, `reauth`, `session-view`, `two-factor`), the contract `support.ts`, and the integration tests (`auth-events`, `auth-hardening`, `auth-races`, `cookie-hardening`) are graph neighbors. They are presumably the consumers of `api()`, but the file content doesn't show which of them import it or how.

## Notes
- No server is listening. Requests go straight to the express app through supertest.
- Because `app` is created once per process at import, any state held by the app is shared across tests in that process.
