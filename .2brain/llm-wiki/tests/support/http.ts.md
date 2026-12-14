---
source: tests/support/http.ts
source_sha256: ecaa0bea2884568db652c99ff2828245a258961cefa58cde904215de0aeba272
context_sha256: 97ba76eb65a839beea85ecf86273f026f9fa9c5b64aa4b8c97217db706fea103
generated_at: 2026-12-14T08:48:24.094365+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/http.ts

## Purpose
HTTP-level test harness. It drives the fully mounted express app the way a client does (routing, middleware, auth, serialization, error handler), which is the only layer where a response can be compared to `openapi.yaml`. It supplies a supertest agent plus "sign-in" helpers for the admin-key deployment, where there are no accounts to create.

## Key elements
- `ADMIN_KEY` – the admin key every test app runs with (`'ab'.repeat(32)`, 32 bytes as hex, the shortest accepted).
- `ADMIN_USER_ID` – the fixed id the key's holder signs in as, defined by `admin-key`.
- `api()` – returns a fresh supertest agent from `apiWithEnv({ NODE_ADMIN_KEY: ADMIN_KEY })`. It is built per call because a test's reset clears the config slices that hold the key.
- `authenticateAs(_role = 'admin')` – resolves to `{ user: { id }, token, bearer }` for the key's holder. `bearer` is a ready-to-use `Authorization` header value.
- `authenticateAsRole(role)` – `admin` delegates to `authenticateAs`. Any other role returns a `role:<name>` bearer with a deterministic user id for that role.
- `beforeEach` / `afterEach` hooks – registered at import time. They install and restore a `jest.spyOn` on `adminKeyResolver.fromBearer`.
- Internal helpers:
  - `roleUserId` – the first 24 hex chars of sha256 of `persona:<role>`, i.e. an ObjectId-shaped id.
  - `roleContext` – builds an `AuthContext` from `asRole(...)` with `tenantId: DEPLOYMENT_TENANT_ID`.

## Relationships
- `src/modules/admin-key/resolver.ts`: exports `adminKeyResolver`, whose identity step is spied on. `role:*` tokens resolve to a role context, and every other token goes to the real implementation, captured at load.
- `src/kernel/access/tenant.ts`: supplies `DEPLOYMENT_TENANT_ID` for role callers.
- `src/types/auth-context.ts` / `src/types/index.ts`: provide the `AuthContext` type (imported via `@types`).
- `./callers` (`asRole`) and `./api` (`apiWithEnv`): provide the role context and the app builder.
- Consumers: the contract tests (authorization, config, etag, idempotency, request, unknown-query-params, write-methods, operator), the stale-bearer cross-cutting test and the fuzz suites. They use `api()` and the `authenticate*` helpers.

## Notes
- Only identity is faked. `getAuth`, `isAuth`, `requirePermission` and the ability check run for real.
- The spy is restored after every test, but only that spy: a file's own mocks stay.
- Each role gets a distinct id, so two roles count as two callers. Idempotency keys are scoped by `caller.id`, and notes store their owner as an ObjectId.
- `createApp()` starts no server, Mongo, Redis or queue. The database comes from `setupTestDb()` (in-memory Mongo). Redis is optional because a cache failure is treated as a miss.
- Importing this file registers the global hooks as a side effect.
