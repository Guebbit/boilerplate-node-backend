/**
 * @module
 * What a module's `accountView` may add to the account answer: never a member `account` fills
 * itself. The type is the guard, so `tsc` checks this file more than jest does: a base key that
 * became settable turns the `@ts-expect-error` below into an error.
 */

import type { AppModule } from '@kernel/registry';
import '../../session/account-view';

/** A part that adds no base member. */
const addsOwnMember: AppModule['accountView'] = () => Promise.resolve({});

/** A part that also names a base member, so it must not compile. */
// @ts-expect-error `abilities` is the base answer's own member.
const setsBaseMember: AppModule['accountView'] = () =>
    Promise.resolve({
        abilities: {
            secondFactorRequired: false,
            grantableRoles: [],
            tenant: [],
            platform: [],
            version: 1
        }
    });

/** A part that names the lock date, which only `account` may answer. */
// @ts-expect-error `unverifiedLockAt` is the base answer's own member.
const setsLockDate: AppModule['accountView'] = () =>
    Promise.resolve({ unverifiedLockAt: '2030-01-08T00:00:00.000Z' });

describe('AppModule.accountView', () => {
    it('takes a part that adds a member and refuses one that sets a base member', () => {
        expect([addsOwnMember, setsBaseMember, setsLockDate]).toHaveLength(3);
    });
});
