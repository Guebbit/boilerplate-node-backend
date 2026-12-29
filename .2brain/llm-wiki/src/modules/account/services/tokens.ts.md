---
source: src/modules/account/services/tokens.ts
source_sha256: 74c91bace2cc11b6cafc237d2ecd4d0cfb50844b9300952e386ec14a754930df
context_sha256: 2ef8813c0ff6b121b1bf327764ca75ddd43b50b8b818043fe6063acdc0cf71ae
generated_at: 2026-12-29T06:24:01.291503+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/tokens.ts

## Purpose
Owns the one-time tokens an account holds in `verificationtokens`: password reset, email verification, deletion confirmation, email change and its undo, and the login MFA challenge. It defines what "live" means in one place and provides issue, find, spend and redeem primitives. Spending always happens in the same transaction as the action the link unlocks.

## Key elements
- `issueToken(userId, type, ttlMs, options)`: generates a 128-bit random hex token and stores only its `hashToken` digest. It returns the plaintext once. Options: `challenge` (`amr` and `epoch`, for sign-in challenges), `address` (for email-change links) and `session`. A kind that allows one live link replaces the previous one in the same atomic write.
- `removeTokens(userId, types, session?)`: deletes all of an account's tokens of the given kinds.
- `tokenSentAt(userId, type)`: returns when a token of that kind was last sent, for resend cooldowns.
- `findLiveTokenEntry(type, token)`: finds a live token without spending it. Live means it exists, has the right type and is not expired. It returns `{ user, entry }`, where the user is loaded via `findByIdWithCredentials`, or `undefined` for any refusal.
- `findLiveToken(type, token)`: the same lookup, returning only the user.
- `spendLiveToken(type, token, session)`: deletes the row inside a caller's transaction. It returns `true` only for the request whose own write removed it.
- `spendThen(type, token, act)`: runs the spend and `act(session)` in one `withTransaction`. If `act` fails, the spend rolls back and the link stays live. It returns `act`'s result, or `undefined` if the spend was lost. After commit it calls `nudgeOutbox()`.
- `redeemLiveToken(type, token, act)`: `findLiveToken` followed by `spendThen`, for confirm flows that need nothing in between.
- `OneTimeTokenFlow`: union type of the confirm flows: `password_reset`, `email_verify`, `email_change`, `email_change_undo` and `account_restore`.
- `recordOneTimeTokenRejected(context, flow)`: increments `authOneTimeTokenRejectedTotal` and writes an anonymous failure audit entry.
- `refuseLink(context, flow, messageKey)`: records the rejection and returns a 422 `generateReject` with the translated message.

## Relationships
- **`../repository`**: `verificationTokenRepository` does the actual `issue`, `removeOfTypes`, `lastSentAt`, `findLive` and `spend` operations. `VerificationTokenRow` is its row type.
- **`@infrastructure/security/hash-token`**: `hashToken` digests tokens before storage and lookup.
- **`@infrastructure/runtime/database`**: `withTransaction` wraps `spendThen`.
- **`@kernel/outbox`**: `nudgeOutbox` wakes the relay after a successful spend.
- **`@infrastructure/observability/audit`, `../audit`, `../metrics`**: audit recording, `accountAuditActions.AUTH_ONE_TIME_TOKEN_REJECTED`, and the rejection counter.
- **`@infrastructure/http/response`, `@infrastructure/i18n`**: `generateReject` and `ResponseReject`, and `t` for the refusal message. `i18n/context.ts` is a graph neighbor, but this file doesn't reference it directly.
- **`@modules/users` (`accountUserService`)**: loads the token holder with credentials.
- **Sibling services** (`account-deletion`, `deletion-sign-in`, `email-change`, `email-change-undo`, and `services/index.ts`): these are the graph neighbors that consume these helpers. This file does not import them. The `@internal` tags say the helpers stay off `accountService`.

## Notes
- All refusals look the same: unknown, expired and already-used links all yield `undefined` or the same 422, so a caller can't tell them apart.
- `act` passed to `spendThen` must resolve with something other than `undefined`, because `undefined` signals a lost spend. It should contain only database writes, since the driver may retry it. Mail, audit rows, session cleanup and the outbox nudge belong after the call resolves.
- The password reset and the MFA challenge (`two-factor-challenge.ts`) call `findLiveTokenEntry` or `findLiveToken` and `spendLiveToken` separately, because they check something between the two.
- The `auth.` metric and audit prefix is deliberate. Stale or mistyped links are a normal customer error, so they shouldn't page the platform operator.
- Design rationale (see `docs/modules/account-sessions.md#spending-a-link`): "act, then delete" would let two requests both act. "Delete, then act" would burn the link if a crash came between the two.
