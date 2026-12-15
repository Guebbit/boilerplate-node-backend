---
source: tests/replicas/support/client.ts
source_sha256: 4ec5f97083d8a3fb845f3b7645261756843d86abc6b163d14b1cd73fb447f357
context_sha256: 28cf5f304ee9042dafb4dd93f839650724f40b79b2fdff0df7e36331864b88d3
generated_at: 2026-12-14T13:19:56.833899+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/client.ts

## Purpose
A small JSON client for the multi-copy (replicas) test suite. It wraps plain `fetch` against a base URL (a single copy or the proxy), provides the account flow every case starts with (sign up, then log in), and carries the session cookie over to later calls.

## Key elements
- `Answer` (interface): the result of a call, with `status`, `replayed` (true when the `Idempotent-Replayed` header is `'true'`), `setCookie` (the `Set-Cookie` lines) and `body` (parsed JSON, or `undefined` for an empty body).
- `Session` (interface): a signed-in account, holding `bearer` (the access token) and `cookie` (a `Cookie` header carrying the refresh session).
- `call(base, path, init?)`: performs one `fetch` and returns an `Answer`. It does not force a fresh connection, so the proxy decides which copy answers. It assumes every body is JSON or empty and `JSON.parse`s any non-empty body.
- `jsonHeaders(bearer?)`: returns a `content-type: application/json` header, plus `authorization: Bearer …` when a token is given.
- `signUpAndLogIn(base, name)`: POSTs `/account/signup` with `${name}@example.com`, username `name`, a shared password, a password confirmation and `termsAccepted: true`. It expects 201. It then POSTs `/account/login` and expects 200. It returns a `Session`: the `token` from the login body as `bearer`, and `cookie` built from the `name=value` part of each `Set-Cookie` line, joined with `'; '`.
- `expectStatus` (module-private): throws an `Error` naming the step, the expected and actual status, and the JSON body when the status differs. This stops a failed signup, such as a 409, from surfacing later as an undefined bearer.
- `PASSWORD` (module-private): the single password used for every account in the suite.

## Relationships
- The signup and login requests target the account module's `/account/signup` and `/account/login` endpoints. `src/modules/account/services/signup.ts` is the likely server-side counterpart, but this file only shows the HTTP contract.
- The replica cases `tests/replicas/rolling-restart.test.ts` and `tests/replicas/shared-state.test.ts` are the likely consumers. They would use `call`, `signUpAndLogIn` and `Session` to hit the copies or the proxy.
- `k8s/drill.ts` and `src/modules/account/tests/integration/cookie-hardening.test.ts` are graph neighbors, but this file shows no direct interaction with either.

## Notes
- `name` must be unique per case, because it forms both the email and the username.
- The cookie in a `Session` strips attributes such as `Path` and `HttpOnly` and keeps only the name/value pairs.
- The login body is cast to `{ token: string }` without validation.
