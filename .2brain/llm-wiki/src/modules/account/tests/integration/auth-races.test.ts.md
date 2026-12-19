---
source: src/modules/account/tests/integration/auth-races.test.ts
source_sha256: 5902f76da559a9c3e074b6fe2bbf4fa790aac02e5a061cc3d2b8eec86828a7e8
context_sha256: c2df16fd27d87ea9389f462e460f571d8ea8c75008acebfd73a6f2affea8d4a1
generated_at: 2026-12-19T06:19:22.848548+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/auth-races.test.ts

## Purpose
Integration test suite for concurrency on the account endpoints. It fires N requests that are genuinely in flight through the mounted app and asserts invariants (e.g. "exactly one user exists"), never orderings (e.g. "the first request won"). It covers three cases (R1, R4, R5) and records that the races were measured as actually contended at N=10 over 20 runs, since a race test that never races measures nothing.

## Key elements
- **R1, concurrent signups for one address:**
  - Asserts exactly one account exists afterwards.
  - Asserts the responses split into one 201 and `RACE_SIZE - 1` 409s.
  - Asserts the surviving account can still log in.
  - Asserts a serial duplicate signup still gets the friendly 409.
  - The file's header comment says this requires both `unique: true` on `users_email` and the E11000 → 409 branch in `databaseErrorInterpreter`. The index alone turns the duplicate into a 500.
- **R4, concurrent logins for one account:**
  - Asserts `RACE_SIZE` logins leave `RACE_SIZE` session rows.
  - Asserts the session hashes are distinct.
  - Asserts a racing `DELETE /account/sessions` leaves zero sessions.
- **`issueSession()`:** helper that creates a user, logs in, and returns the user plus the `__Host-session=` refresh cookie.
- **`startAttempt()`:** helper that performs an OAuth start (`GET /account/oauth/fake`) and returns a thunk for the matching callback request. The callbacks are built apart so they can overlap. It carries the `__Host-oauth_state` and `__Host-oauth_verifier` cookies.
- **Simultaneous OAuth signups for one identity:**
  - Registers the fake provider in `beforeAll`.
  - Every callback must answer 302, either with a session cookie or with an `error` of `provider_error` or `account_exists`. A 500 fails the test.
  - Asserts exactly one user exists for `oauth.demo@example.com`.
  - Asserts a retry then signs in.
- **R5, concurrent refresh-token rotation with the same cookie:**
  - Asserts all `RACE_SIZE` simultaneous `POST /account/refresh` calls return 200, with none rejected as theft.
  - Asserts each racer gets a distinct rotated `__Host-session` cookie.
  - Asserts exactly one superseded ancestor is left behind, per the `supersede` atomic claim. The visible content ends partway through this test.

## Relationships
- `tests/support/race.ts` (`@tests/race`) supplies `raceN`, `RACE_SIZE`, `countStatus` and `expectNoServerErrors`. The header defers to it for why the races are collected as they are and why 429 is asserted against.
- `tests/support/http.ts` (`@tests/http`) supplies `api()`, used for every request.
- `tests/support/setup-test-db.ts` supplies `setupTestDb()`, called at module level.
- `tests/support/cookies.ts` supplies `cookieHeader` and `setCookie`, used to carry and inspect OAuth and session cookies.
- `tests/support/callers.ts` supplies `testCallerContext`, and `tests/support/rate-limit-harness.ts` supplies `withReloadedRateLimits`. Both are imported, but no use is visible in the shown portion.
- `src/modules/account/services/index.ts` supplies `accountService`, also imported with no visible use.
- `src/modules/users/tests/factories.ts` supplies `createUser`, `PLAIN_PASSWORD`, `REPLACEMENT_PASSWORD` and `userRepository`. The tests use it to count users by email.
- `src/modules/account/tests/factories.ts` supplies `plantToken`, `sessionHashesOf`, `sessionRowsOf` and `tokenTypesOf`, which inspect session and token state directly.
- `src/modules/account/oauth/providers/index.ts` supplies `registerOAuthProvider`. `scenarios/support/doubles/account/oauth-fake.ts` supplies `fakeOAuthProvider`, which is registered under the name `fake`.
- `src/modules/users/repository.ts` is a graph neighbor, but the visible content does not import it directly. The user-count assertions go through `userRepository` from the users test factories.
- The header also refers to `supersede` and `databaseErrorInterpreter`. These are the code under test and are not imported here.

## Notes
- The OAuth test's loser outcomes are intentionally permissive. A loser may hit the unique index (`provider_error`) or find the winner's account by email (`account_exists`), and the retry then finds the identity and logs in.
- The header records that R4's read-modify-write shape lost a token in 20/20 runs, while `$push`/`$pull` lost none. The tests probe this by counting rows.
- R5 is described as a decision to prove, not a race to close. Racers reusing the same token within `NODE_TOKEN_ROTATION_GRACE_MS` are each reissued their own sibling token instead of being rejected.
