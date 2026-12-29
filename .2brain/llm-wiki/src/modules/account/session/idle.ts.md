---
source: src/modules/account/session/idle.ts
source_sha256: 324270f9725bfe4be2964962436d62871d3b50f9323db0dec77a6d2907e2d491
context_sha256: 6819aa9ce960e530bcceadaf7c7909ad5a41874d631d2140049c76862f1b62f4
generated_at: 2026-12-29T06:25:29.829596+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/idle.ts

## Purpose
Backend enforcement of the staff idle timeout and staff lifetime cap for sessions. A staff or admin session ends if its holder makes no real request for too long, or if the session family outlives a maximum lifetime. Customer sessions are never idled out or capped. This is enforced server-side because a client timer is only a courtesy. See `docs/understand/sessions.md#the-staff-idle-timeout`.

## Key elements
- `isStaff(roles)` – true if `roles.tenant` or `roles.platform` is non-null.
- `idleLimitMilliseconds(roles)` – the idle limit in ms (`getStaffIdleTimeSeconds() * 1000`) for staff, or `0` for non-staff or when the timeout is off.
- `hasIdledOut(lastActive, roles, now = new Date())` – true when the limit is above 0 and `now - lastActive` exceeds it.
- `staffCapEndsAt(startedAt, roles)` – `startedAt` plus the staff lifetime cap, or `undefined` for non-staff or when the cap is off.
- `hasOutlivedStaffCap(startedAt, roles, now = new Date())` – true when a cap end exists and `now` is past it.

## Relationships
- `./config` supplies `getStaffIdleTimeSeconds` and `getStaffLifetimeSeconds`, the only settings this file reads.
- `@types` (`src/types/auth-context.ts`, re-exported through `src/types/index.ts`) supplies `AuthContext`. Every function takes `AuthContext['roles']`.
- The other neighbors (`account-view.ts`, `cookie-strategy.ts`, `family-liveness.ts`, `listing.ts`) are not imported here. Their use of these helpers is not visible in this file.

## Notes
- A value of `0` or less from config means the feature is off. Both the idle limit and the cap treat it as "does not apply".
- `staffCapEndsAt` is meant to be evaluated on every request. A customer promoted to staff mid-session is therefore capped from their next request.
- `startedAt` is the sign-in time of the session family, and a refresh keeps it. `lastActive` is the time of the last real request.
- Both time checks use strict `>`. A session is not ended at exactly the limit.
- `now` is injectable, so the checks are easy to test.
