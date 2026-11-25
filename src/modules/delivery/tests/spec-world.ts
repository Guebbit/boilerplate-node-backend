/**
 * @module
 * What `delivery` adds to the sweeps' world: a fulfillment order held for a paid preorder of the
 * account the sweep runs as, for `{id}` under `/delivery`.
 *
 * @see docs/build/module-removal.md#what-demo-remove-does-about-the-residue
 */
import type { SpecWorldContribution } from '@tests/spec-world';
import { DAY_MS } from '@domain-primitives/time';
import { fulfillmentOrdersOf, paidPreorderOrder } from './factories';

/** The one fulfillment order of a one-line preorder; reading them is what creates them. */
export const specWorld: SpecWorldContribution = {
    key: 'fulfillmentOrderId',
    seed: async (owner) => {
        const { orderId } = await paidPreorderOrder(
            [{ quantity: 1, releaseDate: new Date(Date.now() + 30 * DAY_MS) }],
            owner
        );
        const [fulfillmentOrder] = await fulfillmentOrdersOf(orderId);
        return String(fulfillmentOrder._id);
    },
    pathPrefixes: [/^\/delivery\//],
    personalData: 'fulfillmentOrders'
};
