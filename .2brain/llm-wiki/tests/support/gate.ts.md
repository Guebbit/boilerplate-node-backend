---
source: tests/support/gate.ts
source_sha256: 1e7eb20de846199ca4d7d9484b0ad9994489b3beb438b9d4337df02dcec6a3d9
context_sha256: 365ca7e97bed239ba45d73437e892c0ac51228d8f3ad0aa1db4fc3a6bfdcfe98
generated_at: 2026-12-25T00:52:28.366573+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/gate.ts

## Purpose
Test helpers for hand-settled promises. A test uses them to hold one step of a request in flight while another request lands, which makes race conditions deterministic.

## Key elements
- `gate()` returns `{ promise, open }`. `promise` is a `Promise<undefined>` that resolves only when `open()` is called.
- `gated()` builds a gate for a single call and returns:
  - `reached`: a promise that resolves once the gated point is hit.
  - `release`: a function that lets the held step continue.
  - `before(real)`: wraps an async function. Calling the wrapper opens `reached` immediately, then waits for `release` before calling `real(...args)`. So `reached` means "the call was made", and the real function has not yet run.
  - `after(real)`: wraps an async function. It calls `real` straight away, and once `real` resolves it opens `reached`. It then waits for `release` before handing back the result. So `reached` means "the real function finished".

## Relationships
The neighbors are test files that use these helpers to stage races:
- `src/modules/account/tests/integration/held-requests.test.ts`
- `src/modules/account/tests/integration/session-held.test.ts`
- `src/modules/api-keys/tests/integration/revoked-by-account.test.ts`
- `src/modules/personal-tokens/tests/integration/creation-race.test.ts`
- `src/modules/account/tests/factories.ts`

I can't see these files, so this page doesn't say which helpers each one calls or how.

## Notes
- `before` and `after` are generic over the wrapped function's arguments and result type, so wrapping keeps the original signature. The wrapped function must return a `Promise`.
- A `gated()` instance is single-use. Its `reached` and `release` gates are one-shot, and nothing resets them.
- `after` waits for `release` only after `real` has resolved. If `real` rejects, `reached` is never opened and the rejection passes straight through.
