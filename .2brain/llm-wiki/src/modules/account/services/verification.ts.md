---
source: src/modules/account/services/verification.ts
source_sha256: 7ac447b28c03094916f2f2016db3588305388427b66c2dca47776a09a315fdbc
context_sha256: 6ddd383c16ff2244b2a66f97a8f4b3be6031663e8904fc12cc9d8ec25bf29f2f
generated_at: 2026-12-25T00:02:25.039866+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/verification.ts

## Purpose
Single place for issuing and mailing email-verification links. Two kinds of link share this mechanism: proving the address an account already has (signup, explicit re-send) and proving the new address requested via `POST /account/email-change`. Every flow that starts either kind goes through here, so they can't drift. Issuing a link atomically replaces the previous link of the same kind, so the newest email is the one that works.

## Key elements
- `VERIFY_RESEND_SECONDS` (60): seconds between verification emails for one account; the client counts this down on its Resend button.
- `VerifyLinkType` (internal type): `EMAIL_VERIFY_TOKEN_TYPE | EMAIL_CHANGE_TOKEN_TYPE`.
- `VERIFICATION_TARGETS` (internal): maps each link type to its frontend route (`verify` or `email-change`) and to the address it proves (`user.email` or `user.pendingEmail`).
- `issueVerificationLink(userId, type, session?)`: issues a token through `issueToken` with `NODE_EMAIL_VERIFY_TTL_MS` as the lifetime and returns the plaintext. Marked `@internal`, so it is not exposed on `accountService`.
- `mailVerificationLink(user, context, type, token)`: builds the localized mail with `verifyRequestEmail` and queues it through `sendAccountMail` as urgent. It resolves without sending when the target address is missing.
- `sendVerificationEmail(user, context)`: issues an `EMAIL_VERIFY_TOKEN_TYPE` link and mails it. Signup uses this.
- `requestEmailVerification(user, context)`: wraps `sendVerificationEmail` and records the `AUTH_EMAIL_VERIFY_REQUESTED` audit action. The wrapper keeps signup from counting as a "request".
- `resendCooldownRemaining(user, type)`: seconds left to wait, measured from the live token's `sentAt` (`tokenSentAt`).
- `pacedSend` (internal): applies the cooldown first, then the recipient mailbox budget (`mailRecipientRefusal`), and only then sends.
- `requestEmailVerificationFor(userId, context)`: the full `POST /account/email-verification/resend` handler. It loads the caller's account, then returns 404 if it is missing and 409 `EMAIL_ALREADY_VERIFIED` if it is already verified. Otherwise it sends through `pacedSend` and returns `{ resendAfter: 60 }` with a 200.
- `withdrawIfSessionsEnded(userId, sessionEpoch, token)` (internal): re-reads the account after a link is issued. If the sessions ended since the request was let in (`sessionEnded`), it spends the just-issued `EMAIL_CHANGE_TOKEN_TYPE` token in a transaction and throws `StaleProofError`. It does nothing when there is no epoch, as with personal tokens.
- The email-change resend flow (`POST /account/email-change/resend`) begins just before the visible content ends. It mails a fresh link to the pending address only, and does nothing when no change is pending.

## Relationships
- `./tokens`: `issueToken`, `tokenSentAt` and `spendLiveToken` handle the token lifecycle. Other helpers (`findLiveToken`, `redeemLiveToken`, `spendThen`, `refuseLink`) are imported from the same module.
- `../config`: `accountConfig().NODE_EMAIL_VERIFY_TTL_MS` sets the link lifetime.
- `../emails` and `./mail`: build the localized message and enqueue it.
- `../cooldown`: `cooldownRemaining` and `resendTooSoon` implement the cooldown and its rejection response.
- `../mail-budget`: `mailRecipientRefusal` limits mail to a given recipient.
- `@infrastructure/http/response`: `generateSuccess` and `generateReject` build the responses.
- `@infrastructure/i18n`: `t` provides the localized messages.
- `@infrastructure/observability/audit` and `../audit`: `recordAudit` and `accountAuditActions` record audit events.
- `@infrastructure/runtime/database`: `withTransaction` runs the token spend.
- `../domain` and `../domain/epoch`: `sessionEnded` is used. Several other domain helpers are imported (`emailChangeNext`, `emailChangeStateOf`, `undoRestoresPreviousEmail`).
- `../session/mint-guard`: provides `StaleProofError`.
- `@kernel/outbox`, `./revocation`, `./caller` and `@infrastructure/adapters/logger` are imported too (`announceWithin`, `nudgeOutbox`, `revokeFor`, `purgePendingLinks`, `sessionsRevokedAnnouncement`, `auditRefusedWrite`, `recordAccountAudit`, `withOwnAccount`, `logger`). Their use is in the part of the file not shown here.

## Notes
- The cooldown is enforced in the service, not only by the route limiter. `credentialLimiters` uses `skipSuccessfulRequests`, which suits login guesses but not a button where each success publishes mail.
- The 409 for an already-verified account is deliberate. The caller is authenticated and asking about their own account, so there is no enumeration surface to hide.
- Replacing a token is for UX ("newest email works"), not security. Spending any of them proves the same mailbox.
- The recipient's own locale (`recipientLocale`) is used, with the caller's locale as the fallback. The copy is finished before the job is published, so the worker needs no locale.
- Issuing a link also commits with an optional transaction `session`.
