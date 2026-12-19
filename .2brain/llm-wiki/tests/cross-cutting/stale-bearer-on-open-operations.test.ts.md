---
source: tests/cross-cutting/stale-bearer-on-open-operations.test.ts
generated_at: 2026-12-19T06:29:58.750140+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/stale-bearer-on-open-operations.test.ts

## Purpose
A cross-cutting test that checks a stale bearer token never triggers the `invalid_token` challenge on operations whose contract declares `security: []`. Operations that accept a sign-in (via `getAuth`) refuse such a bearer with 401. Open operations, such as the config read, must still answer clients holding a stale token. The open operations are read from the bundled spec, so a newly declared open operation is covered automatically.

## Key elements
- `SpecDocument`: minimal type for the part of the parsed spec used (`paths` → verb → `security`).
- `METHODS`: the HTTP verbs scanned (`get`, `post`, `put`, `patch`, `delete`).
- `STALE_BEARER`: `Bearer stale.bearer.token`, which is neither a JWT nor an `sk_` key, so no resolver accepts it.
- `INVALID_TOKEN`: the expected `www-authenticate` value, `Bearer error="invalid_token"`.
- `spec`: `openapi.yaml` at the repo root, read and parsed with `yaml`.
- `openOperations`: every path/method whose `security` is an empty array. `{param}` segments are replaced with a 24-character zero string so a request can target the route.
- Test cases:
  - Sanity check that `openOperations` is non-empty and includes `/config`. Without it, an empty parse would make the other cases pass vacuously.
  - `it.each` over the open operations. Each is sent the stale bearer, and the `www-authenticate` header must not equal `INVALID_TOKEN`.
  - Canary: `GET /notes` with the same bearer must return 401 with the `invalid_token` challenge. This shows the bearer really is bad.

## Relationships
- `tests/support/http.ts` (imported as `@tests/http`): provides `api()`, used to send requests through the real mounted chain.
- `tests/support/setup-test-db.ts` (imported as `@tests/setup-test-db`): `setupTestDb()` is called at module load to prepare the test database.
- `tests/support/paths.ts` (imported as `@tests/paths`): provides `REPO_ROOT`, used to locate `openapi.yaml`.
- `tests/support/api.ts`: listed as a neighbor, but this file does not import it directly.

## Notes
- The test only asserts that the response header is not the `invalid_token` challenge. It does not check the status or body of open operations.
- Non-GET requests send an empty `{}` body, and GET requests send none.
- Documentation reference: `docs/understand/security.md#where-token-verification-happens`.
