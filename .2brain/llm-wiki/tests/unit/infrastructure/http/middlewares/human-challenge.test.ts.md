---
source: tests/unit/infrastructure/http/middlewares/human-challenge.test.ts
source_sha256: 8c2f3d08caf172f74389d8a942d261e378658103bfcfa0d0cebca09883d3fc23
context_sha256: 546659ff55c424293fd6458a69df5dc1c794ab8636be417401c5e69d1a019f33
generated_at: 2026-12-14T09:04:40.950104+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/human-challenge.test.ts

## Purpose
Unit tests for `humanChallengeGate`, the middleware that `signup`, `reset` and `contact` routes mount as the "rung 3" human check. Provider selection is tested elsewhere (`tests/unit/infrastructure/adapters/antibot-providers/index.test.ts`); this suite covers the HTTP behavior around it: which header is read, what a refusal returns, and that the gate does nothing when disabled.

## Key elements
- `afterEach` — clears `NODE_ANTIBOT_TURNSTILE_SECRET` and calls `jest.restoreAllMocks()` so provider selection and `fetch` spies do not leak into other suites.
- `makeRequest(token?)` — builds a stub `POST /contact` request from `203.0.113.10`. Its `header()` returns `token` only for `antibot-challenge-token`.
- Test cases in `describe('humanChallengeGate')`:
  - **Off by default:** with `NODE_ANTIBOT_PROVIDER` unset, `next()` is called once and `header` is never read.
  - **No token:** with provider `turnstile` and no token, responds 403 and does not call `next()`.
  - **Valid token:** with `fetch` mocked to return `{ success: true }`, `next()` is called once.
  - **Request options and size cap:** the verification `fetch` is called with `redirect: 'error'`. A response over 1 MiB (1,048,577 chars of padding) is refused with 403 even though its body says `success: true`.
  - **`it.each` refusals:** a body with `success: false`, and a 503 response whose body says `success: true`. Both give 403.
  - **Provider throws:** a rejected `fetch` (`network down`) gives 403, never a pass.

## Relationships
- `src/infrastructure/http/middlewares/human-challenge.ts` — the module under test (`humanChallengeGate`).
- `tests/support/stub.ts` — `asStub<Request>` creates partial Express request stubs.
- `tests/support/express.ts` — `makeResponseStub()` supplies the response stub, whose `status` is asserted on.
- `tests/support/environment.ts` — `setEnvironment()` sets `NODE_ANTIBOT_PROVIDER` and `NODE_ANTIBOT_TURNSTILE_SECRET` for each case.

## Notes
- The gate is called synchronously and is not awaited. Tests wait for the async verification to finish with `await new Promise(process.nextTick)`, or with a 50 ms `setTimeout` in the cases that read a response body.
- Every failure path (missing token, `success: false`, non-200, oversized body, thrown error) is expected to fail closed with 403.
- The Turnstile tests mock the global `fetch`, so no network calls are made.
- The `afterEach` resets only the Turnstile secret. `NODE_ANTIBOT_PROVIDER` is not reset there.
