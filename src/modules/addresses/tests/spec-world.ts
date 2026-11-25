/**
 * @module
 * What `addresses` adds to the sweeps' world: one entry in the account's address book, for
 * `{addressId}` and every `/account/addresses` path.
 *
 * @see docs/build/module-removal.md#what-demo-remove-does-about-the-residue
 */
import type { SpecWorldContribution } from '@tests/spec-world';
import { addressService } from '../service';

/** An entry in the book of the account the sweep runs as; the first one is its default. */
export const specWorld: SpecWorldContribution = {
    key: 'addressId',
    seed: (owner) =>
        addressService
            .create(String(owner._id), {
                label: 'home',
                fullName: 'Ada Lovelace',
                street: 'Via Roma 1',
                city: 'Modena',
                zip: '41121',
                country: 'IT'
            })
            .then((created) => {
                // The book is empty for a fresh account, so the entry is never refused as a full book.
                if (!created.success) throw new Error('spec-world: the address was refused');
                return created.data.id;
            }),
    parameters: ['addressId'],
    pathPrefixes: [/^\/account\/addresses\//],
    personalData: 'addresses'
};
