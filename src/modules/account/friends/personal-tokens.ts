/**
 * @module
 * The `account` end of the one relationship `personal-tokens` has with it: who owns a token, as the
 * caller context a session of theirs would get, and when a session still counts.
 *
 * Why `personal-tokens` is the friend: its resolver acts for the person who made the token, and
 *                                     only `account` knows when an account may authenticate.
 * Where it may be imported:           `personal-tokens` only (lint).
 *
 * @see docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel
 */

import { madeByEndedSession as endedSessionRule } from '../domain/epoch';
import { resolveOwner, sessionIsCurrent as sessionCheck } from '../session/auth-context';

/**
 * The context of a token's owner, or `undefined` for an account that may not authenticate.
 *
 * @internal Builds a caller context with no check of who asks: the token's own resolver has matched its secret.
 */
export const ownerContextOf = resolveOwner;

/**
 * Whether a session proved under `epoch` still counts: its account may authenticate and still holds
 * that epoch, the check `getAuth` makes on every request.
 *
 * @internal Reads the account's session epoch, which only `account` interprets.
 */
export const sessionIsCurrent = sessionCheck;

/**
 * Whether sessions that ended at `endedAt` include the one a credential was made under: the epoch
 * rule, by order, so a redelivered event spares what a later login made.
 *
 * @internal Applies the account's session epoch rule, which only `account` interprets.
 */
export const madeByEndedSession = endedSessionRule;
