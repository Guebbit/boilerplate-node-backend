/**
 * @module
 * What `payments` adds to the sweeps' world: the card payment the seeded order's buyer has opened,
 * for `{paymentId}` and every `/payments/...` path.
 *
 * @see docs/build/module-removal.md#what-demo-remove-does-about-the-residue
 */
import type { SpecWorldContribution } from '@tests/spec-world';
import { asCustomer } from '@tests/callers';
import { paymentService } from '../services';

/** An open intent on the world's order, not yet confirmed, so confirming and syncing it do something. */
export const specWorld: SpecWorldContribution = {
    key: 'paymentId',
    needs: ['orderId'],
    seed: (owner, world) =>
        paymentService.createIntent(world.orderId, asCustomer(String(owner._id))).then((intent) => {
            if (!intent.success) throw new Error('spec-world: the payment intent was refused');
            return intent.data.id;
        }),
    parameters: ['paymentId'],
    pathPrefixes: [/^\/payments\//],
    personalData: 'payments'
};
