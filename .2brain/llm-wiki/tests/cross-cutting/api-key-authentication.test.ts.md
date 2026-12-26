---
source: tests/cross-cutting/api-key-authentication.test.ts
source_sha256: 6c3fb5c4ce2bebb688efc614e9c7da64aa2bde5f7e148bf44adff4b5ffffb761
context_sha256: 92ba707f76353bf294a677b27b456f06cb426bf032de3e4719e1e4a4722327da
generated_at: 2026-12-25T00:42:52.861628+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/api-key-authentication.test.ts

## Purpose
Proves that an `sk_...` API-key credential can actually reach a route, and only the right ones, over the real mounted Express chain. `getAuth`/`resolveCredential` and `requirePermission` are tested elsewhere. This file covers the identity guard between them. It also holds a source-level rule that keeps the guard choice a property of each module's router file.

## Key elements
- **`describe('an api key over the real chain')`**: request-level cases, each using a credential from `credentialHolding([...])`:
  - A key holding `read:User` gets 200 on `/users`.
  - The same request carries `RateLimit-Policy` containing `"api-key";`, so the key is counted against its own budget.
  - `/webhooks/subscriptions` returns 403 for that key. Authenticated but lacking the permission is 403, not 401.
  - `GET /account/sessions` and `GET /account` return 401, never 500. These are caller-subject routes. The cases are filtered with `isDeployed('account')`.
  - An unknown `sk_` secret gets 401 on `/users`.
  - An unknown `sk_` secret on a public route (`/account/oauth/not-a-provider`) gets 401 with `WWW-Authenticate: Bearer error="invalid_token"`.
  - A stale non-`sk_` session bearer on that same public route is still served as anonymous (404).
  - `POST /api-keys` with a credential returns 401, so credentials cannot mint credentials. The key used holds `read:WebhookSubscription`, since `create:ApiKey` cannot itself be minted (step-up).
- **`codeOf(file)`**: reads a file and drops comment lines (those starting with `*`, `//` or `/*`). Comments that name the guard a module chose not to mount would otherwise match as mounts.
- **`describe('the guard split')`**: scans `MODULES_ROOT/*/routes.ts` and asserts that each file does not mention both `isAuth` and `isAuthOrCredential` in its code. It uses `it.each` over the route files.

## Relationships
- `tests/support/http.ts` (imported as `@tests/http`): provides `api()`, the HTTP client used for all requests.
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at the top to set up the test database.
- `tests/support/credentials.ts`: `credentialHolding(permissions)` supplies a real `sk_` secret holding the given permissions.
- `tests/support/paths.ts`: `isDeployed(owner)` skips cases for modules that are not deployed. `MODULES_ROOT` is the directory scanned for route files.
- `tests/support/api.ts`: not imported directly in this file.

## Notes
- The source-level guard-split test is deliberately not a request test. A request test can only cover routes someone remembered to add.
- The header comment says the other half of the mount rule lives in a separate cross-cutting test, which checks per route that no controller behind `isAuthOrCredential` reads the request's auth context.
- `api-keys` and `orders` deliberately do not mount `isAuthOrCredential`. This is documented in comments, which is why `codeOf` strips comments.
- A public route refuses a bad `sk_` key, but a bad session bearer still browses as anonymous (RFC 6750 §3.1).
- The public-route cases use a core `/account/...` route so they hold even if the shop module is removed.
- Reference doc: `docs/understand/security.md#machine-to-machine-credentials`.
