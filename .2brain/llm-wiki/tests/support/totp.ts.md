---
source: tests/support/totp.ts
source_sha256: 1ad78e5f1a0aedeb43dc4199fa92662877ad453e156280dc5452e0ce2574ef2d
context_sha256: 5cf51134b49ce6e9f3fa52a39308ced6380d7f0b4d4f7da088cc9543bc495338
generated_at: 2026-12-29T06:46:34.681090+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/totp.ts

## Purpose
Test helper that produces the TOTP code a real authenticator app would show for a given secret. It lets the account module's contract and integration tests enrol and use two-factor authentication without waiting for real 30-second time steps.

## Key elements
- `codeFor(secret, stepsFromNow): Promise<string>`: the only export. It wraps `otplib`'s `generate`, setting `epoch` to the current time in seconds plus `stepsFromNow * 30`.
  - `secret` is the enrolled TOTP secret.
  - `stepsFromNow` is how many 30-second RFC 6238 steps ahead of now to mint the code for. It has no default.

## Relationships
- It is imported by the account module tests listed below. They cover two-factor, OAuth, step-up OTP, session and login behaviour:
  - `src/modules/account/tests/contract/` (`oauth.contract.test.ts`, `two-factor.contract.test.ts`)
  - `src/modules/account/tests/integration/` (authenticator-removed-outbox, held-requests, link-crash-window, login-restore, revocation-causes, session-epoch, session-held, session-modes, session-remint-amr, step-up-otp, two-factor-concurrency, two-factor-trail, two-factor)
- It depends only on `otplib`. The server-side verification it targets lives elsewhere.

## Notes
- Choose `stepsFromNow` deliberately:
  - Use `0` ("now") for the code that confirms a fresh enrollment.
  - Use `1` for every code minted after that confirm. The "now" step is already spent, and replay protection would reject reusing it.
- A code one step ahead verifies immediately because the server's `epochTolerance` is symmetric (past and future). No real 30-second wait is needed.
- The time source is `Date.now()`, so codes depend on the real clock.
