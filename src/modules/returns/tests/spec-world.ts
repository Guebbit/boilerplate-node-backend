/**
 * @module
 * What `returns` adds to the sweeps' world: a return the account the sweep runs as opened on a
 * delivered order of its own. Named by no path: a path that names a return would reach real rows and
 * ask the request sweeps' generated bodies for state they cannot carry.
 *
 * @see docs/build/module-removal.md#what-demo-remove-does-about-the-residue
 */
import type { SpecWorldContribution } from '@tests/spec-world';
import { callerContextAs, asCustomer } from '@tests/callers';
import { createProduct } from '@modules/products/tests/factories';
import { createOrder, toOrderItem } from '@modules/orders/tests/factories';
import { carryOrderTo } from '@modules/delivery/tests/factories';
import { OrderStatus } from '@types';
import { returnService } from '../services';

/** A withdrawal on an order that has been delivered, so the return is accepted. */
export const specWorld: SpecWorldContribution = {
    key: 'returnId',
    seed: async (owner) => {
        const userId = String(owner._id);
        const product = await createProduct({ price: '20.00' });
        const order = await createOrder(owner, [toOrderItem(product, 1)], {
            status: OrderStatus.processing
        });
        await carryOrderTo(String(order._id), 'delivered');
        const created = await returnService.createReturn(
            { orderId: String(order._id), reason: 'withdrawal' },
            asCustomer(userId),
            callerContextAs('customer', userId)
        );
        if (!created.success) throw new Error('spec-world: the return was refused');
        return String(created.data._id);
    },
    personalData: 'returns'
};
