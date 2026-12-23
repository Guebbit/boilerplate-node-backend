/**
 * @module
 * What a session must satisfy, enforced where it is minted rather than only where a login
 * branches. Both session modes call these from `issue`; a re-mint only the epoch check.
 *
 * - {@link assertSecondFactor}: no session without an armed second factor.
 * - {@link assertProofCurrent}: no session on a proof the account's epoch has since passed. Re-mints
 *   run it too: they continue a session, and a session that ended may not be continued.
 *
 * @see docs/modules/account-sessions.md#the-mint-guard
 */

import { firstSessionRefused } from '../domain/session-proof';
import { SessionEndedError } from '@infrastructure/http/errors';
import { sessionEnded } from '../domain/epoch';

/**
 * A first session was about to be minted for an account whose second factor is armed, on a proof
 * that carries none. No login path should reach the mint like this: each branches to the
 * challenge first, so this is the refusal that catches the path that forgot to.
 */
export class SecondFactorRequiredError extends Error {
    /** @param userId - the account a session was refused for. */
    constructor(public readonly userId: string) {
        super('A second factor is armed for this account and the proof carries none');
        this.name = 'SecondFactorRequiredError';
    }
}

/**
 * Refuse a first session for an account with a second factor armed unless `amr` carries it.
 *
 * @param user - the account being signed in
 * @param user.id - its id
 * @param user.twoFactorEnabledAt - set while a second factor is armed
 * @param amr - how the proof was made
 * @throws {SecondFactorRequiredError} when the account is armed and the proof lacks `otp`
 */
export const assertSecondFactor = (
    user: { id: string; twoFactorEnabledAt?: Date },
    amr: readonly string[]
): void => {
    if (firstSessionRefused(Boolean(user.twoFactorEnabledAt), amr))
        throw new SecondFactorRequiredError(user.id);
};

/**
 * A session was about to be minted, or a credential write about to land, on a proof the account's
 * epoch has passed: a password change, a logout everywhere, landed while the request was in flight.
 * A {@link SessionEndedError}, so a route that does not map it itself answers the plain 401.
 */
export class StaleProofError extends SessionEndedError {
    /** What logs and `error.name` print. */
    override name = 'StaleProofError';

    /** @param userId - the account a session was refused for. */
    constructor(public readonly userId: string) {
        super('The account ended its sessions after this proof was checked');
    }
}

/**
 * Refuse a session whose epoch the account no longer holds. Read off the account the mint has just
 * loaded, so a password change committed between the check and the mint is seen.
 *
 * @param user - the account being signed in
 * @param user.id - its id
 * @param user.tokensValidAfter - its session epoch, absent when nothing ever moved it
 * @param epoch - the epoch the proof was checked under, from the document the check read (ms)
 * @throws {StaleProofError} when the account's epoch is not `epoch`
 */
export const assertProofCurrent = (
    user: { id: string; tokensValidAfter?: Date },
    epoch: number
): void => {
    if (sessionEnded(epoch, user)) throw new StaleProofError(user.id);
};
