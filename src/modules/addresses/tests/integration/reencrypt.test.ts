/**
 * @module
 * The manifest's `reencrypt` walk: after a PII key rotation, address-book entries still stamped
 * with the old key's label move to the new key's, a second run changes nothing, and a dry run writes nothing. Read back raw,
 * below the repository's own decrypt, to see the stamped version.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { withEnvironmentOverrides } from '@tests/environment';
import { createUser } from '@modules/users/tests/factories';
import { keyVersionOf, parseVersionedKeyRing } from '@infrastructure/security/versioned-secret';
import addressesModule from '../../module';
import { addressBookModel } from '../../model';
import { addressService } from '../../service';

setupTestDb();

/** A deployment mid-rotation: a new key in front, the worker's own test key behind. */
const ROTATED_PII_KEY = 'new-pii-key-material,test-pii-encryption-key';

/** The labels the ring gives each key: the new key, then the one the rows were written under. */
const [NEW_KEY, OLD_KEY] = parseVersionedKeyRing(ROTATED_PII_KEY);

/** A full address, so the re-encryption pass has every encrypted field to rewrite. */
const ADDRESS = {
    fullName: 'Ada Lovelace',
    street: '12 Analytical Engine Rd',
    city: 'London',
    zip: 'SW1A',
    country: 'GB'
};

describe('addresses reencrypt', () => {
    it('moves the old label to the new key, changes nothing on a second run, and writes nothing on a dry run', async () => {
        const user = await createUser();
        await addressService.create(user.id, ADDRESS);
        const stored = () => addressBookModel.collection.findOne({ userId: user._id });

        await withEnvironmentOverrides({ NODE_PII_ENCRYPTION_KEY: ROTATED_PII_KEY }, async () => {
            const dry = await addressesModule.reencrypt(true);
            expect(dry.rewritten).toBe(0);
            expect(dry.found['addressbooks.items.city']).toEqual({ [OLD_KEY.version]: 1 });
            const before = await stored();
            expect(keyVersionOf(before?.items[0].city as string)).toBe(OLD_KEY.version);

            const first = await addressesModule.reencrypt(false);
            expect(first.rewritten).toBe(5);
            const moved = await stored();
            expect(keyVersionOf(moved?.items[0].city as string)).toBe(NEW_KEY.version);

            const second = await addressesModule.reencrypt(false);
            expect(second.rewritten).toBe(0);
            expect(await stored()).toEqual(moved);
            // And it still reads back, now under the new key alone.
            const view = await addressService.list(user.id);
            expect(view.addresses[0]).toMatchObject(ADDRESS);
        });
    });
});
