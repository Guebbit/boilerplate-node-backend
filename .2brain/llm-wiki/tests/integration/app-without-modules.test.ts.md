---
source: tests/integration/app-without-modules.test.ts
source_sha256: 00a297eee4c057c478037b615e7841cbec22d5311c39b9a6ccd2bdc1d62d72af
context_sha256: 70ca8c9ab23c785f34f4a15e900802abe1bc40aa55e0b776a24eaeab9c3ee715
generated_at: 2026-12-14T08:35:48.359036+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/app-without-modules.test.ts

## Purpose
Integration test proving the application boots and serves on its own with an empty module registry: only the kernel, infrastructure and app tier. It checks that probes, `GET /config`, and a guest request work, and that every path a module would normally serve returns a plain 404 (not a crash or 405). It mocks the registry rather than deleting modules, so the same file runs unchanged in a full build and in a build with all modules removed.

## Key elements
- `jest.mock('../../src/modules', ...)`: replaces the registry with `enabledModules: []`, an empty `servedModuleNames` set, and `enabledModuleDirectories: () => []`.
- `setupTestDb()`: provides the in-memory database that `/readyz` needs.
- `const { app } = createApp()`: the app built once with the empty registry.
- `Verb` type: local union of HTTP verbs, deliberately not imported from a module sweep so the test stays module-free.
- `pathOf(pattern)`: turns a route's generated regex into a concrete request path (each `([^/]+)` becomes `x`).
- `describe('an app with no module')`: calls `markServerListening()` in `beforeAll`, then tests:
  - `/livez` and `/readyz` return 200.
  - `GET /` returns `{ status: 'ok' }` with an `x-request-id` header.
  - `GET /config` returns only the `supportEmail` key with `cache-control: public, max-age=60`.
  - `GET /config` still returns 200 when sent a bogus bearer and cookie.
  - Every `OPERATION_ROUTES` entry with a non-null `module` returns 404.
  - An unknown path returns a `problem+json` 404.
- `describe('the kernel’s session port with no resolver installed')`: checks that:
  - `resolveBearer`, `resolveCookie` and `watchCookie` resolve to `{ miss: 'malformed' }`.
  - `cookieAuthenticatesRequests()` is `false`.
  - `clearDeadSessionCookie` does not call `clearCookie`.

## Relationships
- `src/app.ts`: provides `createApp`, the unit under test.
- `src/infrastructure/runtime/readiness.ts`: `markServerListening` is called so `/readyz` can report ready.
- `src/kernel/authentication.ts`: the session-port functions (`resolveBearer`, `resolveCookie`, `watchCookie`, `clearDeadSessionCookie`, `cookieAuthenticatesRequests`) are tested directly for their no-resolver behavior.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb` for the in-memory DB.
- `tests/support/stub.ts`: supplies `asStub`, used to fake an Express `Response` with a `clearCookie` mock.
- Also uses `OPERATION_ROUTES` from `@api/operation-routes` to enumerate module-owned routes, and mocks `src/modules`.

## Notes
- Only the first declared method of each route is exercised in the 404 sweep.
- The 404 sweep depends on the contract's `module` field being non-null for module routes; if none exist (a build with no modules) the sweep is trivially empty.
- `Verb` is intentionally duplicated locally to avoid importing anything that reaches modules.
- Reference doc: `docs/understand/modules.md#adding-and-removing-a-domain`.
