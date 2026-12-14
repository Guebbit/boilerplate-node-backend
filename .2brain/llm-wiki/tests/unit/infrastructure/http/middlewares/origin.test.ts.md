---
source: tests/unit/infrastructure/http/middlewares/origin.test.ts
source_sha256: 289635882bdabee0e07844159737ef2196218f7fdf945e2f4178bd62d801db36
context_sha256: 12bbcc7ff20f0813a4c645d969d679cf8dd06b8c4668a358a9e9f3d8f00083c9
generated_at: 2026-12-14T09:05:39.070007+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/origin.test.ts

## Purpose
Unit tests for the `requireAllowedOrigin` Express middleware. They pin that a request naming a foreign `Origin` is refused with 403 before anything else runs. A request naming an allowed origin, or sending no `Origin` header at all (curl, health checks, same-origin navigation), passes through to `next`.

## Key elements
- `run(origin)`: test helper. It builds stub `Request` and `Response` objects, invokes the guard, and returns `{ next, response }` for assertions.
  - The request is `POST /account/refresh`, and `get('Origin')` returns the supplied value.
  - The response stubs `status`, `json`, `setHeader`, `getHeader` and `removeHeader`.
- `jest.mock` of the audit module: keeps the real exports but replaces `recordAudit` with a mock, so the suite can check what a refusal records.
- `jest.mock` of `@infrastructure/http/request`: `callerContextOf` returns `{ requestId: 'request-1' }`.
- `beforeEach`: clears the `recordAudit` mock and sets `NODE_CORS_ORIGIN` to `https://app.example,https://admin.example`.
- Test cases in `describe('requireAllowedOrigin')`:
  - Allowed origins (`https://app.example`, `https://admin.example`) call `next` once.
  - A missing `Origin` calls `next` once.
  - Refused origins call `response.status(403)` and never call `next`. They are `https://evil.example`, the lookalike `https://app.example.evil.example`, `http://app.example` (scheme mismatch) and the literal string `'null'`.
  - A refusal calls `recordAudit` with `coreAuditActions.SECURITY_FORBIDDEN`, outcome `failure`, and metadata `{ reason: 'foreign_origin', origin, route, method }`. A pass records no audit.
  - The logged `origin` is truncated to 200 characters when the attacker-supplied value is 500+ characters.
  - With `NODE_CORS_ORIGIN` unset, `http://localhost:8080` is allowed and `http://localhost:9999` is refused. The test names this the "developer default".

## Relationships
- `src/infrastructure/http/middlewares/origin.ts`: the unit under test (`requireAllowedOrigin`).
- `src/infrastructure/observability/audit.ts`: supplies `recordAudit` (mocked) and `coreAuditActions` (real, kept via `requireActual`).
- `tests/support/environment.ts`: `setEnvironment` sets `NODE_CORS_ORIGIN` for each test.
- `tests/support/stub.ts`: `asStub` casts the partial request, response and `next` objects to their Express types.

## Notes
- Only the audit sink is replaced. The rest of the audit module stays real.
- The `Origin` comparison is exact: a subdomain-style lookalike, a different scheme and a different port are all refused.
- The default `localhost:8080` value is not defined in this file. It is only inferred from the behavior the test observes.
