---
source: src/modules/account/session/resolver.ts
source_sha256: 9ae7fcf0b1a324715ccd761ff2947d03dbc49e0ead3726c4775c636ecd9f0832
context_sha256: d79ca269459980c245a69910cdf14b67daa7ce075f692853860725550f4418d0
generated_at: 2026-12-29T06:25:57.706511+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/resolver.ts

## Purpose
Defines `accountAuthResolver`, the account module's implementation of the kernel's `AuthResolver` port. It turns a presented credential (bearer token or cookie) into the `AuthContext` a guard checks. It does this by delegating to whichever session strategy the deployment runs.

## Key elements
- **`accountAuthResolver`** (the only export), an `AuthResolver` with these members:
  - `fromBearer(token, options)` calls `activeStrategy().resolveBearer(token, options)`.
  - `fromCookie(token, options)` calls `activeStrategy().resolveCookie(token, options)`.
  - `watchCookie(token)` calls `activeStrategy().watchCookie(token)`.
  - `cookieAuthenticates()` returns `activeStrategy().cookieAuthenticates`.
  - `clearDeadCookie(response)` calls `destroyCredentialCookie(response)`.

## Relationships
- **`src/kernel/authentication.ts`**: supplies the `AuthResolver` type this object implements.
- **`src/modules/account/module.ts`**: installs the resolver through `registerAuthResolver` in its `onRegistered` hook, not at import time.
- **`./strategy`**: `activeStrategy()` is looked up on each call. The strategy decides what a credential means.
- **`./cookies`**: `destroyCredentialCookie` clears a dead cookie.
- **`src/modules/account/tests/unit/session-strategy.test.ts`**: a neighbor in the dependency graph. The file doesn't show how it relates to this resolver.
- The file also references `./auth-context`, which defines what a proof means and is shared. It is not imported here.

## Notes
- Failure semantics, as documented in the file:
  - A bad credential resolves a miss.
  - A valid credential whose user is gone resolves `undefined`.
  - An outage rejects.
- On a bearer, the guard answers the first two with the same `401`, except on a `security: []` operation. A caller therefore can't tell whether an account exists.
- Only the logs and counters tell the cases apart. A miss is counted and logged under its reason. A gone user is only logged, as `nobody` (for a cookie stream, `not_authenticated`).
- A dead cookie is cleared and the request continues as a guest.
- The strategy is resolved lazily on every call, so the resolver itself holds no strategy state.
- Session mode selection is documented in `docs/modules/account-sessions.md#choosing-the-session-mode`.
