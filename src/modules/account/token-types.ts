import { DAY_MS, MINUTE_MS } from '@domain-primitives/time';
/**
 * @module
 * The one-time token kinds this module stores in `verificationtokens` — a leaf, so the schema, the
 * flows that issue the tokens and `./services/revocation`, which purges them, can all name them
 * without importing each other.
 */

/**
 * The `type` a password-reset (or account-setup) link carries.
 *
 * Named here rather than spelled at each call site because it is policy, not detail — and because
 * a bare string in a controller connects to nothing, least of all the TTL it belongs to.
 */
export const PASSWORD_RESET_TOKEN_TYPE = 'password';

/**
 * The `type` of the link that cancels a scheduled self-deletion. Its lifetime is the time left
 * until `purgeAt`. Absent from the pending set in `./services/revocation` on purpose: a password
 * reset must not take away the way back from a deletion the owner did not ask for.
 */
export const ACCOUNT_RESTORE_TOKEN_TYPE = 'account-restore';

/** The `type` of a signup or re-send verification link — proves the address the account ALREADY has. */
export const EMAIL_VERIFY_TOKEN_TYPE = 'verify';

/**
 * The `type` of an email-CHANGE link — proves the address a `POST /account/email-change` request has ASKED
 * FOR (`user.pendingEmail`), never the one it already has. A distinct type from
 * {@link EMAIL_VERIFY_TOKEN_TYPE}, not a reuse: spending one must not do the other's work, since a
 * signup-verify token swapping in a `pendingEmail` would be a bug with an account takeover on the
 * end of it.
 */
export const EMAIL_CHANGE_TOKEN_TYPE = 'email-change';

/**
 * The `type` of the one-time link that undoes an email change, mailed to the OLD address when the
 * change is requested. Absent from `PENDING_TOKEN_TYPES` in `./services/revocation` on purpose: a
 * password change must not take away the link a person who reads mail weekly still needs.
 */
export const EMAIL_CHANGE_UNDO_TOKEN_TYPE = 'email-change-undo';

/** The `type` of a login's second-factor challenge — see `./services/two-factor-challenge`. */
export const MFA_CHALLENGE_TOKEN_TYPE = 'mfa-challenge';

/**
 * The `type` of the claim check a sign-in hands an account in its deletion grace: proof that the
 * password (and the second factor, when armed) checked out, redeemable once at
 * `POST /account/login/restore`. Same shape and lifetime as {@link MFA_CHALLENGE_TOKEN_TYPE}, and
 * like it several may be in flight at once.
 */
export const DELETION_RESTORE_TOKEN_TYPE = 'deletion-restore';

/**
 * The `type` of the short-lived token a signed-in account holds while it is out at a provider
 * connecting a sign-in method. It is the callback's proof WHICH account is connecting: the browser
 * returns from the provider with cookies only, and a bare provider identity must never link itself
 * to whatever account its email happens to match (NIST SP 800-63C-4 §3.8.1).
 */
export const OAUTH_LINK_TOKEN_TYPE = 'oauth-link';

/** How long a connect attempt may take at the provider — the same minutes-scale as the OAuth cookies. */
export const OAUTH_LINK_TTL_MS = 5 * MINUTE_MS;

/** How long the undo link works — 7 days, long enough for someone who reads their mail weekly. */
export const EMAIL_CHANGE_UNDO_TTL_MS = 7 * DAY_MS;

/** How long the setup link of a staff-created account works: its reader was not waiting for the mail. */
export const ACCOUNT_SETUP_TTL_MS = 7 * DAY_MS;

/**
 * Every kind `verificationtokens.type` may hold — the schema's closed `enum`. A kind added later
 * is added here, in the one place that names them all.
 */
export const VERIFICATION_TOKEN_TYPES = [
    PASSWORD_RESET_TOKEN_TYPE,
    ACCOUNT_RESTORE_TOKEN_TYPE,
    EMAIL_VERIFY_TOKEN_TYPE,
    EMAIL_CHANGE_TOKEN_TYPE,
    EMAIL_CHANGE_UNDO_TOKEN_TYPE,
    MFA_CHALLENGE_TOKEN_TYPE,
    DELETION_RESTORE_TOKEN_TYPE,
    OAUTH_LINK_TOKEN_TYPE
] as const;

/** One of {@link VERIFICATION_TOKEN_TYPES}. */
export type VerificationTokenType = (typeof VERIFICATION_TOKEN_TYPES)[number];

/**
 * The kinds an account holds at most ONE live link of: issuing a new one replaces the old. The
 * schema's partial unique index covers exactly these, so replacing is one atomic upsert and two
 * simultaneous requests cannot leave two working links. A second connect attempt replaces the first.
 * An MFA challenge is not here: several may be in flight at once.
 */
export const ONE_LIVE_TOKEN_TYPES: readonly VerificationTokenType[] = [
    PASSWORD_RESET_TOKEN_TYPE,
    EMAIL_VERIFY_TOKEN_TYPE,
    EMAIL_CHANGE_TOKEN_TYPE,
    EMAIL_CHANGE_UNDO_TOKEN_TYPE,
    OAUTH_LINK_TOKEN_TYPE,
    ACCOUNT_RESTORE_TOKEN_TYPE
];
