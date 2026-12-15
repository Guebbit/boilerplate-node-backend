---
source: src/modules/account/tests/unit/cookie-strategy.test.ts
source_sha256: 8362296841476af3b7662f015d60d43758396d2628978ff87b27939ab01b7633
context_sha256: 93a9ea558b2a78619e4c02e75d9404391476bfa9b101ace8c70d295e3462dd76
generated_at: 2026-12-14T11:39:02.878533+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/cookie-strategy.test.ts

## Purpose
Unit tests for the `cookie` session mode's adapter (`cookieStrategy`). They cover which credential a request names, how a presented session id resolves, and where a minted id is handed back. The session store, the account read, the proof resolver and the access roles are all mocked. What the real queries do is left to `src/modules/account/tests/integration/session-modes.test.ts`, which runs against a real store over HTTP.

## Key elements
- **Module mocks**: partial `jest.mock` calls spread the real module and replace specific members with `jest.fn()`.
  - `accountUserService`: `findAuthenticatableById` and `touchLastActive`.
  - `sessionRepository`: `insert`, `findByHash`, `removeByHash`, `touch`, `familyActivity`, `touchFamily`, `removeFamily` and `listLive`.
  - `accessService.rolesOf`.
  - `resolveProof` from `auth-context`: this mock is a full replacement that exports only `resolveProof`.
- **Fixtures and helpers**:
  - `USER_ID`, `CUSTOMER` (a caller with null tenant and platform roles) and `SOME_ID` (a well-formed `ses_` + 43 chars id).
  - `sessions`, `users` and `proof` are typed views of the mocks, built with `asStub`.
  - `insertedRow()` returns the last row passed to `insert` and throws if there was none.
  - `liveRow(overrides)` builds a stored `cookie` row that is live for another hour.
- **`beforeEach`**: calls `jest.resetAllMocks()`, then restores default resolutions and sets `NODE_SESSION_TIME_SHORT=3600` and `NODE_SESSION_TIME_LONG=2592000` through `setEnvironment`.
- **`describe('credentialOf')`**:
  - A `ses_` bearer wins over the cookie.
  - The `Bearer` scheme is case-insensitive.
  - A non-session bearer, such as a JWT, falls back to the cookie.
  - A request with neither yields `undefined`.
- **`describe.each` over `resolveBearer` and `resolveCookie`**, which both behave the same way:
  - A malformed id returns `{ miss: 'malformed' }` with no lookup.
  - A JWT returns `revoked` with no lookup.
  - Lookup is by `hashToken(id)`, never by the raw id.
  - An unknown id returns `revoked`. A row with `mode: 'jwt'` returns `revoked`, and `proof` is not called.
  - A row past its expiry returns `expired`.
  - A live row's stored `authTime` and `amr` go to `resolveProof`, and its context is returned as `ok`. A row with no stored proof is passed as `{ authTime: 0, amr: [] }`.
  - If the proof resolves to `undefined`, the result is `{ ok: undefined }` and no `touch` is made.
  - `touch` is called only when `lastUsedAt` is missing or more than 61 seconds old.
  - The returned `sessionClock` holds `{ lastActiveAt, startedAt }`:
    - `lastActiveAt` is the saved stamp when no stamp is written, and "now" when a stamp is due.
    - `{ passive: true }` never stamps, so it keeps the saved value.
  - A failing `touch` does not stop the call from answering.
- **`describe('issue')`**:
  - A missing account rejects with `User not found` and inserts nothing.
  - A first session on an account with `twoFactorEnabledAt` set, whose proof lacks the factor, is refused and stores nothing. The prompt cuts off inside this test.
  - The imported `SecondFactorRequiredError` and `StaleProofError` from `mint-guard` presumably back the `issue` refusals in the part of the file not shown.

## Relationships
- Tests `src/modules/account/session/cookie-strategy.ts` (`cookieStrategy`) directly.
- Mocks `src/modules/account/repository.ts`, `src/modules/account/session/auth-context.ts`, `src/modules/users/friends/account.ts` and `src/modules/access/index.ts`. In each case the real module is kept apart from the mocked members, except `auth-context`, which is fully replaced.
- Imports the error classes from `src/modules/account/session/mint-guard.ts` and `hashToken` from `src/infrastructure/security/hash-token.ts`.
- Imports `NewSessionRow` from `src/modules/account/repository.ts` and `RememberTier` from `src/types/index.ts`.
- Uses `src/modules/account/tests/strategy-doubles.ts` (`requestWith`, `recordingResponse`, `cookieSet`), plus `asStub` from `tests/support/stub.ts` and `setEnvironment` from `tests/support/environment.ts`.

## Notes
- `resetAllMocks` is used instead of `clearAllMocks` on purpose. Resolutions left over from one case would break the next.
- The `describe.each` block asserts the bearer and cookie resolvers behave identically.
- A JWT presented to the cookie mode is reported as `revoked`, not forged. It is treated as the other mode's credential, left behind by a mode switch.
