---
source: src/modules/account/tests/strategy-doubles.ts
source_sha256: 63c4115cf01ffb2d74a2a6985be7c07ff5870abc372ec30ed92c0fbbc5fecad9
context_sha256: 579070b95ad631092132b8848384752c88331dcb439d01ea3dad8d20cc6e18d1
generated_at: 2026-12-25T00:11:52.538397+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/strategy-doubles.ts

## Purpose
Shared test doubles for the two session-strategy unit suites (cookie and JWT). It builds Express-style request and response stubs shaped the way the strategies read them, so each suite doesn't repeat that setup.

## Key elements
- `SetCookieCall`: tuple type for the arguments of one `response.cookie(name, value, options)` call. `options` has an optional `maxAge`.
- `requestWith({ cookie, authorization, via, credentialKind, userAgent })`: returns a stubbed `SessionRequest & Pick<Request, 'get'>`. All parameters are optional.
  - `cookie` is placed in `cookies['__Host-session']`. With no `cookie`, `cookies` is `{}`.
  - `authorization` is placed in `headers.authorization`. With no `authorization`, `headers` is `{}`.
  - `via` is stored as `sessionVia`, and `credentialKind` is passed through unchanged.
  - `get(name)` returns `userAgent` when the name is `user-agent` (case-insensitive) and `undefined` for any other header.
- `recordingResponse()`: returns `{ cookie, response }`. `cookie` is a `jest.fn` typed with `SetCookieCall`. `response` is a stubbed `Response` whose `cookie` is that mock and whose `clearCookie` is a bare `jest.fn()`.
- `cookieSet(cookie, name)`: returns the first recorded `cookie` call whose first argument matches `name`, or `undefined` if none does.

## Relationships
- `src/modules/account/session/strategy.ts`: the source of the `SessionRequest` type. The request double is shaped to match it, including `sessionVia` and `credentialKind`.
- `tests/support/stub.ts`: provides `asStub` (imported as `@tests/stub`), which casts the partial objects to `Request`/`Response` types.
- `src/modules/account/tests/unit/cookie-strategy.test.ts` and `src/modules/account/tests/unit/jwt-strategy.test.ts`: the two strategy suites this module is written for.
- `src/modules/account/tests/unit/session-credential.test.ts`: also depends on this file in the graph.

## Notes
- The cookie name `__Host-session` is hard-coded here. If the strategies change their cookie name, this file has to change with it.
- `clearCookie` is not recorded. Tests can't assert on its calls unless they get it from the response some other way.
- This is a helper module, not a test file. It uses the Jest global `jest` without importing it.
