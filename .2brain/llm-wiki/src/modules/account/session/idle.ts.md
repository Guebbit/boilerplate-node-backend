---
source: src/modules/account/session/idle.ts
source_sha256: 39aa40d14b8b5096bf909e23cc7591cdbb8d8c98460fcb86a87d8b8ab6798f23
context_sha256: 6819aa9ce960e530bcceadaf7c7909ad5a41874d631d2140049c76862f1b62f4
generated_at: 2026-12-14T11:26:19.824544+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/idle.ts

## Purpose
Implements the staff idle timeout and staff lifetime cap for sessions. A session whose holder has been inactive too long ends, but only for staff and admins. Customer sessions are never idled out. The check lives in the backend because a client-side timer is only a courtesy. The file contains pure helper functions that take the caller's roles and timestamps. It holds no state.

## Key elements
- `isStaff` (private): returns true if `roles.tenant` or `roles.platform` is non-null. This is the file's definition of "staff".
- `idleLimitMilliseconds(roles)`: returns the idle limit in ms, which is `getStaffIdleTimeSeconds() * 1000` for staff. It returns `0` for non-staff or when the timeout is off.
- `hasIdledOut(lastActive, roles, now = new Date())`: true when the limit is greater than 0 and `now - lastActive` exceeds it.
- `staffCapEndsAt(startedAt, roles)`: returns the `Date` at which a session must end under the staff lifetime cap (`startedAt` plus `getStaffLifetimeSeconds()`). It returns `undefined` for non-staff or when the cap is off.
- `hasOutlivedStaffCap(startedAt, roles, now = new Date())`: true when the cap exists and `now` is past its end.

## Relationships
- `./config`: supplies `getStaffIdleTimeSeconds` and `getStaffLifetimeSeconds`, the two configured durations.
- `@types` (`src/types/auth-context.ts`, re-exported via `src/types/index.ts`): provides the `AuthContext['roles']` type that every function takes.

## Notes
- A value of `0` means "off": the limit is `0` or the cap is `undefined`, and the corresponding check then returns false.
- The staff cap is meant to be evaluated on every request, so a customer promoted mid-session is capped from their next request.
- `startedAt` is the sign-in time of the session family. A refresh keeps it, so refreshing does not extend the cap.
- Comparisons are strict (`>`), so a session exactly at the limit or cap is not yet considered over.
- Further background is in `docs/understand/sessions.md#the-staff-idle-timeout`.
