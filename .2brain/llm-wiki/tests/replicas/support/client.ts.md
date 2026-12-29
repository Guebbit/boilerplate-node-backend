---
source: tests/replicas/support/client.ts
source_sha256: 8d765b4a5a85db0407ff4bdd8ce3855ab909d0f17520f0eab04f1b1cde8eef49
context_sha256: 8afbca84a3bbf118e19de5eeb8fe49afe43c7974b9c722e8a16103622592a487
generated_at: 2026-12-29T06:41:45.569263+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/replicas/support/client.ts

## Purpose
A small JSON client for the multi-copy (replicas) test suite. It wraps plain `fetch` against a base URL (a single copy or the proxy in front of them). It also provides the account flow every case starts with, signing up and logging in, and carries the resulting session cookie over to later calls.

## Key elements
- `Answer` (interface): the result of a call. It holds `status`, `replayed` (true when the `Idempotent-Replayed` header is `'true'`), `setCookie` (the `Set-Cookie` lines) and `body` (parsed JSON, or `undefined` for an empty body).
- `Session` (interface): an account signed in once. `bearer` is the access token, and `cookie` is a `Cookie` header carrying the refresh session.
- `call(base, path, init?)`: performs one `fetch` to `base + path` and returns an `Answer`. It doesn't force a fresh connection, so the proxy decides which copy answers.
- `jsonHeaders(bearer?)`: returns a `content-type: application/json` header set, plus `authorization: Bearer …` when a bearer is given.
- `signUpAndLogIn(base, name)`: POSTs `/account/signup` and expects 201. It then POSTs `/account/login` and expects 200. It builds the address `<name>@example.com`, uses `name` as the username, and returns a `Session`.
- `parseBody` (internal): parses the body as JSON, returns `undefined` for an empty body, and throws a descriptive error otherwise.
- `expectStatus` (internal): throws an error naming the step, the actual and expected status, and the body when the status differs.
- `PASSWORD` (internal): the single password used by every account in the suite.

## Relationships
- `src/modules/account/services/signup.ts` is the server side of the `/account/signup` call that `signUpAndLogIn` makes.
- `tests/replicas/rolling-restart.test.ts` and `tests/replicas/shared-state.test.ts` are the multi-copy cases in this suite. They are the file's intended users, per the module doc ("the multi-copy cases").
- `src/modules/account/tests/integration/cookie-hardening.test.ts` is a related account test. The only visible tie to this file is the shared cookie and account flow.

## Notes
- `parseBody` throws on non-JSON bodies, such as a proxy's "upstream connect error" page. The error reports the path, the status and the first 200 characters of the body, which avoids a bare `JSON.parse` syntax error.
- `expectStatus` fails fast in `signUpAndLogIn`. For example, a 409 on signup would otherwise show up later as a bearer of `undefined`.
- The session cookie is built by keeping only the name=value part of each `Set-Cookie` line (everything before the first `;`) and joining the parts with `; `.
- The login body is assumed to be `{ token }` (cast, not validated).
- `name` must be unique per case, because it determines both the email and the username.
- See `docs/build/replicas-testing.md#the-multi-copy-suite` for more on the suite.
