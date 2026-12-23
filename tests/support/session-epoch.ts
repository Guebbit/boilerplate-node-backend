/**
 * @module
 * Test support for the session epoch: a 2FA factor change moves `tokensValidAfter` and ends every
 * session row, which kills the access token the caller logged in with — a real client swaps it
 * through its re-minted refresh cookie. A suite that tests the FACTORS, not that swap, keeps its
 * login bearer by calling {@link forgetSessionEpoch} after the change, which puts the account back
 * on the epoch that bearer was proved under. The epoch itself is tested
 * in `src/modules/account/tests/integration/session-epoch.test.ts`.
 */

import { Types } from 'mongoose';
import { decodeJwt } from 'jose';
import { userRepository } from '@modules/users/tests/factories';
import { sessionRepository } from '@modules/account/repository';
import { HOUR_MS } from '@domain-primitives/time';

/**
 * Puts the bearer's own account back on the session epoch the bearer carries (`session_epoch`, `0`
 * meaning it never moved), clears every other account's, and restores the session family `bearer`
 * names, so a bearer minted before a factor change is live again.
 *
 * @param bearer - the login bearer to keep, with or without its `Bearer ` prefix
 */
export const forgetSessionEpoch = (bearer: string): Promise<unknown> => {
    const { sub: id, sid, session_epoch: epoch } = decodeJwt(bearer.replace(/^Bearer /i, ''));
    const now = new Date();
    return userRepository
        .updateMany(
            { _id: String(id) },
            typeof epoch === 'number' && epoch > 0
                ? { $set: { tokensValidAfter: new Date(epoch) } }
                : { $unset: { tokensValidAfter: '' } }
        )
        .then(() =>
            userRepository.updateMany(
                { _id: { $ne: String(id) } },
                { $unset: { tokensValidAfter: '' } }
            )
        )
        .then(() => sessionRepository.familyActivity(String(id), String(sid), 'jwt', now))
        .then((activity) =>
            activity
                ? undefined
                : sessionRepository.insert({
                      userId: new Types.ObjectId(String(id)),
                      familyId: new Types.ObjectId(String(sid)),
                      mode: 'jwt',
                      tokenHash: new Types.ObjectId().toHexString(),
                      startedAt: now,
                      expiresAt: new Date(now.getTime() + HOUR_MS)
                  })
        );
};
