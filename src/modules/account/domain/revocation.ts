/**
 * @module
 * Every way an account's sessions end, as one table with no I/O: what each cause does and what it
 * tells subscribers. `services/revocation.ts` reads it to act; the type of the reasons an
 * `account.sessions_revoked` event can carry is derived from it, so no list is restated.
 *
 * @see docs/modules/account-sessions.md#revocation
 */

import type { SameMembers, SessionsRevokedReason as ContractedReason } from '@types';

/**
 * What one cause does. Every cause ends every session of the account.
 *
 * - `epoch`:      `with-write` — the flow itself moves the session epoch, in its own write;
 *                 `own` — `revokeFor` moves it, in its own transaction.
 * - `pending`:    also purge the one-time links and challenges issued under the old credential.
 * - `announce`:   tell `account.sessions_revoked` subscribers: `personal-tokens` revokes what the
 *                 person made under an earlier session epoch than the one the cause stored, for
 *                 every cause; `api-keys` does the same with its keys, for every cause but
 *                 `password-change`.
 * - `callerKeeps`: the acting caller is re-minted in the same response.
 * - `modes`:      the session modes it applies to; refresh-token reuse only exists in `jwt`.
 */
export interface RevocationRow {
    epoch: 'with-write' | 'own';
    pending: boolean;
    announce: boolean;
    callerKeeps: boolean;
    modes: 'both' | 'jwt';
}

/** Each cause, with the literal types the derived reasons need. */
export const REVOCATION = {
    'password-change': {
        epoch: 'with-write',
        pending: true,
        announce: true,
        callerKeeps: true,
        modes: 'both'
    },
    'password-reset': {
        epoch: 'with-write',
        pending: true,
        announce: true,
        callerKeeps: false,
        modes: 'both'
    },
    'logout-all': {
        epoch: 'own',
        pending: false,
        announce: true,
        callerKeeps: false,
        modes: 'both'
    },
    'email-change-confirm': {
        epoch: 'with-write',
        pending: false,
        announce: false,
        callerKeeps: false,
        modes: 'both'
    },
    // The undo moves the epoch in the restore's transaction, or alone when that fails.
    'email-change-undo': {
        epoch: 'with-write',
        pending: true,
        announce: true,
        callerKeeps: false,
        modes: 'both'
    },
    'two-factor-change': {
        epoch: 'with-write',
        pending: false,
        announce: false,
        callerKeeps: true,
        modes: 'both'
    },
    // A ban moves the epoch in `users`' own transaction; this cause only purges the links it left behind.
    deactivation: {
        epoch: 'with-write',
        pending: true,
        announce: false,
        callerKeeps: false,
        modes: 'both'
    },
    /**
     * `users` moves the epoch in `scheduleOwnDeletion`'s transaction. Nobody is announced to from here:
     * the owner asked for this, and their keys keep working (`api-keys` hears `users`' own
     * `user.deletion_scheduled`).
     */
    'deletion-scheduled': {
        epoch: 'with-write',
        pending: true,
        announce: false,
        callerKeeps: false,
        modes: 'both'
    },
    'refresh-reuse': {
        epoch: 'own',
        pending: false,
        announce: false,
        callerKeeps: false,
        modes: 'jwt'
    }
} as const satisfies Record<string, RevocationRow>;

/** One way sessions end — a key of {@link REVOCATION}. */
export type RevocationCause = keyof typeof REVOCATION;

/** The causes that announce `account.sessions_revoked`: the ones after which the person's personal tokens are revoked too, and their keys but for `password-change`. */
export type SessionsRevokedReason = {
    [Cause in RevocationCause]: (typeof REVOCATION)[Cause]['announce'] extends true ? Cause : never;
}[RevocationCause];

/**
 * Compile-time proof that the reasons `REVOCATION` announces and the contract's `reason` enum
 * (`asyncapi.domain-events.yaml`) list the same causes. A cause that starts announcing, or an enum
 * value no cause announces, fails `tsc`, so the two cannot drift apart in either direction.
 */
export const REASONS_MATCH_CONTRACT: SameMembers<SessionsRevokedReason, ContractedReason> = true;

/**
 * Whether a cause announces `account.sessions_revoked`, narrowing it to a reason.
 *
 * @param cause - the cause under test
 */
export const announces = (cause: RevocationCause): cause is SessionsRevokedReason =>
    REVOCATION[cause].announce;
