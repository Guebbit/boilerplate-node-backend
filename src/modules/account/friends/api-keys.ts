/**
 * @module
 * The `account` end of the one relationship `api-keys` has with it, beyond the events it hears: when
 * the session that made a shop key still counts, and which keys a wholesale sessions-end takes.
 *
 * Why `api-keys` is the friend: a key records the account's session epoch it was made under, and
 *                              only `account` interprets that value.
 * Where it may be imported:    `api-keys` only (lint).
 *
 * @see docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel
 */

import { madeByEndedSession as endedSessionRule } from '../domain/epoch';
import { sessionIsCurrent as sessionCheck } from '../session/auth-context';

/**
 * Whether a session proved under `epoch` still counts: its account may authenticate and still holds
 * that epoch. Asked again after a key's insert, to catch a session that ended while it ran.
 *
 * @internal Reads the account's session epoch, which only `account` interprets.
 */
export const sessionIsCurrent = sessionCheck;

/**
 * Whether sessions that ended at `endedAt` include the one a key was made under: the epoch rule, by
 * order, so a redelivered event spares what a later login made. A key with no epoch is taken.
 *
 * @internal Applies the account's session epoch rule, which only `account` interprets.
 */
export const madeByEndedSession = endedSessionRule;
