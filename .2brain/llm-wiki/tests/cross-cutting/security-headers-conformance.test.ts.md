---
source: tests/cross-cutting/security-headers-conformance.test.ts
source_sha256: 65701ba9d6c88468dbf3c003fb058f28dc9d6f6377f3c57f7b41bef7928aa628
context_sha256: 7c1dd9fff15eb10f8da27042dcf71751e84f0297dbd5e188e4949a8435bcce70
generated_at: 2026-12-14T08:33:15.575024+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/security-headers-conformance.test.ts

## Purpose
Conformance test that checks the security headers set by `installSecurity` against the shared case list `shared/cases/security-headers.cases.yaml`. That list is also what the PHP twin's headers must match. The middleware runs on a bare Express app, so every header seen comes from the middleware itself and no route adds or hides one.

## Key elements
- `headerCase`: a zod schema that extends `caseBase` with `header` (a non-empty string), an optional `value` (the exact expected value) and an optional `absent` flag.
- `answerHeaders()`: builds a fresh Express app, calls `installSecurity(app)`, and adds a `GET /probe` route that returns `{}` as JSON. It requests `/probe` through supertest and resolves with the response headers.
- `describeCases('security-headers', headerCase, ...)`: registers one test per case. Each test fetches the headers, looks up `one.header.toLowerCase()`, and then:
  - if `absent === true`, asserts with `toBeUndefined()` that the header is missing;
  - otherwise asserts with `toBe(one.value)` that it equals the expected value exactly.

## Relationships
- `src/app/security.ts`: provides `installSecurity` (imported as `@app/security`), the middleware under test.
- `tests/support/cases.ts`: provides `caseBase` and `describeCases` (imported as `@tests/cases`), which load and register the YAML cases under the `security-headers` name.

## Notes
- Header names are lowercased for lookup because Node and supertest expose response header keys in lowercase.
- A case with neither `absent: true` nor a `value` is compared with `toBe(one.value)`, where `one.value` is not set, so it passes only if the header is missing.
- The app is rebuilt for every case, so cases do not share state.
