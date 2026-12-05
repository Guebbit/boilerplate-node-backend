/**
 * @module
 * `rejectLocked`: the 2FA lock's 429 says how long the lock still has to run, from the user the
 * caller already loaded. No database: the user is a stub, the clock is passed in.
 */

import { asStub } from '@tests/stub';
import type { UserDocument } from '@modules/users';
import { MFA_LOCK_MAX_MS, MFA_LOCK_MS, lockLengthMs } from '../../two-factor';
import { rejectFactorsOff, rejectLocked } from '../../services/two-factor-outcomes';

/** A fixed "now", so every wait below is exact arithmetic. */
const NOW = new Date('2030-01-01T12:00:00.000Z');

/** A user stub holding only the fields `rejectLocked` reads. */
const userLockedUntil = (lockedUntil: Date | undefined, mfaTotalFailures = 0) =>
    asStub<UserDocument>({ mfaLockedUntil: lockedUntil, mfaTotalFailures });

/** The `retryAfter` the refusal carries. */
const waitOf = (user: UserDocument) => rejectLocked(user, NOW).errors[0].details?.retryAfter;

describe('rejectLocked', () => {
    it('is a 429 carrying RATE_LIMITED', () => {
        const rejection = rejectLocked(userLockedUntil(new Date(NOW.getTime() + 60_000)), NOW);

        expect(rejection.status).toBe(429);
        expect(rejection.errors[0].code).toBe('RATE_LIMITED');
    });

    it('names the time left on a lock still running, rounded up to whole seconds', () => {
        expect(waitOf(userLockedUntil(new Date(NOW.getTime() + 120_000)))).toBe(120);
        expect(waitOf(userLockedUntil(new Date(NOW.getTime() + 119_001)))).toBe(120);
    });

    it('never says less than one second', () => {
        expect(waitOf(userLockedUntil(new Date(NOW.getTime() + 1)))).toBe(1);
    });

    it('falls back to the lock length the running total implies when the loaded user carries no live lock', () => {
        const first = MFA_LOCK_MS / 1000;

        expect(waitOf(userLockedUntil(undefined))).toBe(first);
        expect(waitOf(userLockedUntil(new Date(NOW.getTime() - 5000)))).toBe(first);
        expect(waitOf(userLockedUntil(undefined, 19))).toBe(first * 2);
    });

    it('says the wait in minutes, rounded up', () => {
        const message = (user: UserDocument) => rejectLocked(user, NOW).errors[0].message;

        expect(message(userLockedUntil(undefined))).toContain('15 minutes');
        expect(message(userLockedUntil(new Date(NOW.getTime() + 61_000)))).toContain('2 minutes');
    });
});

describe('lockLengthMs', () => {
    it.each([
        [0, 1],
        [9, 1],
        [10, 1],
        [11, 2],
        [19, 2],
        [29, 3],
        [39, 4]
    ])(
        'a running total of %i reads as lock number %i: the first length doubled that many times less one',
        (total, k) => {
            expect(lockLengthMs(total)).toBe(MFA_LOCK_MS * 2 ** (k - 1));
        }
    );

    it('never passes the longest lock', () => {
        expect(lockLengthMs(99)).toBe(MFA_LOCK_MAX_MS);
        expect(lockLengthMs(10_000)).toBe(MFA_LOCK_MAX_MS);
    });
});

describe('rejectFactorsOff', () => {
    it('is a 422, never a 429: waiting does not help, a backup code does', () => {
        const rejection = rejectFactorsOff();

        expect(rejection.status).toBe(422);
        expect(rejection.errors[0].message).toContain('backup code');
    });
});
