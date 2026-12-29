---
source: src/modules/account/services/verification.ts
source_sha256: 469e69b31a16235e1e7ec08de246d614e83d37ee4cc787aebfa29b5fdfa43ae0
context_sha256: 8a4ce39dbafa4f9d932f5696f56298a8c6a6a7c346deeb79b6a003abeaff72d5
generated_at: 2026-12-29T06:24:35.869872+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/verification.ts

## Purpose
Single place for issuing and mailing email-verification links. It serves two kinds of verification: proving the address an account already has (signup, explicit re-send) and proving the address requested by `POST /account/email-change`. Every flow that starts either one goes through this file, so the two cannot drift. Issuing a link replaces the previous token of the same kind atomically, so the newest email is the one that works.

## Key elements
- `VERIFY_RESEND_SECONDS` (60): seconds between verification emails for one account. The client counts this down on its Resend button.
- `VerifyLinkType` (internal type): union of `EMAIL_VERIFY_TOKEN_TYPE` and `EMAIL_CHANGE_TOKEN_TYPE`.
- `VERIFICATION_TARGETS` (internal): maps each token kind to its frontend route (`verify` or `email-change`) and to the address it proves (`user.email` or `user.pendingEmail`).
- `issueVerificationLink(userId, type, {session, endsAt, address, unverifiedDueAt})`: mints a token through `issueToken` and returns the plaintext.
  - The TTL defaults to `NODE_EMAIL_VERIFY_TTL_MS`.
  - For a never-confirmed account (`unverifiedDueAt`), the link lasts until `unverifiedLinkEndsAt`.
  - `endsAt` caps the TTL.
  - Marked `@internal`, so it is deliberately not exposed on `accountService`.
- `mailVerificationLink(user, context, type, token)`: builds the mail with `verifyRequestEmail` in the recipient's own locale and enqueues it through `sendAccountMail` with `urgent: true`.
  - It resolves without sending if the target address is missing.
  - For unverified accounts it passes `lockAt` and `eraseAt`.
- `sendVerificationEmail(user, context)`: issues an `EMAIL_VERIFY_TOKEN_TYPE` link, then mails it. Signup uses it.
- `requestEmailVerification(user, context)`: wraps `sendVerificationEmail` and records the `AUTH_EMAIL_VERIFY_REQUESTED` audit action. The audit is emitted here and not in the inner function, because signup is not a "request".
- `resendCooldownRemaining(user, type)`: seconds left before another send is allowed, or 0. It is anchored on the live token's `sentAt` from `tokenSentAt`.
- `pacedSend` (internal): applies the cooldown first, then the recipient mailbox budget (`mailRecipientRefusal`), then runs the supplied `send`.
- `requestEmailVerificationFor(userId, context)`: the full handler for `POST /account/email-verification/resend`.
  - It loads the caller's own account and returns 404 if it is missing.
  - It returns 409 `EMAIL_ALREADY_VERIFIED` if the account is already verified.
  - Otherwise it runs a paced send to the stored address and returns `{ resendAfter: VERIFY_RESEND_SECONDS }` with 200.
- `withdrawIfSessionsEnded` (internal): re-reads the account after a link is issued and takes the link back before it is mailed if the sessions have ended since the request was let in. It throws `StaleProofError`. It does nothing when there is no `sessionEpoch`, such as for a personal token. The visible code stops partway through this function.

## Relationships
- **`../config`**: supplies `accountConfig()` (the TTL), `unverifiedEraseAt` and `unverifiedLinkEndsAt`.
- **`../emails`**: supplies `verifyRequestEmail`, `recipientLocale` and `greetableName` for building the mail.
- **`../cooldown`**: supplies `cooldownRemaining` and `resendTooSoon`, which produces the too-soon rejection.
- **`../mail-budget`**: `mailRecipientRefusal` limits mail to a given recipient, and a refusal is counted against the caller.
- **`../audit`** and **`@infrastructure/observability/audit`**: `accountAuditActions` names the action and `recordAudit` emits it.
- **`@infrastructure/http/response`**: `generateSuccess` and `generateReject` build the response objects.
- **`@infrastructure/i18n`**: `t()` provides translated messages.
- **`../domain`** and **`../domain/epoch`**: the file imports `emailChangeNext`, `emailChangeStateOf` and `sessionEnded`. The visible portion does not show their use.
- **`@infrastructure/runtime/database`**: `withTransaction` is imported, but its use is not visible in the shown portion.
- **Sibling modules** (`./tokens`, `./mail`, `./revocation`, `./caller`, `../session/mint-guard`): provide token issuing and lookup, mail enqueueing, session revocation, caller and audit helpers, and `StaleProofError`.
- **`accountUserService`** from `@modules/users/friends/account`: loads users with credentials.

## Notes
- Re-send pacing is enforced in the service and not by route middleware. No credential budget sits on the route, and a send that succeeds is the expensive one because it publishes mail.
- The token-bearing mail is sent as urgent because the user is actively waiting on it.
- An already-verified account gets an honest 409 and not a blurred 200. The caller is authenticated and asking about their own account, so there is no enumeration risk.
