---
source: src/modules/account/domain/session-proof.ts
source_sha256: 08cd3592ce444e7f50afd3c78f3b9c6568e632a0185c566f8ddf70baa48b1dcd
context_sha256: 8bf9ac1f7b195219553a47bfce642ef9d589b6f965bdcdde6fd4e75b86ffd334
generated_at: 2026-12-19T06:17:36.315497+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/domain/session-proof.ts

## Purpose
Pure, I/O-free rules about what a session's `amr` (authentication methods references, RFC 8176) claims: which values this app mints, how proofs accumulate, and when a first session must be refused for lacking a second factor. Every mint path shares it, so the rules live in one place.

## Key elements
- **`AMR`**: the `amr` values a session can claim.
  - `password` is `'pwd'`.
  - `otp` is `'otp'`, meaning a second-factor code was verified.
  - `email` is `'email'`, meaning a mailed step-up code was verified. This is the app's own value, not a registered one. A mailed code is not a second factor, so it does not use `otp`.
- **`withProofs(carried, ...added)`**: returns the carried proofs plus the added ones. Each proof appears once, in the order first seen.
- **`firstSessionRefused(armed, amr)`**: returns a refusal when the account has a second factor armed and `amr` does not include `AMR.otp`.

## Relationships
The neighbor list covers the account controllers (`post-login.ts`, `post-login-2fa.ts`, `post-signup.ts`, `post-password-change.ts`, `post-2fa-confirm.ts`, `post-2fa-disable.ts`, `post-2fa-method-remove.ts`), `src/modules/account/services/reauth.ts`, `src/modules/account/session/mint-guard.ts`, `src/modules/account/domain/index.ts`, `src/modules/account/tests/factories.ts` and `src/modules/account/tests/unit/session-proof.test.ts`. The file itself imports nothing, so these links are inferred from the file's stated role and the graph. Its header points to a doc on the mint guard.
- The mint-guard, controllers and reauth service are the likely consumers of these rules, since the header says every mint path shares them.
- `src/modules/account/domain/index.ts` is a neighbor, probably as a re-export point.
- `src/modules/account/tests/unit/session-proof.test.ts` is the unit test for this file. `src/modules/account/tests/factories.ts` is also a neighbor.

## Notes
- `firstSessionRefused` applies only to a FIRST session. A re-mint continues a session that already passed, so it is never asked this.
- Only `AMR.otp` satisfies the check. `email` and `pwd` proofs do not.
- `withProofs` takes `string[]` and returns a new array. It does not mutate `carried`.
