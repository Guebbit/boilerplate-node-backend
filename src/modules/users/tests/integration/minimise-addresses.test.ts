// requires-module: addresses
/**
 * @module
 * What inactivity minimisation does to the account's address book: it drops the book and keeps
 * the login, and leaves an active account's book alone. The account half is
 * `src/modules/users/tests/integration/minimise.test.ts`; this file goes with the shop modules when they are removed.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { resetDomainEvents } from '@kernel/events';
import { registerModules } from '@kernel/registry';
import accountModule from '@modules/account/module';
import addressesModule from '@modules/addresses/module';
import { giveAddress } from '@modules/addresses/tests/factories';
import { addressService } from '@modules/addresses';
import { accountUserService } from '../../friends/account';
import { createUser } from '@modules/users/tests/factories';
import usersModule from '../../module';
import { userModel } from '../../model';

setupTestDb();

/** A long time ago, comfortably past the cutoff below. */
const LONG_AGO = new Date('2020-01-01T00:00:00Z');

/** The moment `days` days before now. */
const daysAgo = (days: number): Date => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

/** The caller's saved addresses. */
const addressesOf = (userId: string) => addressService.list(userId).then((view) => view.addresses);

/** A customer with an address book, quiet since long ago when `inactive` is set. */
const customerWithBook = async (name: string, inactive: boolean) => {
    const user = await createUser({ email: `${name}@minimise.test`, username: name }, 'customer');
    await giveAddress(user.id);
    if (inactive)
        // `createdAt` is immutable, hence `overwriteImmutable`.
        await userModel
            .updateOne(
                { _id: user.id },
                { $set: { createdAt: LONG_AGO } },
                { timestamps: false, overwriteImmutable: true }
            )
            .exec();
    return user;
};

describe('inactivity minimisation and the address book', () => {
    beforeEach(() => {
        registerModules([accountModule, usersModule, addressesModule]);
    });

    afterEach(() => {
        resetDomainEvents();
    });

    it('drops the address book of a quiet account', async () => {
        const user = await customerWithBook('quiet', true);

        const result = await accountUserService.minimiseInactiveBefore(daysAgo(30));

        expect(result).toEqual({ minimised: 1, failed: 0 });
        expect(await addressesOf(user.id)).toEqual([]);
    });

    it('keeps the address book of an active account', async () => {
        const user = await customerWithBook('active', false);

        const result = await accountUserService.minimiseInactiveBefore(daysAgo(30));

        expect(result).toEqual({ minimised: 0, failed: 0 });
        expect(await addressesOf(user.id)).toHaveLength(1);
    });
});
