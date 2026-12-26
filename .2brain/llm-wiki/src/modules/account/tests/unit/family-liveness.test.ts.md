---
source: src/modules/account/tests/unit/family-liveness.test.ts
source_sha256: 7bbaaef83847f0da95ce06f9ff656aba1d52a8d006400e7a5777f9418a4cdb77
context_sha256: 94af71ffacb2c03c96ff4d26f4395c9d84a06a1ce68352e92b9f70edf8f4e498
generated_at: 2026-12-25T00:13:06.199388+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/family-liveness.test.ts

## Purpose
Unit tests for `resolveInLiveFamily` in `src/modules/account/session/family-liveness.ts`. They check the decision logic only: whether a session family is revoked, ended for idling, ended for age, or counted as activity. The session repository is replaced with mocks. What the real queries select is left to the integration suite.

## Key elements
- **`jest.mock('@modules/account/repository')`**: keeps the real module but swaps `sessionRepository.familyActivity`, `touchFamily` and `removeFamily` for `jest.fn()`.
- **`store`**: the mocked repository methods, typed through `asStub`.
- **`CUSTOMER` / `STAFF`**: caller fixtures. `CUSTOMER` has no tenant role. `STAFF` has the tenant role `editor`.
- **`ago(seconds)`**: builds a `Date` that many seconds in the past.
- **`resolve(caller, passive?)`**: calls `resolveInLiveFamily('u1', 'f1', 'jwt', loader, { passive })`.
- **`clockOf(resolved)`**: reads `ok.sessionClock` from a result.
- **`beforeEach`**: resets all mocks, sets `NODE_SESSION_IDLE_TIME_STAFF=1800` through `setEnvironment`, and makes `touchFamily` resolve `true` and `removeFamily` resolve `1`.

Behaviours covered:
- No live row returns `{ miss: 'revoked' }`.
- A staff family idle past 1800s returns `{ miss: 'idle' }` and calls `removeFamily('u1', 'f1')`.
- A staff family started more than 86,400s ago returns `{ miss: 'expired' }` and is removed, even if it is busy.
- A staff family inside the cap is allowed. Setting `NODE_SESSION_LIFETIME_STAFF=0` turns the cap off.
- A customer family is never ended for age or idleness and is never removed.
- `touchFamily` is called when the family has no `stampedAt` or the stamp is over a minute old. It is not called when the stamp is recent.
- A passive request is judged but never stamped.
- If `touchFamily` rejects, the request still resolves `ok`.
- **Session clock**: when the request writes the stamp, `lastActiveAt` is now and `startedAt` is unchanged. A fresh saved stamp is kept as is. A passive request keeps the saved stamp even when it is stale.

## Relationships
- Tests `src/modules/account/session/family-liveness.ts`.
- Mocks `sessionRepository` in `src/modules/account/repository.ts`, keeping the rest of the real module.
- Uses `asStub` from `tests/support/stub.ts` and `setEnvironment` from `tests/support/environment.ts`.
- Its header says query behaviour is covered by the integration suites. Of the listed neighbours, `src/modules/account/tests/integration/revocation-causes.test.ts` and `src/modules/account/tests/integration/session-modes.test.ts` are in account, and the `api-keys` tests (`src/modules/api-keys/tests/integration/api-keys.test.ts`, `outcomes.test.ts`, `owner-changes.test.ts`) are also linked to it in the graph. This file does not import any of them.

## Notes
- The `jest.mock` call is placed before the imports of the module under test and the repository, so those imports receive the mocked repository.
- The "never overstates" test says a fresh saved stamp is kept so the countdown is never overstated.
