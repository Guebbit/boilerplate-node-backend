/**
 * @module
 * What `wishlist` adds to the sweeps' world: the world's product, saved by the account the sweep
 * runs as, so a wishlist path finds a line to act on.
 *
 * @see docs/build/module-removal.md#what-demo-remove-does-about-the-residue
 */
import type { SpecWorldContribution } from '@tests/spec-world';
import { callerContextAs } from '@tests/callers';
import { wishlistService } from '../service';

/** The product the world holds, saved to the owner's list. The id is the product's: that is what a line is. */
export const specWorld: SpecWorldContribution = {
    key: 'wishlistProductId',
    needs: ['productId'],
    seed: (owner, world) =>
        wishlistService
            .add(String(owner._id), world.productId, callerContextAs('customer', String(owner._id)))
            .then((saved) => {
                if (!saved.success) throw new Error('spec-world: the wishlist line was refused');
                return world.productId;
            }),
    pathPrefixes: [/^\/wishlist\//],
    personalData: 'wishlist'
};
