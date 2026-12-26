---
source: tests/cross-cutting/stale-bearer-on-open-operations.test.ts
source_sha256: b88330791b535038459e5354d7cdb2b7e3dfee820e4b9ca188bd4f4a7ac2a59a
context_sha256: bc5e68acd8fc62144d5b7b9807252d29c9b7e16ac22e2b5a78d18d06a2950052
generated_at: 2026-12-25T00:45:19.696725+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/stale-bearer-on-open-operations.test.ts

## Purpose
A cross-cutting test asserting that a stale bearer token is never refused with the `invalid_token` challenge on operations whose contract declares `security: []`. Operations that accept a sign-in (`getAuth`) do refuse such a bearer with 401. Open operations such as the config read must still answer clients holding an old token. See `docs/understand/security.md#where-token-verification-happens`.

## Key elements
- `SpecDocument`: minimal type for the parsed spec, covering only `paths` → verb → `security`.
- `METHODS`: the HTTP verbs scanned (`get`, `post`, `put`, `patch`, `delete`).
- `STALE_BEARER`: `Bearer stale.bearer.token`. It is neither a JWT nor an `sk_` key, so no resolver accepts it.
- `INVALID_TOKEN`: the `www-authenticate` value `Bearer error="invalid_token"`.
- `spec`: the root `openapi.yaml`, read and parsed with `yaml`.
- `openOperations`: every path and method whose `security` is an empty array. `{param}` segments are replaced with a 24-character `000…0` placeholder to build a request URL.
- Test cases in the `describe` block:
  - A sanity check that `openOperations` is non-empty and includes `/config`.
  - A generated `it.each` case per open operation. It sends the stale bearer through the real mounted chain (a `{}` body for non-GET) and expects `www-authenticate` not to equal `INVALID_TOKEN`.
  - A canary: `GET /notes` with the same bearer must return 401 with the `invalid_token` challenge.

## Relationships
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module load to prepare the test database.
- `tests/support/http.ts`: provides `api()`, the request client used to send requests.
- `tests/support/paths.ts`: provides `REPO_ROOT`, used to locate the root `openapi.yaml`.
- `tests/support/api.ts`: the file does not import it directly.

## Notes
- The exempt set comes from the spec, not a hard-coded list. A newly declared `security: []` operation is covered automatically.
- The non-empty check and the canary guard against vacuous passes: an empty parse, or a bearer that was never actually invalid.
- The assertion only checks that the header is not the `invalid_token` challenge. It does not check the response status for open operations.
