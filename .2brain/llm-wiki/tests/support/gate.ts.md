---
source: tests/support/gate.ts
source_sha256: 1e7eb20de846199ca4d7d9484b0ad9994489b3beb438b9d4337df02dcec6a3d9
context_sha256: c4ddc3fd467a25cbc8c6a282545a4a1d31aad22daa22d7c60bd5abed833456be
generated_at: 2026-12-29T06:43:32.746076+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/gate.ts

## Purpose
Test helpers for hand-settled promises. They let an integration test pause one step of a request, run another request while it waits, then resume the first. This makes race and ordering scenarios deterministic.

## Key elements
- `gate()` returns `{ promise, open }`. `promise` resolves with `undefined` once `open()` is called. Nothing else settles it.
- `gated()` builds a gate for a single call. It returns:
  - `reached`: a promise that resolves when the gated point is hit.
  - `release`: lets the held step continue.
  - `before(real)`: wraps an async function. Calling the wrapper opens `reached` immediately, then waits for `release` before calling `real(...args)`. The real function does not run until release.
  - `after(real)`: wraps an async function. It calls `real` straight away. When `real` resolves, it opens `reached`, then waits for `release` before returning the result. The real work is done, but the caller does not see the answer until release.

## Relationships
The listed neighbors are the files that depend on this module. They are the account, api-keys, personal-tokens and webhooks integration tests, plus the account test factories. They use `gate`/`gated` to hold one step of a request (a wrapped dependency call) while a second request runs. Examples are the account tests for held requests, the email-change freeze, the link crash window and undo, and the personal-token creation race. This file imports nothing.

## Notes
- `before` and `after` share a single `reached`/`release` pair per `gated()` instance, so each instance gates one call. Create a new `gated()` for each point you want to hold.
- `reached` opens in `before` when the call starts and in `after` when the real function finishes. Tests should `await` it before triggering the competing request.
- If `real` rejects in `after`, the gate is never opened. The rejection passes straight to the caller, and `reached` stays unresolved.
