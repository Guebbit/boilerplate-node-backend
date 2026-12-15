---
source: src/modules/account/tests/integration/reset-terms.test.ts
source_sha256: c8eccdcee94aa36dbf728b331952fcf00f190e9b2eb4e4c279e1fd7786e9fd15
context_sha256: 1184d251c8b31e472d292104c59a2b5c392b1f81f9c6ef765f2b69f59e27a21c
generated_at: 2026-12-14T11:34:14.682589+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/reset-terms.test.ts

## Purpose
Integration tests for the Terms record on the password-reset confirm path. An account created by staff has no Terms record, so the holder's first password set is where the record gets made. The file covers both the service (`accountService.completePasswordReset`) and the HTTP route `POST /account/password/reset/confirm`.

## Key elements
- `fieldsOf(errors)`: pulls `details.field` from each error in a 422 answer.
- `confirm(link, termsAccepted?)`: calls `accountService.completePasswordReset` with the link, `REPLACEMENT_PASSWORD` for both password fields, `testCallerContext`, and the optional tick.
- `describe` "an account with no Terms record":
  - Without the tick, the call is refused with a 422 naming `termsAccepted`. The same link then works when retried with `true` (200).
  - With the tick, the user's `termsAcceptedAt` is set to a `Date` and `termsVersion` is set to the `NODE_TERMS_VERSION` value (`'2026-11'` here, via an environment override).
  - A dead link gets the "Invalid or expired token, please try again." refusal. `termsAccepted` is not named in that answer.
- `describe` "an account that already accepted": the field is ignored and the existing `termsAcceptedAt` is left unchanged. The result is 200.
- `describe` "POST /account/password/reset/confirm":
  - A request without `termsAccepted` returns 422 naming that field. With `termsAccepted: true` it returns 204.
  - `termsAccepted: false` returns 422, so only a literal `true` is accepted.

## Relationships
- `src/modules/account/services/index.ts`: supplies `accountService`, the service under test.
- `src/modules/account/tests/factories.ts`: supplies `plantToken(userId, 'password', link)`, which seeds a password-reset link for a user.
- `src/modules/users/tests/factories.ts`: supplies `createUser`, `REPLACEMENT_PASSWORD` and `userRepository`.
- `src/modules/users/repository.ts`: `userRepository` is used to read back the stored user and check the Terms fields.
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module top level to prepare the test database.
- `tests/support/http.ts`: `api()` is used for the route-level requests.
- `tests/support/callers.ts`: `testCallerContext` is the caller context passed to the service.
- `tests/support/response.ts`: `asReject` and `asSuccess` narrow service results into the failure and success shapes.
- `tests/support/environment.ts`: `withEnvironmentOverrides` temporarily sets `NODE_TERMS_VERSION`.
- `tests/support/api.ts`: not imported directly. It is a graph neighbor, probably through the `@tests/http` helper.

## Notes
- The service reports success as status 200, and the route returns 204 for the same flow.
- Each test uses a distinct email and link string to keep cases separate.
