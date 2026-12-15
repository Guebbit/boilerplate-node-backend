---
source: src/modules/account/domain/session-proof.ts
generated_at: 2026-12-14T11:13:35.379940+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/domain/session-proof.ts

## Purpose
Pure, I/O-free rules about what a session's `amr` (authentication methods references, RFC 8176) claims. It defines the proof values this app mints, how proofs are combined, and when a first session must be refused for lacking a second factor. Every mint path shares it, so the rules live in one place.

## Key elements
- `AMR` — constant map of the proof values a session can claim:
  - `password` → `'pwd'`: the password was checked.
  - `otp` → `'otp'`: a second-factor code was verified.
  - `email` → `'email'`: a mailed step-up code was verified.
- `withProofs(carried, ...added)` — returns the carried proofs plus the added ones. Each proof appears once, in the order first seen.
- `firstSessionRefused(armed, amr)` — returns a boolean that is true when the account has a second factor armed and `amr` does not include `AMR.otp`.

## Relationships
The file's own docs point to `docs/modules/account-sessions.md#the-mint-guard`. The neighbor list includes these consumers, which are the mint paths the module doc describes:
- Controllers `src/modules/account/controllers/post-login.ts`, `post-login-2fa.ts`, `post-signup.ts`, `post-password-change.ts`, `post-2fa-confirm.ts`, `post-2fa-disable.ts` and `post-2fa-method-remove.ts`.
- `src/modules/account/services/reauth.ts`.
- `src/modules/account/session/mint-guard.ts`.

Other neighbors:
- `src/modules/account/domain/index.ts` is part of the domain module's surface.
- `src/modules/account/tests/unit/session-proof.test.ts` covers the rules.
- `src/modules/account/tests/factories.ts` is also a neighbor.

The file has no imports of its own, so it depends on nothing.

## Notes
- `AMR.email` is this app's own value, not a registered RFC 8176 one. A mailed code is deliberately not `otp`, because `otp` means a second factor here. An email step-up therefore never satisfies `firstSessionRefused`.
- `firstSessionRefused` applies only to a first session. A re-mint continues a session that already passed, so callers should not ask it of one.
- `AMR.password` maps to `'pwd'`, while the other two keys match their values.
