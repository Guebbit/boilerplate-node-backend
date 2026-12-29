---
source: src/modules/account/token-types.ts
source_sha256: 90f33b32487fed4c841778d0eac3301d8a10dfaeb6d74aead9764a3b4cdf1395
context_sha256: 97261932a1bbe91a0a50fe750b669c93829b4bb98c6bba0f2f551784fcce87d6
generated_at: 2026-12-29T06:26:47.326356+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/token-types.ts

## Purpose
A leaf module that names every one-time token kind stored in `verificationtokens`, plus a few related TTLs. It exists so the schema, the flows that issue tokens, and `./services/revocation` (which purges them) can share the same names without importing each other.

## Key elements
- **Token type constants** (each is the `type` string for one kind of link or token):
  - `PASSWORD_RESET_TOKEN_TYPE` (`'password'`): password-reset or account-setup link.
  - `ACCOUNT_RESTORE_TOKEN_TYPE` (`'account-restore'`): cancels a scheduled self-deletion. Its lifetime is the time left until `purgeAt`.
  - `EMAIL_VERIFY_TOKEN_TYPE` (`'verify'`): signup or re-send verification. It proves the address the account already has.
  - `EMAIL_CHANGE_TOKEN_TYPE` (`'email-change'`): proves the requested `user.pendingEmail`.
  - `EMAIL_CHANGE_UNDO_TOKEN_TYPE` (`'email-change-undo'`): mailed to the old address to undo an email change.
  - `MFA_CHALLENGE_TOKEN_TYPE` (`'mfa-challenge'`): a login's second-factor challenge.
  - `DELETION_RESTORE_TOKEN_TYPE` (`'deletion-restore'`): claim check for an account in its deletion grace period. It is redeemed once at `POST /account/login/restore`.
  - `OAUTH_LINK_TOKEN_TYPE` (`'oauth-link'`): shows which signed-in account is connecting a provider.
- **TTLs**:
  - `OAUTH_LINK_TTL_MS`: 5 minutes.
  - `EMAIL_CHANGE_UNDO_TTL_MS`: 7 days.
  - `ACCOUNT_SETUP_TTL_MS`: 7 days, for staff-created accounts.
- `VERIFICATION_TOKEN_TYPES`: a `as const` tuple of all eight kinds. It is the schema's closed `enum`.
- `VerificationTokenType`: the union type derived from that tuple.
- `ONE_LIVE_TOKEN_TYPES`: the kinds an account holds at most one live link of. Issuing a new one replaces the old.

## Relationships
- Imports `DAY_MS` and `MINUTE_MS` from `src/domain-primitives/time.ts` to build the TTLs.
- `./services/revocation` is named in the comments as the code that purges tokens. It keeps a pending set (`PENDING_TOKEN_TYPES`) that deliberately leaves out the account-restore and email-change-undo types.
- `./services/two-factor-challenge` is referenced as the flow behind `MFA_CHALLENGE_TOKEN_TYPE`.
- The schema, whose `enum` and partial unique index cover these types, is referred to in the comments. The other service files in the neighbor list (account deletion, email change, OAuth, password reset and so on) are the flows that issue the tokens. The visible content doesn't show their imports.

## Notes
- `ONE_LIVE_TOKEN_TYPES` matches the schema's partial unique index. Replacing a token is a single atomic upsert, so two simultaneous requests can't leave two working links.
- `MFA_CHALLENGE_TOKEN_TYPE` is not in `ONE_LIVE_TOKEN_TYPES`, because several challenges may be in flight at once. The comment on `DELETION_RESTORE_TOKEN_TYPE` says it behaves the same way, but that type is also absent from the list.
- `EMAIL_CHANGE_TOKEN_TYPE` and `EMAIL_VERIFY_TOKEN_TYPE` are kept separate on purpose. Reusing one for the other could let a signup-verify token swap in a `pendingEmail`, which would allow account takeover.
- The restore and undo types are left out of the pending set in revocation on purpose. A password reset or change must not remove the owner's way back from an unwanted deletion or email change.
- When you add a token kind, add it to `VERIFICATION_TOKEN_TYPES`, which is the one place that names them all. Also decide whether it belongs in `ONE_LIVE_TOKEN_TYPES`.
