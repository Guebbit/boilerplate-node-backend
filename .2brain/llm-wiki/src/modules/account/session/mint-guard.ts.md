---
source: src/modules/account/session/mint-guard.ts
source_sha256: 701e69b58564bbc4a1aa7580e814ac37635254b5b3e7ec6bad3f8e0b51465331
context_sha256: 453cd62847274038041d20ad2b99149ab22917f3115f2778867e70d7e55701d9
generated_at: 2026-12-25T00:04:35.602923+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/mint-guard.ts

## Purpose
Enforces session preconditions at the point a session is minted, not only where a login flow branches. Both session modes call these guards from `issue`; a re-mint runs only the epoch check (`assertProofCurrent`). The file defines two guard functions and the error each throws.

## Key elements
- **`SecondFactorRequiredError`**: extends `Error`, with `name` set to `'SecondFactorRequiredError'` and a public `userId`. It is thrown when a first session is about to be minted for an account with a second factor armed, on a proof that carries none.
- **`assertSecondFactor(user, amr)`**: takes `user.id`, an optional `user.twoFactorEnabledAt`, and the proof's `amr` list. It throws `SecondFactorRequiredError` if `firstSessionRefused(Boolean(user.twoFactorEnabledAt), amr)` is true. The doc says the proof must carry `otp` when the account is armed.
- **`StaleProofError`**: extends `SessionEndedError`, with `name` `'StaleProofError'` and a public `userId`. It is thrown when the account's epoch has passed the proof's epoch. Examples are a password change or a logout everywhere that landed while the request was in flight. A route that doesn't map it itself answers the plain 401, inherited from `SessionEndedError`.
- **`assertProofCurrent(user, epoch)`**: takes `user.id`, an optional `user.tokensValidAfter`, and the `epoch` (ms) the proof was checked under. It throws `StaleProofError` if `sessionEnded(epoch, user)` is true.

## Relationships
- `../domain/session-proof` provides `firstSessionRefused`, which holds the actual second-factor decision.
- `../domain/epoch` provides `sessionEnded`, which holds the actual epoch comparison.
- `@infrastructure/http/errors` provides the `SessionEndedError` base class that `StaleProofError` extends. This is what yields the 401 default.
- The session strategies (`cookie-strategy.ts`, `jwt-strategy.ts`) are the `issue` callers described in the module doc. `jwt.ts` sits in the same session folder.
- The module doc says login paths branch to the second-factor challenge before minting. `post-login.ts`, `post-reauth.ts` and `get-oauth-callback.ts` are login-side neighbors. The file content doesn't show how they use the guard.
- `session-mint-guard.test.ts` and `session-modes.test.ts` are the integration tests for this behavior.
- The remaining neighbors (`account-deletion.ts`, `caller.ts`, `oauth.ts`, `verification.ts`) are not referenced in the file. Their link to it isn't visible here.

## Notes
- `assertSecondFactor` is a backstop. No login path should reach the mint without the challenge, so this error catches a path that forgot to branch to it.
- `assertProofCurrent` also runs on re-mints, because a session that ended may not be continued.
- The epoch is read off the account the mint has just loaded. This is so a password change committed between the check and the mint is seen.
- `StaleProofError`'s doc also covers a credential write about to land on a stale proof, not only session minting.
- Further background is in `docs/modules/account-sessions.md#the-mint-guard`.
