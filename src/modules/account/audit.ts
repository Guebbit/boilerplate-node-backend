/**
 * @module
 * Audit actions this module emits, declared by augmenting infrastructure's action map (type-only,
 * so infrastructure gains the union without importing anything upward) rather than editing it, so
 * the vocabulary grows with the modules that own it. The `auth.` prefix instead of `account.`:
 * these strings are queried by log tooling and alert rules that predate the module layout, so the
 * folder is free to be named for the domain while the wire format stays put.
 */

/** The audit action strings this module fires, keyed by event. */
export const accountAuditActions = {
    AUTH_LOGIN: 'auth.login',
    AUTH_SIGNED_UP: 'auth.signup',
    AUTH_PROFILE_UPDATED: 'auth.profile.updated',
    AUTH_PASSWORD_RESET_REQUESTED: 'auth.password_reset.requested',
    AUTH_PASSWORD_RESET_COMPLETED: 'auth.password_reset.completed',
    AUTH_PASSWORD_CHANGED: 'auth.password.changed',
    /** `DELETE /account` locked the account and scheduled its erasure at `purgeAt`. */
    AUTH_ACCOUNT_DELETE_SCHEDULED: 'auth.account_delete.scheduled',
    /** A scheduled deletion was canceled — `metadata.via` is `link`, `sign-in` or `staff`. */
    AUTH_ACCOUNT_DELETE_CANCELED: 'auth.account_delete.canceled',
    /**
     * `ops:reapply-erasures` erased accounts again on a restored database: the restoration log
     * (ISO/IEC 27701). `metadata` holds who restored, which snapshot and the counts.
     */
    AUTH_ERASURES_REAPPLIED: 'auth.erasures.reapplied',
    /** The purge job erased the account once its grace ran out. */
    AUTH_ACCOUNT_DELETE_COMPLETED: 'auth.account_delete.completed',
    AUTH_EMAIL_VERIFY_REQUESTED: 'auth.email_verify.requested',
    AUTH_EMAIL_VERIFY_COMPLETED: 'auth.email_verify.completed',
    /** `POST /account/email-change` set `pendingEmail` — the request that starts the change, not the swap. */
    AUTH_EMAIL_CHANGE_REQUESTED: 'auth.email_change.requested',
    /** `pendingEmail` swapped into `email` and every refresh token revoked. */
    AUTH_EMAIL_CHANGE_COMPLETED: 'auth.email_change.completed',
    /** `DELETE /account/email-change` discarded a pending change without proving it. */
    AUTH_EMAIL_CHANGE_CANCELED: 'auth.email_change.canceled',
    /** `POST /account/email-change/undo` reverted (or canceled) a change from the old address's link. */
    AUTH_EMAIL_CHANGE_UNDONE: 'auth.email_change.undone',
    /** `POST /account/email-change/resend` mailed the pending address a fresh link. */
    AUTH_EMAIL_CHANGE_RESENT: 'auth.email_change.resent',
    AUTH_TOKEN_REFRESHED: 'auth.token.refreshed',
    /**
     * A refresh token was presented AFTER it was already rotated away, and outside the grace
     * window a benign two-tabs race would fall inside — the signal that the token value itself
     * has leaked. `rotateRefreshToken` fires this and revokes the whole refresh set in the same
     * breath.
     */
    AUTH_REFRESH_TOKEN_REUSE_DETECTED: 'auth.refresh_token.reuse_detected',
    /** A caller re-proved who they are to earn a fresh session — `metadata.method` names how. */
    AUTH_REAUTHENTICATED: 'auth.reauth',
    /** A step-up code was mailed to an account with no password. */
    AUTH_REAUTH_CODE_SENT: 'auth.reauth.code_sent',
    /**
     * A one-time link token (reset, verify, email change, account restore) was unknown, expired or
     * already used — `metadata.flow` names which. Unknown and expired read alike on purpose.
     */
    AUTH_ONE_TIME_TOKEN_REJECTED: 'auth.one_time_token.rejected',
    AUTH_LOGGED_OUT: 'auth.logout',
    AUTH_LOGGED_OUT_EVERYWHERE: 'auth.logout_all',
    AUTH_SESSION_REVOKED: 'auth.session.revoked',
    /** The caller asked for a full copy of their own data — `metadata.reused` when one was already building. */
    AUTH_DATA_EXPORT_REQUESTED: 'auth.data_export.requested',
    /** The caller downloaded the finished copy — the moment the data actually left. */
    AUTH_DATA_EXPORT_DOWNLOADED: 'auth.data_export.downloaded',
    /**
     * Enrolment of one method was started or restarted — `metadata.method` names which. Recorded
     * for success and every failure: a wrong code, a locked account, a missing code.
     */
    AUTH_2FA_SETUP: 'auth.two_factor.setup',
    /** One second factor was confirmed and armed — `metadata.method` names which. */
    AUTH_2FA_ENROLLED: 'auth.two_factor.enrolled',
    /** One factor was removed, or all of them — `metadata.method` is the wire name, or `all`. */
    AUTH_2FA_DISABLED: 'auth.two_factor.disabled',
    /**
     * A login code was mailed (or texted) against a live challenge. Worth a record of its own:
     * this is the one 2FA action an UNAUTHENTICATED caller can cause an outbound message with, so
     * the failure series is where a mail-bombing attempt shows up.
     */
    AUTH_2FA_CODE_SENT: 'auth.two_factor.code_sent',
    /**
     * A password checked out, but the code or backup code presented for the second factor did
     * not — a sharper signal than a login failure, same reasoning `AUTH_REAUTHENTICATED`'s
     * comment on `authReauthTotal` gives: someone holds a valid credential and still failed.
     */
    AUTH_2FA_CHALLENGE_FAILED: 'auth.two_factor.challenge_failed',
    /** The backup-code list was regenerated, discarding whatever was left of the old one. */
    AUTH_2FA_BACKUP_CODES_REGENERATED: 'auth.two_factor.backup_codes_regenerated',
    /** A new provider identity was linked onto an already-existing, verified-match account. */
    AUTH_OAUTH_LINKED: 'auth.oauth.linked',
    /**
     * A sign-in provider was disconnected: `DELETE /account/oauth/links/{provider}`, or an email undo
     * (`metadata.reason`).
     */
    AUTH_OAUTH_UNLINKED: 'auth.oauth.unlinked',
    /** An OAuth login/callback did not complete — bad state, a declined consent, a refused link. */
    AUTH_OAUTH_FAILED: 'auth.oauth.failed'
} as const;

/**
 * The audit metadata value (key `factor`) that marks a backup code as the proof behind a sign-in,
 * a re-check or a 2FA change. The key is not `backupCode`: the audit scrubber redacts any key
 * containing "backupcode".
 */
export const BACKUP_CODE_FACTOR = 'backup-code';

/** Augments infrastructure's audit action map with this module's own action strings. */
declare module '@infrastructure/observability/audit' {
    interface AuditActionMap {
        account: (typeof accountAuditActions)[keyof typeof accountAuditActions];
    }
}
