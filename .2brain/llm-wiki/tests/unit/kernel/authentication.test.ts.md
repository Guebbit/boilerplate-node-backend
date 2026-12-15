---
source: tests/unit/kernel/authentication.test.ts
source_sha256: 1e9d7f7b3cb81bea9ef59793c854a7aac87387bdaf5c77644946c0b4980ba790
context_sha256: 46bc89c983fd07a0c64134a467531fd064cffcf759d7113e19dbeffb1cc3d259
generated_at: 2026-12-14T13:59:59.374333+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/authentication.test.ts

## Purpose
Unit tests for `src/kernel/authentication.ts`. They cover the branch where no resolver is registered, which is the "no `account` module in this build" case. The file is kept separate from any test that registers a resolver at module load. Jest gives each test file its own module registry, so the kernel's resolver stays unset here. The file also tests the rules for registering resolvers.

## Key elements
- **`describe('... with no resolver registered')`**: imports the kernel directly and never calls `registerAuthResolver`.
  - `resolveBearer`, `resolveCookie` and `watchCookie` each resolve to `{ miss: 'malformed' }`. The result is a guest, not an error or an outage.
  - `cookieAuthenticatesRequests()` returns `false` rather than throwing.
- **`freshKernel()`**: loads a new copy of `@kernel/authentication` through `jest.isolateModulesAsync`, so each case starts with no resolver installed. It throws if the isolated module fails to load.
- **`makeResolver()`**: builds a stub `AuthResolver` with `fromBearer`, `fromCookie`, `watchCookie`, `cookieAuthenticates` and `clearDeadCookie`. Every method answers nobody (`malformed` or `false`). Only the object's identity matters to the tests.
- **`describe('a second sign-in module')`**: tests the registration rules.
  - Registering a different `AuthResolver` a second time throws `'two sign-in modules installed'`.
  - Registering the same resolver instance again does not throw.
  - `registerCredentialResolver` (the machine-credential resolver, with `fromBearerToken`) throws the same error when a second one is registered.

## Relationships
- Tests `src/kernel/authentication.ts` through the `@kernel/authentication` alias. It uses `resolveBearer`, `resolveCookie`, `watchCookie`, `cookieAuthenticatesRequests`, `registerAuthResolver` and `registerCredentialResolver`, and imports the `AuthResolver` type.

## Notes
- The no-resolver tests rely on Jest's per-test-file module registry. Do not register a resolver at top level in this file, or the unset-resolver branch is no longer tested.
- The registration tests use `freshKernel()` rather than the top-level import, so registrations in one case cannot leak into another.
- The header comment says `getAuth` asks `cookieAuthenticatesRequests()` on every cookie-carrying request, which is why it must return a plain answer instead of throwing.
- The header comment names `tests/unit/kernel/authorizations.test.ts` as the file that registers a resolver at module load and so cannot reach the no-resolver branch.
