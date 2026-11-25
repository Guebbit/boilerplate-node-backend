/**
 * @module
 * What `cart` adds to the sweeps' world: the world's product, one unit of it in the cart of the
 * account the sweep runs as. Named by no path: a cart with a physical line makes `POST /cart/checkout`
 * ask for a shipping method, which the request sweeps' generated body cannot carry.
 *
 * @see docs/build/module-removal.md#what-demo-remove-does-about-the-residue
 */
import type { SpecWorldContribution } from '@tests/spec-world';
import { cartService } from '../services';

/** One unit of the world's product in the owner's cart. The id is the product's: that is what a line is. */
export const specWorld: SpecWorldContribution = {
    key: 'cartProductId',
    needs: ['productId'],
    seed: (owner, world) =>
        cartService.addItemById(String(owner._id), world.productId, 1).then((saved) => {
            if (!saved.success) throw new Error('spec-world: the cart line was refused');
            return world.productId;
        }),
    personalData: 'cart'
};
