---
source: tests/unit/infrastructure/http/middlewares/origin.test.ts
source_sha256: 289635882bdabee0e07844159737ef2196218f7fdf945e2f4178bd62d801db36
context_sha256: 12bbcc7ff20f0813a4c645d969d679cf8dd06b8c4668a358a9e9f3d8f00083c9
generated_at: 2026-12-14T13:48:20.938657+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/origin.test.ts

## Purpose
Unit tests for the `requireAllowedOrigin` Express middleware. They pin its contract: a request with a foreign `Origin` is refused with 403 before anything else runs, while a request with an allowed `Origin`, or with no `Origin` header at all (curl, health checks, same-origin navigation), passes through. They also pin the audit record a refusal leaves behind.

## Key elements
- **`run(origin)`**: test helper. It builds a stubbed `Request` (`Origin` header, path `/account/refresh`, method `POST`) and a stubbed `Response`. It calls the middleware and returns `{ next, response }` so tests can inspect what happened.
- **Module mocks**:
  - `@infrastructure/observability/audit` is mocked with the real module spread in and only `recordAudit` replaced by `jest.fn()`. Real exports such as `coreAuditActions` stay intact.
  - `@infrastructure/http/request` is mocked so that `callerContextOf` returns `{ requestId: 'request-1' }`.
- **`beforeEach`**: clears the `recordAudit` mock and sets `NODE_CORS_ORIGIN` to `https://app.example,https://admin.example`.
- **Test cases**:
  - Both listed origins call `next` once.
  - A missing `Origin` calls `next` once.
  - `https://evil.example`, `https://app.example.evil.example`, `http://app.example` and `'null'` each return 403 and never call `next`. These cover a foreign host, a look-alike suffix, a scheme mismatch and the literal `null` origin.
  - A refusal calls `recordAudit` with `action: coreAuditActions.SECURITY_FORBIDDEN` and `outcome: 'failure'`. Its metadata is `{ reason: 'foreign_origin', origin, route, method }`. A pass records nothing.
  - A 500-character attacker-supplied origin is logged truncated to 200 characters.
  - With `NODE_CORS_ORIGIN` unset, `http://localhost:8080` is allowed and `http://localhost:9999` is refused.

## Relationships
- **`src/infrastructure/http/middlewares/origin.ts`**: the unit under test (`requireAllowedOrigin`).
- **`src/infrastructure/observability/audit.ts`**: supplies `recordAudit`, which is mocked, and `coreAuditActions`, which is used as the real value in assertions.
- **`tests/support/environment.ts`**: `setEnvironment` sets `NODE_CORS_ORIGIN` per test.
- **`tests/support/stub.ts`**: `asStub` casts the partial `Request`, `Response` and `NextFunction` objects to their Express types.

## Notes
- The allowed origins come from the comma-separated `NODE_CORS_ORIGIN` env var. The test assumes `setEnvironment` is called before each `run`. When the variable is unset, the middleware falls back to a developer default that allows `http://localhost:8080`.
- Origin matching is exact on scheme, host and port, as the look-alike and `http://` cases show.
- Only the audit sink is mocked, so the suite owns the assertion on what a refusal records.
