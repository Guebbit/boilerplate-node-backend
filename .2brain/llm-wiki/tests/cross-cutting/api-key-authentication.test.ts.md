---
source: tests/cross-cutting/api-key-authentication.test.ts
source_sha256: 11886aea79b8ed998a012145324dfb18cda7a685793b0e33d23d21dae137c08e
context_sha256: 92ba707f76353bf294a677b27b456f06cb426bf032de3e4719e1e4a4722327da
generated_at: 2026-12-14T12:52:59.199844+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/api-key-authentication.test.ts

## Purpose
Verifies that an `sk_...` API-key credential can actually reach a route, and only the right ones, over the real mounted Express chain. It covers the identity-guard link that the neighboring suites don't. The api-key suite drives `resolveCredential` directly, and the contract suite uses session tokens on admin routes. The file also has a source-level rule that keeps the guard split a property of each module's router file.

## Key elements
- **`describe('an api key over the real chain')`**: request-level tests built with `credentialHolding([...])` and `api()`:
  - A `read:User` key gets 200 on `/users`.
  - The same request exposes a `RateLimit-Policy` header containing `"api-key";`, which shows the key's own budget was applied.
  - The same key gets 403 on `/webhooks/subscriptions`. The credential authenticated but lacks that key.
  - It gets 401, never 500, on caller-subject routes `GET /account/sessions` and `GET /account`. These cases are generated with `it.each` and filtered by `isDeployed('account')`.
  - An unknown `sk_` credential gets 401 on `/users`.
  - On a public route (`/account/oauth/not-a-provider`), an unknown `sk_` key gets 401 with `WWW-Authenticate: Bearer error="invalid_token"`.
  - On that same public route, a non-`sk_` stale session bearer is still served as anonymous (404).
  - `POST /api-keys` with a credential (one holding `read:WebhookSubscription`) gets 401, so a credential cannot mint another credential.
- **`codeOf(file)`**: reads a file and drops lines starting with `*`, `//` or `/*`. This stops comments that name an excluded guard from being counted as mounts.
- **`describe('the guard split')`**: finds every `routes.ts` under `MODULES_ROOT/<module>/` and, via `it.each`, asserts that none contains both `isAuth` and `isAuthOrCredential` in its code.

## Relationships
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module top to provide the test database.
- `tests/support/http.ts`: `api()` is the HTTP client used for requests against the real chain.
- `tests/support/credentials.ts`: `credentialHolding(permissions)` mints the `sk_` secret used as the Bearer token.
- `tests/support/paths.ts`: `MODULES_ROOT` locates the module router files, and `isDeployed(owner)` skips cases for modules that aren't deployed.
- `tests/support/api.ts`: listed as a graph neighbor, but this file never references it directly (imports use `@tests/http`, `@tests/setup-test-db`, `@tests/paths` and `@tests/credentials`).

## Notes
- The guard-split test is source-text based on purpose. A request-level test can only reach routes someone remembered to add.
- A comment in the file says the other half of the mount rule, that no controller behind `isAuthOrCredential` reads `request.authContext`, is covered by `tests/cross-cutting/authenticated-controllers.test.ts`. That suite checks it per route from Express's resolved stack. This file does not import it.
- `/api-keys` is closed to credentials by decision, not by the mechanical `authContext` test, because a credential that can mint credentials never has to be rotated. The test uses a key holding `read:WebhookSubscription` because `create:ApiKey` itself cannot be minted (step-up).
- Only `sk_` keys are rejected on public (`security: []`) routes. Other bad bearers are treated as anonymous.
- Doc reference: `docs/understand/security.md#machine-to-machine-credentials`.
