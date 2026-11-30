/**
 * @module
 * The two totals `inventory` adds to the observability overview. The keys are asserted here and
 * nowhere else: the overview names no shop figure, so a renamed one would otherwise slip through.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { resolveFigures } from '@kernel/registry';
import { createProduct } from '@modules/products/tests/factories';
import inventoryModule from '../../module';
import { stockLevelModel } from '../../model';

setupTestDb();

/** Inventory's own figures, resolved the way the overview's `onRegistered` resolves them. */
const figures = resolveFigures([inventoryModule]);

describe('inventory figures', () => {
    beforeEach(() => stockLevelModel.deleteMany({}));

    it('declares exactly inventory.lowStock and inventory.unitsReserved', () => {
        expect(Object.keys(figures).toSorted()).toEqual([
            'inventory.lowStock',
            'inventory.unitsReserved'
        ]);
    });

    it('counts low stock among public products only, with preorders out', async () => {
        await createProduct({ active: true, onHand: 2, reserved: 0 });
        await createProduct({ active: true, onHand: 40, reserved: 40 });
        await createProduct({ active: true, onHand: 400, reserved: 0 });
        await createProduct({ active: false, onHand: 1, reserved: 0 });
        await createProduct({
            active: true,
            onHand: 0,
            releaseDate: new Date(Date.now() + 86_400_000).toISOString()
        });

        await expect(figures['inventory.lowStock']()).resolves.toBe(2);
    });

    it('sums the units held by reservations, inactive products included', async () => {
        await expect(figures['inventory.unitsReserved']()).resolves.toBe(0);

        await createProduct({ active: true, onHand: 40, reserved: 30 });
        await createProduct({ active: false, onHand: 5, reserved: 4 });

        await expect(figures['inventory.unitsReserved']()).resolves.toBe(34);
    });
});
