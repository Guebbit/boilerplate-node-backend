/**
 * @module
 * The `account` end of the one relationship `personal-tokens` has with it: who owns a token, as the
 * caller context a session of theirs would get.
 *
 * Why `personal-tokens` is the friend: its resolver acts for the person who made the token, and
 *                                     only `account` knows when an account may authenticate.
 * Where it may be imported:           `personal-tokens` only (lint).
 *
 * @see docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel
 */

import { predatesSessionEpoch } from '../domain/epoch';
import { resolveOwner, resolveProof } from '../session/auth-context';

/**
 * The context of a token's owner, or `undefined` for an account that may not authenticate.
 *
 * @internal Builds a caller context with no check of who asks: the token's own resolver has matched its secret.
 */
export const ownerContextOf = resolveOwner;

/**
 * Whether a session proved at `authTime` still counts: its account may authenticate and has not
 * ended its sessions since, the check `getAuth` makes on every request.
 *
 * @internal Reads the account's session epoch, which only `account` interprets.
 * @param userId - the session's account
 * @param authTime - the session's `auth_time`, epoch seconds
 */
export const sessionIsCurrent = (userId: string, authTime: number): Promise<boolean> =>
    resolveProof(userId, { authTime, amr: [] }).then((context) => context !== undefined);

/**
 * Whether sessions that ended at `endedAt` include a session proved at `authTime`: the epoch rule,
 * in whole seconds as `getAuth` applies it, so a login in the very second of the change is kept.
 *
 * @internal Applies the account's session epoch rule, which only `account` interprets.
 * @param authTime - a session's `auth_time`, epoch seconds
 * @param endedAt - when the account's sessions ended
 */
export const endedSessionsInclude = (authTime: number, endedAt: Date): boolean =>
    predatesSessionEpoch(authTime, endedAt);
