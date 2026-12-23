/**
 * @module
 * The pure rule of protecting people: may a caller change an account. No I/O; the lookup that
 * feeds it lives in `services/protection.ts`.
 *
 * @see docs/modules/access.md#protecting-people
 */

/**
 * The protection rule itself, as a pure question: may a caller change this account? Yes when the
 * account holds no staff role, or the caller holds `assign:Role`; there is no own-account
 * exemption. A key is not the account that created it; a personal token is its owner, and none
 * holds `assign:Role`, so an administrator's token gets 403 on every staff account, its owner's
 * included. Asked by `services/protection.ts` after a lookup, and by `users` of a whole page.
 *
 * @param caller - who is asking: whether they hold `assign:Role`
 * @param account - the account in question: its id and whether it holds a staff role
 */
export const mayChangeAccount = (
    caller: { holdsAssignRole: boolean },
    account: { holdsStaffRole: boolean }
): boolean => !account.holdsStaffRole || caller.holdsAssignRole;
