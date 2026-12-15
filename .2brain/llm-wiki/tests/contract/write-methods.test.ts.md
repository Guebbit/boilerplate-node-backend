---
source: tests/contract/write-methods.test.ts
source_sha256: df6c1fa6fc738c47be793e2a95421a55100f9339b6a6bbcd04960ed3194593fe
context_sha256: 117d3620a2ca195ff457e60125cea3078ae2f35bfd42df5fbcee0274162db01b
generated_at: 2026-12-14T12:52:09.578487+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/write-methods.test.ts

## Purpose
Cross-module contract tests for the project's "write-method standard", run over real HTTP. It holds rules that apply to every module's writes (empty strings are never stored, creates report their location, conditional and revalidating requests behave per the RFCs). Rules specific to one module's write belong in that module's own tests. It references `docs/understand/write-methods.md#the-three-verbs-in-one-table`.

## Key elements
- `WriteCase`: tuple type `[method, url, body]` for `post | put | patch` requests.
- `EMPTY_STRING_CASES`: one entry per free-text write field with `minLength: 1`, such as note title, assign-role `role`, 2FA `challenge`, password-reset `token` and webhook `eventTypes`. The rest of each body is valid, so `''` is the only cause of the expected **422**. The cases are run with `it.each`, sending a random `Idempotency-Key` so a door that requires one doesn't refuse with 400 first.
- `describe('the body media type')`:
  - A PATCH in an undeclared type (`text/plain`) returns **415** with an `Accept-Patch` header and changes nothing. This is a regression test for "Bug W8", where such a body parsed as `{}`.
  - `application/merge-patch+json` is accepted on PATCH for `/notes/{id}` and `/account`.
  - Merge-patch is refused with 415 on PUT.
  - `/account` additionally advertises `multipart/form-data` in `Accept-Patch`.
- `describe('a 201 names the new resource in Location')`: checks the `Location` header for created notes (`/notes/{id}`), admin-created users (`/users/{id}`), webhook subscriptions (`/webhooks/subscriptions/{id}`) and signup (`/account`).
- `STALE_TAG` and `describe('conditional writes (RFC 9110 §13.1.1)')`:
  - A stale `If-Match` on PATCH or DELETE returns **412**. For PATCH the error code is `PRECONDITION_FAILED`.
  - The `ETag` from a read, sent as `If-Match` on a following PATCH, gives 200 with a changed `ETag`.
- `describe('a revalidating read answers 304 (RFC 9110 §13.1.2)')`: a matching `If-None-Match` on `GET /notes` and `GET /users` yields an empty 304 that keeps the `ETag`.
- `describe('a public cached read answers 304 too')`: does the same for the public `GET /locales`. The file's content as shown here ends partway through this block.

## Relationships
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module top to prepare the test database.
- `tests/support/http.ts`: provides `api()` (the HTTP client), `authenticateAs` and `authenticateAsRole`, which return a `bearer` token and the user.
- `tests/support/customer-routes.ts`: `roleReaching({ path })` picks a role that can reach each URL in the empty-string cases.
- `tests/support/ids.ts`: `MISSING_ID` is used for URLs that target a nonexistent resource.
- `tests/support/contract.ts`: imported for its side effects only (`import '@tests/contract'`). Per the comments, it installs a shared response check that fails responses the spec doesn't declare (such as a 412 or 304 the operation never listed) and a 200 missing the `ETag` the spec requires.
- `src/modules/users/tests/factories.ts`: supplies `PLAIN_PASSWORD` for the signup test.
- `tests/support/api.ts`: listed as a neighbor, but the visible portion of this file doesn't use it directly.

## Notes
- Because of the shared contract check, many tests verify both the server and the OpenAPI spec. Removing a declared `304` or `412` from the spec makes them fail.
- The users-list 304 test is marked "Core only", because it's a second `privateNoCache` read with its own spec entry.
- Path aliases (`@tests/...`, `@modules/...`) are used for imports.
