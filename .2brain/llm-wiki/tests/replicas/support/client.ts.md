---
source: tests/replicas/support/client.ts
source_sha256: 8d765b4a5a85db0407ff4bdd8ce3855ab909d0f17520f0eab04f1b1cde8eef49
context_sha256: 28cf5f304ee9042dafb4dd93f839650724f40b79b2fdff0df7e36331864b88d3
generated_at: 2026-12-19T06:31:09.078959+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/client.ts

## Purpose
A small JSON client for the multi-copy (replicas) test suite. It wraps plain `fetch` against a base URL (a single copy or the proxy), provides the signup/login flow every case begins with, and carries the session cookie over into later calls.

## Key elements
- `Answer` (interface): result of a call, with `status`, `replayed` (true when the `Idempotent-Replayed` header is `'true'`), `setCookie` (the `Set-Cookie` lines) and `body` (parsed JSON, or `undefined` if empty).
- `Session` (interface): a signed-in account, with `bearer` (access token) and `cookie` (a `Cookie` header carrying the refresh session).
- `call(base, path, init?)`: performs `fetch(base + path, init)`, reads the body as text and returns an `Answer`. It does not force a fresh connection, so the proxy decides which copy answers.
- `jsonHeaders(bearer?)`: returns a `content-type: application/json` header, plus `authorization: Bearer …` when a token is given.
- `signUpAndLogIn(base, name)`: POSTs `/account/signup` with email `<name>@example.com`, username `name`, the shared password and `termsAccepted: true`, and expects 201. It then POSTs `/account/login` and expects 200. It returns a `Session` whose `bearer` is the `token` from the login body and whose `cookie` is the `name=value` part of each `Set-Cookie` line, joined with `; `.
- Private helpers:
  - `parseBody` returns `undefined` for an empty body and parsed JSON otherwise. For any other body, such as a proxy error page, it throws an error that includes the status, path and the first 200 characters of the body.
  - `expectStatus` throws unless the status matches, naming the step and the JSON body.
  - `PASSWORD` is the single password used by every account in the suite.

## Relationships
- The replica tests `tests/replicas/rolling-restart.test.ts` and `tests/replicas/shared-state.test.ts` are the neighbors that sit alongside this support module. They are the likely consumers of `call`, `jsonHeaders` and `signUpAndLogIn`.
- The `/account/signup` and `/account/login` endpoints it calls belong to the account module (`src/modules/account/services/signup.ts`).
- `src/modules/account/tests/integration/cookie-hardening.test.ts` and `k8s/drill.ts` are graph neighbors. Nothing in this file shows a direct interaction with either.

## Notes
- `name` must be unique per case, because it forms both the email and the username. A repeated name makes signup answer 409, which `expectStatus` reports as an error.
- Only `call` and `jsonHeaders` are exported helpers besides `signUpAndLogIn`. The `Answer` and `Session` types are also exported. The password and the status and body checks are internal.
- Every response body is assumed to be JSON or empty. The `as` casts on the parsed body, including the login `{ token }` shape, are not validated at runtime.
