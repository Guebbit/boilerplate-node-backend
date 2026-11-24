/**
 * @module
 * The one `users` step `orders` may call: the opening every staff action on an account shares.
 *
 * Why `orders` is the friend:  it places and lifts a purchase hold on an account, which is a staff
 *                              act on that account like any other and needs the same opening: the
 *                              account exists, and the caller may manage it if it holds a staff role.
 * Why it is not public:        a sibling that loaded the account without it would skip the
 *                              staff-role protection. It is the check, so it stays one copy.
 * Where it may be imported:    `orders` only (lint).
 *
 * @see docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel
 */

export { withClearedAccount } from '../services/cleared-account';
