---
source: tests/cross-cutting/stale-bearer-on-open-operations.test.ts
generated_at: 2026-12-14T13:02:28.059208+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/stale-bearer-on-open-operations.test.ts

## Purpose
A cross-cutting test that checks one rule. A bearer token that names no live session gets a 401 `invalid_token` challenge on operations that can accept a sign-in (`getAuth`). It must never get that challenge on operations whose contract declares `security: []`, such as the config read. A client holding a stale token must still be answered there.

## Key elements
- `SpecDocument`: the slice of the parsed spec the file reads, `paths` mapped to verb mapped to `{ security? }`.
- `METHODS`: the HTTP verbs checked (`get`, `post`, `put`, `patch`, `delete`).
- `STALE_BEARER`: `Bearer stale.bearer.token`, which is neither a JWT nor an `sk_` key.
- `INVALID_TOKEN`: the `www-authenticate` value `Bearer error="invalid_token"`.
- `spec`: `openapi.yaml` at the repo root, read and parsed with `yaml`.
- `openOperations`: every operation whose `security` is an empty array. `{param}` segments are replaced with a 24-character `000…0` placeholder so a real URL can be built.
- Test cases:
  - Sanity check: `openOperations` is non-empty and includes `/config`.
  - `it.each` over every open operation: send the stale bearer, and the `www-authenticate` header must not equal `INVALID_TOKEN`.
  - Canary: `GET /notes` with the same bearer must return 401 with the `invalid_token` challenge.

## Relationships
- `tests/support/http.ts` supplies `api()`, the request helper used to send requests through the real mounted chain.
- `tests/support/setup-test-db.ts` supplies `setupTestDb()`, which is called at module load to prepare the test database.
- `tests/support/paths.ts` supplies `REPO_ROOT`, used to locate `openapi.yaml`.
- `tests/support/api.ts` is listed as a graph neighbor, but this file doesn't import it directly.

## Notes
- The exempt set comes from the spec, not a hardcoded list. A newly declared `security: []` operation is covered automatically.
- Open operations are sent `{}` as a body unless the method is `get`.
- The assertion only requires that the header isn't the `invalid_token` challenge. It doesn't check status codes for open operations.
- The two guard tests stop the suite from passing vacuously. One catches an empty or unparsed spec. The other, the canary, catches a bearer that was never actually stale.
- The file's header comment references `docs/understand/security.md#where-token-verification-happens` for the design background.
