/**
 * @module
 * The per-account wrong-code policy. `users` stores the counters; how many misses lock, for how
 * long, and when the app and emailed codes stop altogether is `account`'s call and is handed to
 * the users door on every reservation.
 */

import { twoFactorRules } from '../rules.generated';

/**
 * Wrong codes an account may have reserved against its armed 2FA before it locks. Ten is what a
 * person mistyping can plausibly reach. From `rules.yaml`.
 */
export const MFA_MAX_FAILURES: number = twoFactorRules.lockout.maxFailures;

/** How long the first lock of a run lasts; each further one doubles it. From `rules.yaml`. */
export const MFA_LOCK_MS: number = twoFactorRules.lockout.lockMs;

/** The longest a lock may last. From `rules.yaml`. */
export const MFA_LOCK_MAX_MS: number = twoFactorRules.lockout.lockMaxMs;

/**
 * Wrong codes in a row, over every window, after which the app and emailed codes stop until a
 * backup code works or an email undo leaves no app on. NIST SP 800-63B 3.2.2 allows at most 100.
 * From `rules.yaml`.
 */
export const MFA_MAX_TOTAL_FAILURES: number = twoFactorRules.lockout.maxTotalFailures;

/** The three numbers `users` needs to reserve an attempt and set a lock. */
export const MFA_LOCK_POLICY = {
    maxFailures: MFA_MAX_FAILURES,
    lockMs: MFA_LOCK_MS,
    lockMaxMs: MFA_LOCK_MAX_MS
} as const;

/**
 * How long the lock set by a window's tenth wrong code lasts, given the running total read when
 * that code was reserved: 15 minutes, doubling with each lock of the run, up to the longest.
 * `users` computes the same figure inside the reservation (`reserveMfaAttempt`); this is the copy
 * the answer and the mail read, so the two cannot disagree.
 *
 * @param total - the running total of wrong codes, before the miss that is being locked
 */
export const lockLengthMs = (total: number): number =>
    Math.min(
        MFA_LOCK_MS * 2 ** (Math.max(1, Math.ceil(total / MFA_MAX_FAILURES)) - 1),
        MFA_LOCK_MAX_MS
    );
