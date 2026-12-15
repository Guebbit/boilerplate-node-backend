---
source: src/modules/account/tests/integration/auth-races.test.ts
generated_at: 2026-12-14T11:29:12.758057+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/auth-races.test.ts

## Purpose
Integration tests for concurrency on the account endpoints. Each test puts N requests in flight through the mounted app and asserts invariants (e.g. "exactly one user exists"), never orderings (e.g. "the first request won"). It covers three named concerns: R1 (signup race), R4 (concurrent logins and session revocation) and R5 (refresh-token rotation). It also covers a simultaneous OAuth signup case.

## Key elements
- **`describe('R1 …')`**: races `RACE_SIZE` signups for one email.
  - It expects exactly one user, one 201 and `RACE_SIZE - 1` 409s, and no 5xx responses.
  - It expects the surviving account to be able to log in.
  - A serial duplicate signup must still return 409.
  - The header comment says both guards are needed: `unique: true` on `users_email`, and the E11000 → 409 branch in `databaseErrorInterpreter`.
- **`describe('R4 …')`**: races concurrent logins for one user.
  - It expects `RACE_SIZE` session rows, none lost to a clobbering write.
  - It expects distinct session hashes.
  - It expects `DELETE /account/sessions`, raced 3 times with a bearer token, to leave zero session rows.
- **`issueSession()`**: helper that creates a user, logs in, and returns `{ user, jwtCookie }`. The cookie is the `__Host-session=` Set-Cookie value.
- **`startAttempt()`**: helper that calls `GET /account/oauth/fake`. It returns a function that fires the matching callback request with the state and verifier cookies. This lets the callbacks be built first and then overlapped.
- **`describe('two simultaneous OAuth signups …')`**: registers `fakeOAuthProvider` as `'fake'` in `beforeAll`.
  - It races `RACE_SIZE` callbacks.
  - Every answer must be a 302 that either sets a session cookie or redirects with `error=provider_error` or `error=account_exists`.
  - Exactly one user must exist for `oauth.demo@example.com`.
  - A retry must then sign in.
- **`describe('R5 …')`**: races `RACE_SIZE` `POST /account/refresh` calls with the same cookie.
  - All must return 200, with no rejections treated as theft.
  - Each racer must get a distinct rotated `__Host-session=` cookie.
  - A further test asserts exactly one superseded ancestor is left behind, via the atomic claim in `supersede`. The prompt cuts off partway through that test, and the rest of the file is not shown.

## Relationships
- **`@tests/race`** (`tests/support/race.ts`): supplies `raceN`, `RACE_SIZE`, `countStatus` and `expectNoServerErrors`. The header says that file explains why `Promise.allSettled` is used, why `--runInBand` does not matter, and why 429 is asserted against.
- **`@tests/http`** (`tests/support/http.ts`): supplies `api()`, the HTTP client against the mounted app.
- **`@tests/setup-test-db`**: `setupTestDb()` is called at the top level of the file.
- **`@tests/cookies`**: `cookieHeader` and `setCookie` read and build the session and OAuth cookies.
- **`@modules/users/tests/factories`**: supplies `createUser`, `PLAIN_PASSWORD`, `REPLACEMENT_PASSWORD` and `userRepository`, which is used for `count`.
- **`../factories`** (account test factories): supplies `plantToken`, `sessionHashesOf`, `sessionRowsOf` and `tokenTypesOf`, which inspect persisted session and token state.
- **`../../oauth/providers`** and **`scenarios/support/doubles/account/oauth-fake`**: `registerOAuthProvider` is wired to `fakeOAuthProvider` for the OAuth race.
- **`../../services`** (`accountService`), **`@tests/callers`** (`testCallerContext`) and **`@tests/rate-limit-harness`** (`withReloadedRateLimits`) are imported. Their use is not visible in the shown portion.

## Notes
- The header records that the races were measured at N=10 over 20 runs. Signup saw a 409 in 20/20 runs. R4's read-modify-write shape lost a token in 20/20, while `$push`/`$pull` lost none. The point is that a race test that never races measures nothing.
- R5 is a decision to prove rather than a race to close. Concurrent exchanges of the same refresh token are reissued their own sibling token, not rejected. This holds within `NODE_TOKEN_ROTATION_GRACE_MS`, and `supersede` (`src/modules/account/repository.ts`) lets exactly one exchange win atomically.
- In the OAuth race, a loser can legitimately get `account_exists`. The reason given is that a sign-in never links an account by email.
