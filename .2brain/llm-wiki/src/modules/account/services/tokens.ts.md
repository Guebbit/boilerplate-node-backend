---
source: src/modules/account/services/tokens.ts
source_sha256: 479b5d6ec0564a96d531361147f6381b52378f2b0c8e34c6104a013078cc9ebc
context_sha256: 69e1557b9001d0239ccf2983d3b4f2871e475733cc9030c16d8fb6467b82cbe5
generated_at: 2026-12-25T00:00:47.939817+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/tokens.ts

## Purpose
Manages the one-time tokens an account holds in `verificationtokens`: password reset, email verification, deletion confirmation, email change and its undo, and the login MFA challenge. It defines what a "live" token is in one place. It also provides the issue, find, spend and redeem primitives the account flows build on. A refusal never reveals why it was refused.

## Key elements
- `issueToken(userId, type, ttlMs, options?)` creates a 128-bit random token (`randomBytes(16)` as hex) and stores only its `hashToken` digest. It returns the plaintext once. `options.challenge` (`amr`, `epoch`) is for sign-in challenges only, and `options.session` joins a transaction. Kinds that allow one live link replace the previous one atomically. Marked `@internal`.
- `removeTokens(userId, types)` deletes all of an account's tokens of the given kinds.
- `tokenSentAt(userId, type)` returns when a token of that kind was last sent, for resend cooldowns.
- `findLiveTokenEntry(type, token)` finds a live token (exists, right type, not expired) without spending it. It returns `{ user, entry }`, with the user loaded with credentials, or `undefined`. `verifyLoginChallenge` uses it to read `entry.amr` and `entry.epoch`.
- `findLiveToken(type, token)` is the same lookup, but returns only the holder. `@internal`.
- `spendLiveToken(type, token, session)` deletes the token row inside a caller-supplied transaction. It returns `true` only for the request whose own write removed the row. `@internal`.
- `spendThen(type, token, act)` spends the token and runs `act(session)` in one transaction, so both commit or neither does. It returns `act`'s result, or `undefined` if this request lost the spend. After a non-`undefined` result it calls `nudgeOutbox()`. `@internal`.
- `redeemLiveToken(type, token, act)` combines `findLiveToken` and `spendThen` for confirm flows whose action is a single transaction on the holder. `@internal`.
- `OneTimeTokenFlow` is the union `'password_reset' | 'email_verify' | 'email_change' | 'email_change_undo' | 'account_restore'`.
- `recordOneTimeTokenRejected(context, flow)` increments `authOneTimeTokenRejectedTotal` and records an anonymous failure audit entry with the `AUTH_ONE_TIME_TOKEN_REJECTED` action.
- `refuseLink(context, flow, messageKey)` records the rejection and returns a 422 `ResponseReject` with the translated message.

## Relationships
- **Storage:** all reads and writes go through `verificationTokenRepository` in `src/modules/account/repository.ts`. `hashToken` from `src/infrastructure/security/hash-token.ts` digests tokens.
- **Transactions and outbox:** `withTransaction` from `src/infrastructure/runtime/database.ts` wraps `spendThen`. `nudgeOutbox` from `src/kernel/outbox.ts` wakes the relay after commit.
- **Observability:** `recordAudit` (`src/infrastructure/observability/audit.ts`), `accountAuditActions` (`src/modules/account/audit.ts`) and `authOneTimeTokenRejectedTotal` (`src/modules/account/metrics.ts`) are used by `recordOneTimeTokenRejected`.
- **Response and i18n:** `refuseLink` uses `generateReject` and `ResponseReject` from `src/infrastructure/http/response.ts`, and `t` from `src/infrastructure/i18n/index.ts`.
- **Consumers:** the sibling services `account-deletion.ts`, `deletion-sign-in.ts`, `email-change.ts` and `oauth.ts` are in the same folder. `src/modules/account/services/index.ts` is its barrel.

## Notes
- `act` passed to `spendThen` must contain only database writes, each using the given `session`. The driver may retry it on a transient error. Mail, audit rows, session-row cleanup and the outbox wake-up must run after it resolves.
- `act` must resolve with something other than `undefined`, because `undefined` signals a lost spend or refusal.
- A failed write rolls the spend back, so the link stays usable for a retry. Spending then acting, or acting then spending, is deliberately avoided (see the `spendThen` doc comment). The doc links `docs/modules/account-sessions.md#spending-a-link`.
- Unknown, expired and already-used links all return the same `undefined` or 422, so callers cannot tell them apart.
- The password reset and the MFA challenge check something between the find and the spend, so they call the find and spend halves themselves rather than `redeemLiveToken`.
- The `@internal` helpers are deliberately kept off `accountService`.
- Rejections use the `auth.` metric and audit prefix rather than `security.`, so a stale link does not page the platform operator.
