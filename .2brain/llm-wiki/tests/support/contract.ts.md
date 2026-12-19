---
source: tests/support/contract.ts
source_sha256: 3767573dc59545f182f42454523775058dfc7b0ef581cc1fdb4573d3f505ec03
context_sha256: 9615927290cfaba474236f7f5fba33a5569c3622a6def3b87b5fa54ab6acdb20
generated_at: 2026-12-19T04:44:21.458087+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/contract.ts

## Purpose
Jest setup file that automatically checks every HTTP response a contract-suite test receives against `openapi.yaml`. It captures responses by patching supertest, then judges them in a shared `afterEach`. This means responses a test only used for setup (a login, a seed write) are checked too, with no per-call assertion needed.

Usage is a side-effect import only: `import '@tests/contract';`.

## Key elements
- `responsesThisTest` — module-level array of `Response` objects captured during the current test.
- `SupertestThen` — a type restating the signature of supertest's inherited `.then`, because `@types/supertest` declares it as a class member.
- `patchSupertestThen()` — replaces supertest's `Test.prototype.then`, the method every `await api()...` resolves through. The replacement pushes each response into `responsesThisTest`, then calls the caller's `onFulfilled` (or returns the response). The patch is installed once, when the module loads.
- `beforeEach` hook — resets `responsesThisTest` to empty.
- `afterEach` hook — runs `assertResponseMatchesContract` on every captured response. A failure is attributed to the `it()` that produced it.

## Relationships
- `tests/support/response-contract.ts` — the actual judge. It holds the orval-generated, strict per-status Zod schemas, and this file only calls `assertResponseMatchesContract` from it. Suites that need the judge to throw inside a `fast-check` property function (so a mismatch shrinks) skip this file and call the judge directly.
- `tests/support/stub.ts` — `asStub` casts the supertest prototype to a writable `{ then }` shape. This is the file's only cast.
- Contract test files import it (via `@tests/contract`) to get automatic checking:
  - `tests/contract/authorization-contract.test.ts`
  - `tests/contract/config.contract.test.ts`
  - `tests/contract/etag-on-every-answer-core.test.ts`
  - `tests/contract/idempotency.test.ts`
  - `tests/contract/request-contract.test.ts`
  - `tests/contract/system.test.ts`
  - `tests/contract/unknown-query-params.test.ts`
  - `tests/contract/write-methods.test.ts`
  - `src/modules/notes/tests/contract/api.contract.test.ts`
  - `src/modules/site/tests/contract/operator.contract.test.ts`

## Notes
- The patch changes a shared prototype. It is scoped safely because Jest gives each test file its own module registry, so it applies only to files that import this one.
- The `unicorn/no-thenable` ESLint rule is disabled on the patch line on purpose, since it patches an existing thenable and doesn't create one.
- Only responses that go through `.then` (i.e. are awaited) are captured. Each response is judged after the test body finishes, not at the call site.
