/**
 * @module
 * The pure rule of protecting people: may a caller change an account. No I/O; the lookup that
 * feeds it lives in `services/protection.ts`.
 *
 * @see docs/modules/access.md#protecting-people
 */

/**
 * The protection rule itself, as a pure question: may a caller change this account? Yes when the
 * account holds no staff role, or the caller holds `assign:Role`. The rule has no own-account
 * exemption at all, so nobody, a key acting on the account that created it included, is let
 * through for being "own". The one place the rule is written: `services/protection.ts`'s `canChangeAccount` asks it after a lookup, and `users` asks it
 * of a whole page of rows after one batched lookup.
 *
 * @param caller - who is asking: whether they hold `assign:Role`
 * @param account - the account in question: its id and whether it holds a staff role
 */
export const mayChangeAccount = (
    caller: { holdsAssignRole: boolean },
    account: { holdsStaffRole: boolean }
): boolean => !account.holdsStaffRole || caller.holdsAssignRole;
