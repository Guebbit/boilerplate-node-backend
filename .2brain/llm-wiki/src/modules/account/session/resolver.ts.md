---
source: src/modules/account/session/resolver.ts
source_sha256: 33a15dae2e3d0e13c8acd219bf6fbb4b839c8a4046a69cf0b29c662967990917
context_sha256: d79ca269459980c245a69910cdf14b67daa7ce075f692853860725550f4418d0
generated_at: 2026-12-25T00:04:41.697894+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/resolver.ts

## Purpose
Defines the account module's implementation of the kernel's `AuthResolver` port, which answers "who is making this request" by turning a presented credential into the `AuthContext` a guard checks. It does no credential interpretation itself. It delegates to whichever session strategy the deployment runs.

## Key elements
- `accountAuthResolver: AuthResolver`: the only export. Each member delegates to the strategy returned by `activeStrategy()`, which is called on every invocation:
  - `fromBearer(token, options)` calls `resolveBearer`.
  - `fromCookie(token, options)` calls `resolveCookie`.
  - `watchCookie(token)` calls the strategy's `watchCookie`.
  - `cookieAuthenticates()` returns the strategy's `cookieAuthenticates` flag.
  - `clearDeadCookie(response)` calls `destroyCredentialCookie(response)` directly. It does not go through the strategy.

## Relationships
- `src/kernel/authentication.ts`: provides the `AuthResolver` type this object implements.
- `src/modules/account/module.ts`: registers `accountAuthResolver` through `registerAuthResolver` in its `onRegistered` hook, not at import time.
- `./strategy`: supplies `activeStrategy()`, which holds the real credential-resolution logic.
- `./cookies`: supplies `destroyCredentialCookie`, used to clear a dead cookie.
- `src/modules/account/tests/unit/session-strategy.test.ts`: a neighbor in the dependency graph, most likely covering the strategy side. The file content shows no direct interaction.

## Notes
- Failure outcomes, as documented in the source:
  - A bad credential resolves a miss.
  - A valid credential whose user no longer exists resolves `undefined`.
  - An outage rejects.
- The guard answers the first two with the same `401`, so a caller can't tell whether an account exists. The difference survives only in the miss reason the guard counts and audits.
- A dead cookie is cleared in either case, and the request continues as a guest.
- Because `activeStrategy()` is called per call, the strategy is chosen at call time, not captured when the module loads.
- The shared meaning of a proof lives in `./auth-context`. The module docs point to `docs/modules/account-sessions.md#choosing-the-session-mode` for choosing the session mode.
