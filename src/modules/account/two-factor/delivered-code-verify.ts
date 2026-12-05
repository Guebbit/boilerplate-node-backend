/**
 * @module
 * Verifying a mailed code against the account, without a read-modify-write: the comparison is
 * pure ({@link checkDeliveredCode}), the spend and the miss count are conditional writes behind
 * the users door. The same path serves a second factor's code and the step-up code.
 */

import { type DeliveredCodeSlot, type UserDocument } from '@modules/users';
import { accountUserService } from '@modules/users/friends/account';
import type { DeliveredCodeState } from '@modules/users';
import { DELIVERED_CODE_MAX_ATTEMPTS, checkDeliveredCode } from './delivered-codes';
import type { FactorCheck } from './registry';

/**
 * Check `code` against the code in flight in `slot`, and write what the answer costs: a match
 * spends the code, a miss counts an attempt. A parallel request holding the same code loses the
 * spend, so a code works once.
 *
 * @param user - the account, carrying its credential fields
 * @param slot - where the code in flight is stored
 * @param state - that slot as loaded on `user`
 * @param code - the digits the caller typed
 * @returns `matched` when THIS call spent the code, `missed` for a wrong guess against a live code,
 *   `unread` when there was nothing to compare (no code, expired, attempts spent)
 */
export const verifyDeliveredCode = (
    user: UserDocument,
    slot: DeliveredCodeSlot,
    state: DeliveredCodeState | undefined,
    code: string
): Promise<FactorCheck> => {
    const now = new Date();
    const hash = state?.codeHash;
    if (!state || !hash) return Promise.resolve('unread');

    const verdict = checkDeliveredCode(state, code, now);
    if (verdict === 'match')
        // Losing the spend to a parallel request holding the same code is not a wrong guess: `unread`.
        return accountUserService
            .spendDeliveredCode(user, slot, hash, DELIVERED_CODE_MAX_ATTEMPTS, now)
            .then((spent) => (spent ? 'matched' : 'unread'));
    if (verdict === 'miss')
        return accountUserService
            .recordDeliveredMiss(user, slot, hash, DELIVERED_CODE_MAX_ATTEMPTS)
            .then(() => 'missed');
    return Promise.resolve('unread');
};
