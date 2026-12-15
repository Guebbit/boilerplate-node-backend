---
source: tests/support/totp.ts
source_sha256: 1ad78e5f1a0aedeb43dc4199fa92662877ad453e156280dc5452e0ce2574ef2d
context_sha256: e480c8d86371bdfe7ad6cd7d3ba235f8b4a5e40d187e09363eb953e3da581399
generated_at: 2026-12-14T13:34:00.477508+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/totp.ts

## Purpose
A test helper that produces the one-time code a real authenticator app would show for a given TOTP secret. It lets two-factor tests confirm enrollments and complete challenges without waiting for real 30-second windows.

## Key elements
- `codeFor(secret, stepsFromNow): Promise<string>` is the only export. It calls `generate` from `otplib` with the given `secret` and an `epoch` of now (in seconds) plus `stepsFromNow * 30`. It returns a promise, so callers must resolve it before using the code.

## Relationships
- Many tests import it: the account contract tests (`oauth`, `two-factor`), the account integration tests (`two-factor`, `two-factor-concurrency`, `two-factor-trail`, `step-up-otp`, `session-*`, `login-restore`, `revocation-causes`, `link-crash-window`), the api-keys test `revoked-by-authenticator-removal`, and the journey tests `an-accounts-whole-security-life` and `social-login-with-a-second-factor`.
- It depends only on `otplib`.

## Notes
- `stepsFromNow` has no default, so each caller has to choose a step on purpose.
  - Use step `0` ("now") for the code that confirms a fresh enrollment.
  - Use step `1` for every code minted after that confirm. The "now" step is already spent, and replay protection would reject reusing it.
- The server's `epochTolerance` is symmetric (past and future), so a code one step ahead verifies immediately. That avoids a real 30-second wait.
- The 30-second step size is hardcoded.
