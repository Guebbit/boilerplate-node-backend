---
source: tests/cross-cutting/stale-bearer-on-open-operations.test.ts
source_sha256: b88330791b535038459e5354d7cdb2b7e3dfee820e4b9ca188bd4f4a7ac2a59a
context_sha256: 01d5c7b0da47df67e2474954c294a98b7f67e123c4425dc24735a2a85b74396f
generated_at: 2026-12-14T08:33:39.104019+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/stale-bearer-on-open-operations.test.ts

## Purpose
A cross-cutting test asserting that a stale bearer token (one naming no live session) is never answered with the 401 `invalid_token` challenge on operations whose contract declares `security: []`. Clients holding a stale token must still be served on endpoints such as the config read. Sign-in-accepting operations (via `getAuth`) do refuse such a bearer.

## Key elements
- `SpecDocument`: minimal type for the parsed OpenAPI spec (`paths` → verb → `security`).
- `METHODS`: the HTTP verbs checked (`get`, `post`, `put`, `patch`, `delete`).
- `STALE_BEARER`: `Bearer stale.bearer.token`, which is neither a JWT nor an `sk_` key.
- `INVALID_TOKEN`: the expected challenge string, `Bearer error="invalid_token"`.
- `spec`: the root `openapi.yaml`, read from `REPO_ROOT` and parsed with `yaml`.
- `openOperations`: every operation with an empty `security` array. Path params such as `{id}` are replaced with a 24-character `000…0` placeholder.
- Test cases:
  - Sanity check that `openOperations` is non-empty and includes `/config`.
  - A parameterized case per open operation, which sends the stale bearer and asserts `www-authenticate` is not the `invalid_token` challenge. Non-GET requests send `{}` as the body.
  - A canary case: `GET /notes` with the same bearer must return 401 with the `invalid_token` challenge.

## Relationships
- `tests/support/http.ts`: provides `api()`, used to send requests through the real mounted chain.
- `tests/support/paths.ts`: provides `REPO_ROOT`, used to locate the spec file.
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module top level to prepare the test database.

## Notes
- The exempt set comes from the spec rather than a hard-coded list, so a newly declared open operation is covered automatically.
- The non-empty check and the canary guard against vacuous passes: an empty spec parse, or a bearer that was never actually stale.
- Only the `www-authenticate` header is asserted for open operations, not their status.
- Documented in `docs/understand/security.md#where-token-verification-happens`.
