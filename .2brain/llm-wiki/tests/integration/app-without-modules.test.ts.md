---
source: tests/integration/app-without-modules.test.ts
source_sha256: 00a297eee4c057c478037b615e7841cbec22d5311c39b9a6ccd2bdc1d62d72af
context_sha256: 70ca8c9ab23c785f34f4a15e900802abe1bc40aa55e0b776a24eaeab9c3ee715
generated_at: 2026-12-14T13:06:09.075237+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/app-without-modules.test.ts

## Purpose
Integration test proving the application boots and serves on its own with an empty module registry: only the kernel, infrastructure and app tier. It checks that the probes, `GET /config`, and the public ping work. It also checks that every path a module would have served returns a plain 404 rather than a crash or a 405. The registry (`src/modules`) is mocked instead of modules being deleted, so the same file runs in the full build and in a build with every module removed.

## Key elements
- `jest.mock('../../src/modules', ...)`: replaces the registry with `enabledModules: []`, an empty `servedModuleNames` set, and `enabledModuleDirectories: () => []`.
- `setupTestDb()`: supplies the in-memory database that `/readyz` needs for its live-connection check.
- `const { app } = createApp()`: the app, built once with the empty registry.
- `Verb` type and `pathOf(pattern)`: local helpers. `pathOf` turns a contract route's regex matcher into a concrete path by replacing `([^/]+)` with `x`. `Verb` is declared locally so the test never imports from a module sweep.
- `describe('an app with no module')`: `beforeAll` calls `markServerListening()`. The tests cover:
  - `/livez` and `/readyz` return 200.
  - `GET /` returns `{ status: 'ok' }` with an `x-request-id` header.
  - `GET /config` contains only `supportEmail` and has `cache-control: public, max-age=60`.
  - `/config` still returns 200 when sent a junk bearer and cookie.
  - Every `OPERATION_ROUTES` entry with a non-null `module` returns 404.
  - An unknown path returns a `problem+json` 404.
- `describe('the kernel's session port with no resolver installed')`:
  - `resolveBearer`, `resolveCookie` and `watchCookie` resolve to `{ miss: 'malformed' }` instead of throwing.
  - `cookieAuthenticatesRequests()` is `false`.
  - `clearDeadSessionCookie` does not call `clearCookie`.

## Relationships
- `src/app.ts`: provides `createApp`, which builds the app under test.
- `src/infrastructure/runtime/readiness.ts`: `markServerListening` flips readiness so `/readyz` can return 200.
- `src/kernel/authentication.ts`: the session-port functions (`resolveBearer`, `resolveCookie`, `watchCookie`, `clearDeadSessionCookie`, `cookieAuthenticatesRequests`) are tested directly with no resolver installed.
- `tests/support/setup-test-db.ts`: `setupTestDb` provides the in-memory DB (imported as `@tests/setup-test-db`).
- `tests/support/stub.ts`: `asStub` builds the fake `Response` for the cookie-clearing test (imported as `@tests/stub`).
- `@api/operation-routes` (`OPERATION_ROUTES`) is the contract route list used to derive the module paths to probe. It is not in the listed neighbors.

## Notes
- Each module route is requested with its first declared method, lower-cased to a supertest method name.
- The 404 test collects every non-404 status and expects an empty list, so a failure shows which paths leaked.
- The file must not import anything that reaches modules, or it would break in a build with none.
- Linked doc: `docs/understand/modules.md#adding-and-removing-a-domain`.
