---
source: tests/support/contract.ts
source_sha256: 3767573dc59545f182f42454523775058dfc7b0ef581cc1fdb4573d3f505ec03
context_sha256: 364aa5803eb0fa1b14dec176a426b51c9395b87da0d9ba9802b1c7322ee3b203
generated_at: 2026-12-19T06:32:22.047213+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/contract.ts

## Purpose
A Jest setup file that automatically checks every HTTP response a test receives over `api()` against the OpenAPI contract. The actual judging is done by `tests/support/response-contract.ts`. This file only adds the wiring, so a response is checked even if no one wrote an explicit assertion for it, such as a login or seed call used only for setup. Contract suites use it with `import '@tests/contract';` and nothing else.

## Key elements
- `responsesThisTest`: module-level array of responses captured during the current test.
- `SupertestThen`: type that restates the signature of supertest's inherited `.then`, so the file can reassign it.
- `patchSupertestThen()`: replaces `supertest.Test.prototype.then`, which every `await api()...` call resolves through. The replacement pushes each response onto `responsesThisTest` and then calls the caller's `onFulfilled` handler. It uses `asStub` to get past the class-member typing. It is called once when the module loads.
- `beforeEach`: empties `responsesThisTest`.
- `afterEach`: calls `assertResponseMatchesContract` on each captured response. A mismatch fails the `it()` that produced the response.

## Relationships
- Imports `assertResponseMatchesContract` from `./response-contract`, the orval-generated, strict per-status Zod schemas that serve as the judge.
- Imports `asStub` from `./stub` for the prototype cast.
- The contract test files for the account, antibot, api-keys, audit-logs, locales and notes modules listed as neighbors import `@tests/contract`. This installs the patch and hooks in each of those files.

## Notes
- The patch changes a shared prototype. It stays contained because Jest gives each test file its own module registry, so it only runs in files that import `@tests/contract`.
- Responses are judged only in `afterEach`, not at the call site. The failure is attributed to the test, not to the line that made the request.
- The patch covers only responses that resolve through `.then`, meaning awaited calls.
- An `eslint-disable` for `unicorn/no-thenable` is intentional, because the code patches an existing thenable and doesn't create a new one.
- The fuzz suite does not import this file. It calls `assertResponseMatchesContract` directly so a mismatch throws inside `fast-check`'s property function and shrinks to the smallest failing input.
