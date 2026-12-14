---
source: tests/support/contract.ts
generated_at: 2026-12-14T08:46:40.627102+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/contract.ts

## Purpose
Automatic contract-checking setup for the HTTP contract test suites. It captures every response a test receives through supertest and, after each test, judges all of them against `openapi.yaml` via `assertResponseMatchesContract`. This means responses used only for setup (a login, a seed write) are checked too, with no explicit assertion at the call site.

## Key elements
- **Side-effect import** – used as `import '@tests/contract';`. It exports nothing. Loading it installs the patch and registers the Jest hooks.
- `responsesThisTest` – module-level `Response[]` buffer of responses captured during the current test.
- `SupertestThen` – a type restating the signature of superagent's inherited `.then`, so it can be reassigned.
- `patchSupertestThen()` – replaces `supertest.Test.prototype.then`, which every `await api()...` call resolves through whatever the HTTP verb. The replacement pushes each response into `responsesThisTest`, then calls the caller's `onFulfilled`. It is invoked once at load.
- `beforeEach` – resets `responsesThisTest` to empty.
- `afterEach` – runs `assertResponseMatchesContract` on every captured response. A mismatch fails the `it()` that produced it.

## Relationships
- **`tests/support/response-contract.ts`** – the actual judge, with orval-generated strict per-status Zod schemas. This file only supplies the automatic wiring and calls `assertResponseMatchesContract` from it.
- **`tests/support/stub.ts`** – `asStub` is the one cast used to make `Test.prototype.then` readable and writable.
- **Contract test files** (`src/modules/notes/tests/contract/api.contract.test.ts`, `src/modules/site/tests/contract/operator.contract.test.ts`, `tests/contract/authorization-contract.test.ts`, `tests/contract/config.contract.test.ts`, `tests/contract/etag-on-every-answer-core.test.ts`, `tests/contract/idempotency.test.ts`, `tests/contract/request-contract.test.ts`, `tests/contract/system.test.ts`, `tests/contract/unknown-query-params.test.ts`, `tests/contract/write-methods.test.ts`) – these are the suites that use it, so their responses are judged automatically.

## Notes
- It patches a shared prototype, but this is scoped per test file: Jest gives each test file its own module registry, so the patch runs only in files that import it.
- Failures surface from `afterEach`, not at the request line.
- Only responses that resolve through `.then` are captured. Rejected requests go to `onRejected` unchanged and are not recorded.
- The `unicorn/no-thenable` ESLint rule is disabled on the patch line on purpose, because it patches an existing thenable rather than creating one.
- The fuzz suite (`tests/fuzz/endpoints.fuzz.test.ts`) deliberately does not import this file. It calls `assertResponseMatchesContract` directly so the failure is thrown inside `fast-check`'s property function and shrinks to the smallest failing input.
