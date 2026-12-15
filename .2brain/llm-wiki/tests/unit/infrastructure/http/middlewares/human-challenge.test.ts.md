---
source: tests/unit/infrastructure/http/middlewares/human-challenge.test.ts
source_sha256: 8c2f3d08caf172f74389d8a942d261e378658103bfcfa0d0cebca09883d3fc23
context_sha256: 546659ff55c424293fd6458a69df5dc1c794ab8636be417401c5e69d1a019f33
generated_at: 2026-12-14T13:47:17.009954+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/human-challenge.test.ts

## Purpose
Unit tests for `humanChallengeGate`, the middleware that `signup`/`reset`/`contact` mount as "rung 3" of the anti-bot defence. Provider selection is covered elsewhere (`tests/unit/infrastructure/adapters/antibot-providers/index.test.ts`). This suite covers the HTTP behaviour around it: which header is read, what a refusal returns, and the rule that when the gate is off it does nothing, not even read a header.

## Key elements
- `afterEach` — clears `NODE_ANTIBOT_TURNSTILE_SECRET` and calls `jest.restoreAllMocks()`, so no state leaks into other suites.
- `makeRequest(token?)` — builds a stub `POST /contact` request from `203.0.113.10`. Its `header()` returns `token` only for `antibot-challenge-token`.
- Test cases in `describe('humanChallengeGate')`:
  - **Off by default:** with `NODE_ANTIBOT_PROVIDER` unset, `next()` is called once and `header` is never called.
  - **No token:** with the `turnstile` provider and no token, the gate answers 403 and doesn't call `next()`.
  - **Valid token:** a mocked `fetch` returning `{ success: true }` leads to `next()`.
  - **Redirects and size:** `fetch` is called with `redirect: 'error'`. A response body over 1 MiB (1,048,577 characters) is refused with 403, even though it says `success: true`.
  - **Failed verification (`it.each`):** `success: false`, or a 503 whose body says `success: true`, gives 403 and no `next()`.
  - **Provider error:** a rejected `fetch` gives 403 and no `next()`.

## Relationships
- Tests `humanChallengeGate` from `@infrastructure/http/middlewares/human-challenge` (`src/infrastructure/http/middlewares/human-challenge.ts`).
- `tests/support/environment.ts` — `setEnvironment` sets `NODE_ANTIBOT_PROVIDER` and `NODE_ANTIBOT_TURNSTILE_SECRET` for each case.
- `tests/support/express.ts` — `makeResponseStub` supplies the response stub whose `status` is asserted.
- `tests/support/stub.ts` — `asStub<Request>` casts partial objects to Express `Request`.

## Notes
- The tests mock `globalThis.fetch` with `jest.spyOn`, so no real Cloudflare call is made.
- The gate is not awaited. The tests wait for it to finish with `await new Promise(process.nextTick)` or a 50 ms `setTimeout`.
- Every failure path is asserted as a refusal ("never a pass"): a provider error, an oversized body and a non-200 status all lead to 403.
- `afterEach` resets only the Turnstile secret. Each test sets `NODE_ANTIBOT_PROVIDER` itself.
