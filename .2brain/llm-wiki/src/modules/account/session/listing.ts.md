---
source: src/modules/account/session/listing.ts
source_sha256: 7ac1a99981e8b4bc5eeefb527a48e1fcf9dabe7050451041984f2a50e94f3e85
context_sha256: 8dce6442c328cf25a6c7bedee7e8f1ecb0d3203b59686f52ba4ee995a176cc50
generated_at: 2026-12-25T00:04:27.978268+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/listing.ts

## Purpose
Builds the account's live sessions as the wire's `Session` list. It's shared by both session modes (`cookie` and `jwt`). The modes differ only in which rows belong to them and how a request identifies its own session. Each mode's strategy supplies those differences.

## Key elements
- **`listSessions(mode, userId, credential)`** returns `Promise<Session[]>`, newest sign-in first.
  - It loads the caller's live rows for the given mode (`sessionRepository.listLive`), the authenticatable user (`accountUserService.findAuthenticatableById`), and the user's roles at the deployment tenant (`accessService.rolesOf`), all in parallel.
  - It drops rows that are not really signed in: rows whose epoch has ended (`sessionEnded`, e.g. after a ban), rows past the idle limit (`hasIdledOut`), and rows past the staff lifetime cap (`hasOutlivedStaffCap`).
  - It marks `current` by comparing each row's `tokenHash` to `hashToken(credential)`. Every member of a matching family is marked current.
  - It collapses the rows to one per family with `newestPerFamily`, then maps each through `presentSession(row, endsAt, current)`.
- **`newestPerFamily(rows)`** is exported. It keeps one row per `familyId` and preserves the input order. A `jwt` family can hold two live rows when two refreshes of one token fall inside the grace window, so the row with the larger `_id` (written later) represents the family.
- **`endsAt(row, roles)`** is private. It returns the earlier of the row's `expiresAt` and the staff lifetime cap (`staffCapEndsAt`), if one applies.

## Relationships
- **`../repository`** (`src/modules/account/repository.ts`) supplies `sessionRepository`, whose `listLive` loads the rows, and the `SessionRow` type.
- **`../domain/epoch`** supplies `sessionEnded`, which checks a row's epoch against the user.
- **`./idle`** supplies `hasIdledOut`, `hasOutlivedStaffCap` and `staffCapEndsAt`.
- **`../presenter`** supplies `presentSession`, which turns a row into the wire `Session`.
- **`@infrastructure/security/hash-token`** supplies `hashToken`, used to match the caller's credential to a row.
- **`@modules/users/friends/account`** supplies `accountUserService`, which looks up the user for the epoch check.
- **`@modules/access`** supplies `accessService`, which provides the roles. They are looked up against `DEPLOYMENT_TENANT_ID` from `@kernel/access/tenant`.
- **`../session-mode`** supplies the `SessionMode` type.
- **`@types`** supplies `AuthContext` and `Session`.
- **`src/modules/account/tests/unit/session-listing.test.ts`** is the unit test for this file.
- The graph also lists the cookie and JWT strategies and `src/modules/account/services/sessions.ts` as neighbors. This file does not import them. They are the likely callers, supplying the mode and credential.

## Notes
- `credential` is optional. A caller without one (an API key or a bare access token) gets every row with `current: false`.
- The endpoint only reads the authenticated caller's own sessions.
- If the user lookup returns nothing, the epoch check is skipped. Idle and staff-cap filtering still applies.
- Rows are filtered before the per-family dedupe, so `current` is computed from every surviving row, not only the newest one in each family.
- Ended, idled-out and over-cap sessions are filtered out at read time because nothing deletes them until someone next presents them.
