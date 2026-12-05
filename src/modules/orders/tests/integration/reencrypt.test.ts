/**
 * @module
 * The manifest's `reencrypt` walk: after a PII key rotation, an order's frozen addresses and
 * notes move from the old key's label to the new key's, and the order still serializes. Read back raw, below the
 * repository's own decrypt, to see the stamped version.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { withEnvironmentOverrides } from '@tests/environment';
import { createUser } from '@modules/users/tests/factories';
import { createProduct } from '@modules/products/tests/factories';
import { keyVersionOf, parseVersionedKeyRing } from '@infrastructure/security/versioned-secret';
import ordersModule from '../../module';
import { orderModel, orderEventModel } from '../../model';
import { orderService } from '../../services';
import { callerContextAs, asAdmin } from '@tests/callers';
import { createOrder, toOrderItem, timelineAs } from '../factories';

setupTestDb();

/** A deployment mid-rotation: a new key in front, the worker's own test key behind. */
const ROTATED_PII_KEY = 'new-pii-key-material,test-pii-encryption-key';

/** The label the ring gives the new key. */
const [NEW_KEY] = parseVersionedKeyRing(ROTATED_PII_KEY);

describe('orders reencrypt', () => {
    it('moves addresses and notes to the new key and the order still serializes', async () => {
        const user = await createUser();
        const product = await createProduct();
        const order = await createOrder(user, [toOrderItem(product, 1)], {
            shippingAddress: {
                fullName: 'Ada Lovelace',
                street: '12 Analytical Engine Rd',
                city: 'London',
                zip: 'SW1A',
                country: 'GB'
            },
            notes: 'Leave with the concierge'
        });

        await withEnvironmentOverrides({ NODE_PII_ENCRYPTION_KEY: ROTATED_PII_KEY }, async () => {
            const report = await ordersModule.reencrypt(false);

            expect(report.rewritten).toBe(6);
            const raw = await orderModel.collection.findOne({ _id: order._id });
            expect(keyVersionOf(raw?.notes as string)).toBe(NEW_KEY.version);
            const reloaded = await orderModel.findById(order._id).exec();
            expect(reloaded?.toJSON().shippingAddress?.city).toBe('London');
        });
    });

    it('moves the billing VAT number with the rest of the billing address', async () => {
        const user = await createUser();
        const product = await createProduct();
        const order = await createOrder(user, [toOrderItem(product, 1)], {
            billingAddress: {
                fullName: 'Rossi Srl',
                street: 'Via Roma 1',
                city: 'Milano',
                zip: '20100',
                country: 'IT',
                vatNumber: 'IT01234567890'
            }
        });

        await withEnvironmentOverrides({ NODE_PII_ENCRYPTION_KEY: ROTATED_PII_KEY }, async () => {
            const report = await ordersModule.reencrypt(false);

            expect(report.rewritten).toBe(6);
            const raw = await orderModel.collection.findOne({ _id: order._id });
            expect(keyVersionOf(raw?.billingAddress.vatNumber as string)).toBe(NEW_KEY.version);
            const reloaded = await orderModel.findById(order._id).exec();
            expect(reloaded?.toJSON().billingAddress?.vatNumber).toBe('IT01234567890');
        });
    });

    it('moves a staff note on the timeline to the new key and it still reads back', async () => {
        const user = await createUser();
        const product = await createProduct();
        const order = await createOrder(user, [toOrderItem(product, 1)]);
        const id = String(order._id);
        await orderService.addNote(id, 'Called the buyer', callerContextAs('admin', 'admin-1'));

        await withEnvironmentOverrides({ NODE_PII_ENCRYPTION_KEY: ROTATED_PII_KEY }, async () => {
            const report = await ordersModule.reencrypt(false);

            expect(report.rewritten).toBe(1);
            const raw = await orderEventModel.collection.findOne({ type: 'note_added' });
            expect(keyVersionOf(raw?.text as string)).toBe(NEW_KEY.version);
            const rows = await timelineAs(id, asAdmin());
            expect(rows.find(({ type }) => type === 'note_added')).toMatchObject({
                text: 'Called the buyer'
            });
        });
    });
});
