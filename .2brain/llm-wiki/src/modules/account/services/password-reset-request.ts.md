---
source: src/modules/account/services/password-reset-request.ts
source_sha256: 35f27f98db82b957793d1802845d250bf9efe44413469ceed66f84e26fbe5dfb
context_sha256: 73ae4a255f0142fac20e97d873564b08e9af212b3dc186dcc90dcd3d689f7562
generated_at: 2026-12-29T06:22:59.921048+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/password-reset-request.ts

## Purpose
Handles asking for a password-set link. It covers the public "forgot password" request and the setup link sent to admin-created accounts that have no password yet. Spending the link is handled elsewhere, in `./password-reset`.

## Key elements
- **`RESET_REQUEST_SECONDS`** (60): the minimum gap between two reset mails for one account. A request inside the window is skipped silently.
- **`requestPasswordReset(email, context)`**: the public entry point.
  - It looks up the account by email and, if one exists, calls `mailResetLink`.
  - It never rejects. A failed lookup is logged and treated as `false`.
  - It always increments `authPasswordResetTotal` (status `success` or `failure`).
  - It always records the `AUTH_PASSWORD_RESET_REQUESTED` audit entry as an anonymous actor, whether or not the address has an account.
  - It resolves to `true` only if a mail was queued.
- **`issueResetToken(user, session?)`**: exported but marked `@internal`. It issues the account's single live reset token through `issueToken`, replacing any previous one in one atomic upsert. The TTL comes from `accountConfig().NODE_PASSWORD_RESET_TTL_MS`. It returns the plaintext token.
- **`requestAccountSetup(userId)`**: issues a password-set token for an admin-created user and mails the setup link.
  - It uses the same token type as a reset, but with the `ACCOUNT_SETUP_TTL_MS` lifetime and the `setupRequestEmail` copy.
  - It does nothing if the account no longer exists.
  - It writes no audit entry, because `ADMIN_USER_CREATED` is already recorded elsewhere.
- **Private helpers:**
  - `resetRecentlySent`: checks the cooldown using the live reset token's `sentAt`.
  - `issueResetTokenFor`: re-reads the user in a transaction and issues a token only if the email still matches.
  - `mailResetLink`: applies the cooldown, issues the token and queues the mail.

## Relationships
- **`./tokens`**: `issueToken` mints tokens and `tokenSentAt` supplies the cooldown anchor.
- **`../token-types`**: provides `PASSWORD_RESET_TOKEN_TYPE` and `ACCOUNT_SETUP_TTL_MS`.
- **`../cooldown`**: `cooldownRemaining` decides whether the 60 s window is still open.
- **`../config`**: `accountConfig()` supplies the reset TTL.
- **`../emails`**: builds the mail (`resetRequestEmail`, `setupRequestEmail`) and resolves the greeting and locale (`greetableName`, `recipientLocale`).
- **`./mail`**: `sendAccountMail` queues the mail with `{ urgent: true }`.
- **`@modules/users/friends/account`**: `accountUserService` provides `findByEmail` and `findByIdWithCredentials`.
- **`@infrastructure/runtime/database`**: `withTransaction` wraps the token issuing.
- **`@infrastructure/observability/audit`** and **`../audit`**: `recordAudit` and the `accountAuditActions` constants.
- **`../metrics`**: the `authPasswordResetTotal` counter.
- **`@infrastructure/adapters/logger`**: logs swallowed failures.
- **Email-change undo** (`./email-change-undo`): this file's comments say an email undo can take an address back. `issueResetTokenFor` guards against that case by re-checking the email.
- **`../module.ts` and `./index.ts`**: not referenced in this file's content. `issueResetToken` is described as kept off `accountService`.

## Notes
- **Anti-enumeration.** The route always answers 200. The cooldown skip, an unknown address and a failed lookup are all indistinguishable to the client. The audit entry fires unconditionally for the same reason, which is why the cooldown returns `false` instead of a 429.
- **Cooldown.** It is derived from the live token's `sentAt`, not stored separately. This relies on there being exactly one reset token per account. A skipped request mints and sends nothing, so the earlier link stays valid.
- **Race with an email undo.** The read and the token issue share one transaction. An undo committing in between causes a write conflict, and the read runs again.
- **Setup flow race.** `requestAccountSetup` does not lock the account. A concurrent email change can leave the mail going to the old address.
- **Mail sending.** The `sendAccountMail` call is fire-and-forget (`void`), with the floating-promise lint rule disabled. It is documented as never rejecting.
- **Plaintext tokens.** They are meant only for the emailed link and never leave this file.
