/**
 * @module
 * The session epoch rule, in one place. A session carries the account's `tokensValidAfter`, in
 * milliseconds, as it was when the session was proved (`0` when nothing ever moved it), and lives
 * only while the account still holds the same value. A personal token or a shop key is judged by
 * order instead: it dies unless its mark is the moment sessions ended, or later. Pure, so the
 * resolver, the refresh path, the mint and the credential writes cannot drift apart.
 *
 * @see docs/modules/account-sessions.md#the-session-epoch
 */

/**
 * The account's session epoch as a mark: milliseconds, `0` when no event ever moved it.
 *
 * @param user - the account, as any read of it returns
 * @param user.tokensValidAfter - when its sessions last ended, absent when they never did
 */
export const epochOf = (user: { tokensValidAfter?: Date }): number =>
    user.tokensValidAfter?.getTime() ?? 0;

/**
 * Whether a session proved under `epoch` has ended: the account holds another value now. A
 * missing epoch differs from `0`, so a session with no mark is dead, never alive.
 *
 * @param epoch - the mark the session carries, absent when it carries none
 * @param user - the account as the request just read it
 * @param user.tokensValidAfter - its session epoch
 */
export const sessionEnded = (
    epoch: number | undefined,
    user: { tokensValidAfter?: Date }
): boolean => epoch !== epochOf(user);

/**
 * Whether a personal token or a shop key made under `mark` was made by a session that the
 * account's sessions ending at `endedAt` took with them: its mark is before `endedAt`, or it has
 * none. Order matters, not equality: a redelivered announcement must spare what a login made
 * after the event.
 *
 * @param mark - the epoch the credential was made under, absent when it carries none
 * @param endedAt - when the sessions ended, which is also the epoch that move stored
 */
export const madeByEndedSession = (mark: number | undefined, endedAt: Date): boolean =>
    mark === undefined || mark < endedAt.getTime();
