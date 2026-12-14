---
source: tests/unit/kernel/authentication.test.ts
source_sha256: 1e9d7f7b3cb81bea9ef59793c854a7aac87387bdaf5c77644946c0b4980ba790
context_sha256: 46bc89c983fd07a0c64134a467531fd064cffcf759d7113e19dbeffb1cc3d259
generated_at: 2026-12-14T09:15:49.834041+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/authentication.test.ts

## Purpose
Unit tests for `src/kernel/authentication.ts` covering the "no `account` module in this build" branch, which requires the resolver to stay unset. The header comment says a sibling test file registers a resolver at module load, so this one is kept separate. Jest gives each test file its own module registry, so importing `@kernel/authentication` here without calling `registerAuthResolver` leaves the resolver unset. It also tests the rules for registering resolvers.

## Key elements
- **`describe('... with no resolver registered')`**: imports the kernel directly and never calls `registerAuthResolver`.
  - `resolveBearer`, `resolveCookie` and `watchCookie` each resolve to `{ miss: 'malformed' }`. The result is a guest, not an error or an outage.
  - `cookieAuthenticatesRequests()` returns `false` instead of throwing. The comment says `getAuth` asks this on every cookie-carrying request.
- **`freshKernel()`**: helper that loads a new copy of `@kernel/authentication` inside `jest.isolateModulesAsync`. Each case starts with no resolver installed. It throws if the module did not load.
- **`makeResolver()`**: builds a stub `AuthResolver` (`fromBearer`, `fromCookie`, `watchCookie`, `cookieAuthenticates`, `clearDeadCookie`) that answers nobody. Only its identity matters to the tests.
- **`describe('a second sign-in module')`**:
  - A second, different `registerAuthResolver` call throws `'two sign-in modules installed'`.
  - Registering the same resolver instance again does not throw.
  - `registerCredentialResolver` with a different second resolver (`fromBearerToken`) also throws `'two sign-in modules installed'`.

## Relationships
- Tests `src/kernel/authentication.ts` through the `@kernel/authentication` alias. It imports the `AuthResolver` type and the functions `resolveBearer`, `resolveCookie`, `watchCookie`, `cookieAuthenticatesRequests`, `registerAuthResolver` and `registerCredentialResolver`.

## Notes
- The top-level `describe` relies on Jest's per-test-file module registry, so the resolver is unset only because this file never registers one. Adding a registration at module scope would break that test.
- Registration tests must use `freshKernel()` rather than the top-level imports. This stops registrations leaking between cases.
