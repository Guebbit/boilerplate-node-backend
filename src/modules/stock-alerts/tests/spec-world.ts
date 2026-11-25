/**
 * @module
 * What `stock-alerts` adds to the sweeps' world: a request, by the account the sweep runs as, to be
 * told when a product that is out of stock is back.
 *
 * @see docs/build/module-removal.md#what-demo-remove-does-about-the-residue
 */
import type { SpecWorldContribution } from '@tests/spec-world';
import { createProduct } from '@modules/products/tests/factories';
import { stockAlertService } from '../service';

/** A product of its own with nothing on the shelf (a request for an available one is refused). The id is the product's. */
export const specWorld: SpecWorldContribution = {
    key: 'stockAlertProductId',
    seed: (owner) =>
        createProduct({ onHand: 0 }).then((product) =>
            stockAlertService.ask(String(owner._id), String(product._id)).then((asked) => {
                if (!asked.success) throw new Error('spec-world: the stock alert was refused');
                return String(product._id);
            })
        ),
    pathPrefixes: [/^\/stock-alerts\//],
    personalData: 'stockAlerts'
};
