---
source: tests/support/contract.ts
generated_at: 2026-12-14T13:24:55.075504+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/contract.ts

## Purpose
A Jest setup module that automatically checks every HTTP response a contract test receives against `openapi.yaml`. Test files opt in with `import '@tests/contract';`. It captures responses by patching supertest, so setup calls such as logins and seed writes are checked too, not only the ones a test asserts on. The actual judging is done by `./response-contract`. This file only wires it in.

## Key elements
- `responsesThisTest`: module-level array of the `Response` objects captured during the current test.
- `SupertestThen`: a local type restating the signature of supertest's inherited `.then`, because `@types/supertest` declares it as a class member.
- `patchSupertestThen()`: replaces `supertest.Test.prototype.then`. The replacement pushes each response onto `responsesThisTest`, then calls the caller's `onFulfilled`. It uses `asStub` to get a reassignable view of the prototype. An eslint `unicorn/no-thenable` disable is in place, since it patches an existing thenable.
- Top-level `patchSupertestThen()` call: installs the patch when the module loads.
- `beforeEach`: clears `responsesThisTest`.
- `afterEach`: runs `assertResponseMatchesContract` on each captured response. A mismatch fails the `it()` that produced the response.

## Relationships
- Imports `assertResponseMatchesContract` from `./response-contract`, which holds the per-status Zod schemas that act as the judge.
- Imports `asStub` from `./stub` for the one cast.
- The listed contract tests are the consumers: the `src/modules/*/tests/contract/*.contract.test.ts` files for account, antibot, api-keys, audit-logs, locales and notes. Each pulls this file in via `@tests/contract`.

## Notes
- The patch changes a shared prototype, but Jest gives each test file its own module registry. It therefore applies only to files that import this module.
- Checking happens in `afterEach`, not at the call site. Failures are reported against the test as a whole, not the line that made the request.
- The patch hooks `.then`, so a request is only captured if it is awaited or otherwise resolved through `.then`.
- The fuzz suite does not import this file. It calls `assertResponseMatchesContract` directly so a mismatch throws inside `fast-check`'s property function and shrinks to the smallest failing input.
