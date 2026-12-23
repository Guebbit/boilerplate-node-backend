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

import { resolveOwner } from '../session/auth-context';

/**
 * The context of a token's owner, or `undefined` for an account that may not authenticate.
 *
 * @internal Builds a caller context with no check of who asks: the token's own resolver has matched its secret.
 */
export const ownerContextOf = resolveOwner;
