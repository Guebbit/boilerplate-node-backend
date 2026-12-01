/**
 * @module
 * What `POST /cart/items` and `PATCH /cart/items/{productId}` tell the usage analytics: only a
 * write that landed, with what it wrote. A change that wrote nothing is not a cart update, and a
 * clamped one reports the units that really went in, not the number the shopper asked for.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { testCallerContext } from '@tests/callers';
import { observePort } from '@tests/ports';
import { asSuccess } from '@tests/response';
import { createUser } from '@modules/users/tests/factories';
import { createProduct } from '@modules/products/tests/factories';
import * as analyticsPort from '@infrastructure/observability/analytics';
import { cartAnalyticsEvents } from '../../analytics';
import { cartService } from '../../services';
import { cartRepository } from '../../repository';
import { cartModel } from '../../model';

/**
 * The analytics port is REPLACED with a recording wrapper around the real one, as in
 * `merge-effects.test.ts`: `jest.spyOn` cannot redefine the non-configurable property a
 * CommonJS namespace import exposes under the swc transform the mutation runs use.
 */
jest.mock('@infrastructure/observability/analytics', () => {
    const actual = jest.requireActual<typeof import('@infrastructure/observability/analytics')>(
        '@infrastructure/observability/analytics'
    );
    return { __esModule: true, ...actual, emitAnalyticsEvent: jest.fn(actual.emitAnalyticsEvent) };
});

setupTestDb();

afterEach(() => {
    jest.restoreAllMocks();
});

/** What the cart holds for one product; `undefined` when it holds no such line. */
const heldOf = (userId: string, productId: string) =>
    cartRepository
        .findByUserId(userId)
        .then((cart) => cart?.items.find((item) => String(item.productId) === productId)?.quantity);

/** The events the port was asked to send, as `[name, quantity]` pairs. */
const sentOf = (calls: readonly (readonly [analyticsPort.AnalyticsEventInput])[]) =>
    calls.map(([event]) => [event.event, event.properties?.quantity]);

describe('a cart write that changed nothing sends no usage event', () => {
    it('POST of a line that already holds all that can be bought', async () => {
        const user = await createUser();
        const product = await createProduct({ onHand: 3 });
        const id = String(product._id);
        await cartService.addItemById(user.id, id, 3);
        const emit = observePort(analyticsPort.emitAnalyticsEvent);

        const answer = asSuccess(await cartService.addItem(user.id, id, 2, testCallerContext));

        expect(answer.data.warnings).toEqual([expect.anything()]);
        await expect(heldOf(user.id, id)).resolves.toBe(3);
        expect(emit).toHaveBeenCalledTimes(0);
    });

    it('PATCH to the quantity the line already holds', async () => {
        const user = await createUser();
        const product = await createProduct({ onHand: 5 });
        const id = String(product._id);
        await cartService.addItemById(user.id, id, 2);
        const emit = observePort(analyticsPort.emitAnalyticsEvent);

        asSuccess(await cartService.updateItemQuantity(user.id, id, 2, testCallerContext));

        await expect(heldOf(user.id, id)).resolves.toBe(2);
        expect(emit).toHaveBeenCalledTimes(0);
    });

    it('POST of a sold-out product that has no line', async () => {
        const user = await createUser();
        const product = await createProduct({ onHand: 0 });
        const id = String(product._id);
        const emit = observePort(analyticsPort.emitAnalyticsEvent);

        const answer = asSuccess(await cartService.addItem(user.id, id, 1, testCallerContext));

        expect(answer.data.warnings).toEqual([expect.anything()]);
        await expect(heldOf(user.id, id)).resolves.toBeUndefined();
        expect(emit).toHaveBeenCalledTimes(0);
    });

    it('PATCH that loses a race to an identical write', async () => {
        const user = await createUser();
        const product = await createProduct({ onHand: 9 });
        const id = String(product._id);
        await cartService.addItemById(user.id, id, 2);
        const write = cartRepository.upsertLine.bind(cartRepository);
        // Between the service's read and its write, an identical PATCH lands first.
        jest.spyOn(cartRepository, 'upsertLine').mockImplementationOnce((...args) =>
            write(user.id, id, 5, 'update').then(() => write(...args))
        );
        const emit = observePort(analyticsPort.emitAnalyticsEvent);

        asSuccess(await cartService.updateItemQuantity(user.id, id, 5, testCallerContext));

        await expect(heldOf(user.id, id)).resolves.toBe(5);
        expect(emit).toHaveBeenCalledTimes(0);
    });
});

describe('a clamped cart write reports what it wrote', () => {
    it('POST that makes a new line reports the units the line got', async () => {
        const user = await createUser();
        const product = await createProduct({ onHand: 3 });
        const id = String(product._id);
        const emit = observePort(analyticsPort.emitAnalyticsEvent);

        await cartService.addItem(user.id, id, 5, testCallerContext);

        await expect(heldOf(user.id, id)).resolves.toBe(3);
        expect(emit).toHaveBeenCalledTimes(1);
        expect(emit).toHaveBeenCalledWith(
            expect.objectContaining({
                event: cartAnalyticsEvents.CART_ITEM_ADDED,
                properties: { product_id: id, quantity: 3 }
            })
        );
    });

    it('POST that grows a line reports the units ADDED', async () => {
        const user = await createUser();
        const product = await createProduct({ onHand: 5 });
        const id = String(product._id);
        await cartService.addItemById(user.id, id, 3);
        const emit = observePort(analyticsPort.emitAnalyticsEvent);

        await cartService.addItem(user.id, id, 4, testCallerContext);

        await expect(heldOf(user.id, id)).resolves.toBe(5);
        expect(emit).toHaveBeenCalledTimes(1);
        expect(emit).toHaveBeenCalledWith(
            expect.objectContaining({
                event: cartAnalyticsEvents.CART_ITEM_UPDATED,
                properties: { product_id: id, quantity: 2 }
            })
        );
    });

    it('PATCH reports the quantity the line now HOLDS', async () => {
        const user = await createUser();
        const product = await createProduct({ onHand: 5 });
        const id = String(product._id);
        await cartService.addItemById(user.id, id, 2);
        const emit = observePort(analyticsPort.emitAnalyticsEvent);

        await cartService.updateItemQuantity(user.id, id, 8, testCallerContext);

        await expect(heldOf(user.id, id)).resolves.toBe(5);
        expect(emit).toHaveBeenCalledTimes(1);
        expect(emit).toHaveBeenCalledWith(
            expect.objectContaining({
                event: cartAnalyticsEvents.CART_ITEM_UPDATED,
                properties: { product_id: id, quantity: 5 }
            })
        );
    });
});

describe('a cart write as asked (guard)', () => {
    it('sends one event each: ADDED 2, UPDATED 1 (units added), UPDATED 5 (held)', async () => {
        const user = await createUser();
        const product = await createProduct({ onHand: 9 });
        const id = String(product._id);

        const steps = [
            () => cartService.addItem(user.id, id, 2, testCallerContext),
            () => cartService.addItem(user.id, id, 1, testCallerContext),
            () => cartService.updateItemQuantity(user.id, id, 5, testCallerContext)
        ];
        const expected = [
            [cartAnalyticsEvents.CART_ITEM_ADDED, 2],
            [cartAnalyticsEvents.CART_ITEM_UPDATED, 1],
            [cartAnalyticsEvents.CART_ITEM_UPDATED, 5]
        ];

        for (const [index, step] of steps.entries()) {
            const emit = observePort(analyticsPort.emitAnalyticsEvent);
            asSuccess(await step());
            expect(emit).toHaveBeenCalledTimes(1);
            expect(sentOf(emit.mock.calls)).toEqual([expected[index]]);
        }
    });
});

describe('the repository says what a line write did', () => {
    it('answers created, changed or unchanged, and leaves __v alone for unchanged', async () => {
        const user = await createUser();
        const product = await createProduct({ onHand: 9 });
        const id = String(product._id);

        const created = await cartRepository.upsertLine(user.id, id, 2, 'set');
        const changed = await cartRepository.upsertLine(user.id, id, 3, 'set');
        const cartBefore = await cartModel.findOne({ userId: user.id });
        const sameSet = await cartRepository.upsertLine(user.id, id, 3, 'set');
        const sameUpdate = await cartRepository.upsertLine(user.id, id, 3, 'update');
        const cartAfter = await cartModel.findOne({ userId: user.id });

        expect(created).toMatchObject({ outcome: 'created' });
        expect(changed).toMatchObject({ outcome: 'changed' });
        expect(sameSet).toMatchObject({ outcome: 'unchanged' });
        expect(sameUpdate).toMatchObject({ outcome: 'unchanged' });
        expect(cartAfter?.__v).toBe(cartBefore?.__v);
    });
});
