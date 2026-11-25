// requires-module: payments, orders, products
/**
 * The sweeps' world seeds only what a request names, and names each path parameter's row by the
 * parameter first and the URL prefix second.
 *
 * @see docs/build/contract-request-data.md#the-world
 */
import { setupTestDb } from '@tests/setup-test-db';
import { createUser } from '@modules/users/tests/factories';
import type { Operation } from '@tests/spec-walk';
import { buildUrl, seedWorld } from '@tests/spec-world';

setupTestDb();

/** A GET with these path parameters; nothing else about it matters to the world. */
const operationAt = (path: string, pathParameters: string[]): Operation => ({
    path,
    method: 'get',
    pathParameters,
    pathParameterSchemas: {},
    queryParameters: [],
    requiredHeaders: [],
    isMultipart: false,
    requiresAuth: true
});

describe('seedWorld', () => {
    it('seeds the row a path names and the rows that one needs, and nothing else', async () => {
        const world = await seedWorld(await createUser(), '/payments/{id}');

        expect(Object.keys(world).toSorted()).toEqual(['orderId', 'paymentId', 'productId']);
    });

    it('seeds nothing for a collection path that names no row', async () => {
        const world = await seedWorld(await createUser(), '/orders');

        expect(world).toEqual({});
    });

    it('adds the rows a body names besides the path', async () => {
        const world = await seedWorld(await createUser(), '/orders', ['userId']);

        expect(Object.keys(world)).toEqual(['userId']);
    });

    it('seeds every row when no path is given', async () => {
        const world = await seedWorld(await createUser());

        expect(Object.keys(world)).toEqual(expect.arrayContaining(['orderId', 'paymentId']));
    });
});

describe('buildUrl', () => {
    it('names a row by the parameter before it names one by the URL prefix', async () => {
        // `/orders/` is the order's prefix, but `{productId}` can only mean a product.
        const operation = operationAt('/orders/{id}/lines/{productId}', ['id', 'productId']);
        const world = await seedWorld(await createUser(), operation.path);

        expect(buildUrl(operation, world)).toBe(
            `/orders/${world.orderId}/lines/${world.productId}`
        );
    });
});
