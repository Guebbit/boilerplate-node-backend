---
source: tests/cross-cutting/security-headers-conformance.test.ts
source_sha256: 65701ba9d6c88468dbf3c003fb058f28dc9d6f6377f3c57f7b41bef7928aa628
context_sha256: 7c1dd9fff15eb10f8da27042dcf71751e84f0297dbd5e188e4949a8435bcce70
generated_at: 2026-12-14T13:01:53.483468+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/security-headers-conformance.test.ts

## Purpose
Conformance test that checks the security headers set by the Express app's security middleware against the shared case list `shared/cases/security-headers.cases.yaml`. The PHP twin must answer the same cases identically. The test runs against a bare Express app that has only `installSecurity` installed. That way the headers come from the middleware alone, and no route adds or hides one.

## Key elements
- `headerCase`: a zod schema that extends `caseBase` with `header` (a non-empty string), an optional `value` (the exact expected value) and an optional `absent` flag.
- `answerHeaders()`: builds a fresh Express app, calls `installSecurity(app)`, and registers a `GET /probe` route that returns `{}`. It then requests `/probe` through supertest and resolves with the response headers.
- `describeCases('security-headers', headerCase, ...)`: runs once per case. It looks up the header by its lowercased name. If `absent === true`, it expects the header to be undefined (`toBeUndefined`). Otherwise it expects the header to equal `value` exactly (`toBe`).

## Relationships
- `src/app/security.ts`: provides `installSecurity`, the middleware under test. It is imported through the `@app/security` alias.
- `tests/support/cases.ts`: provides `caseBase` and `describeCases`, imported through the `@tests/cases` alias. They load and iterate the YAML cases and define the base fields every case shares.

## Notes
- Header names are lowercased before lookup, because Node and supertest expose response headers in lowercase.
- A case with neither `absent: true` nor a `value` compares the header against a missing `value`, so `toBe` passes only when the header is also missing.
- `answerHeaders()` builds a new app on every call, so each case is independent.
