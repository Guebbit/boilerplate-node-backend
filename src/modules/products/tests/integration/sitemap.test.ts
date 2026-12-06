/**
 * @module
 * What the products module lists in the sitemap: the public catalogue, each product at its page.
 * The sitemap's own files are `sitemap`'s tests; this is only the source.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { productsSitemapSource } from '../../sitemap';
import { createProduct, readProduct } from '../factories';

setupTestDb();

describe('the products sitemap source', () => {
    it('lists a public product at its page, dated by its updatedAt', async () => {
        const product = await createProduct();
        const id = String(product._id);

        const [entry] = await productsSitemapSource.page(1, 10);

        expect(entry.path).toBe(`products/${id}`);
        const stored = await readProduct(id);
        expect(entry.lastmod).toEqual(stored?.updatedAt);
        expect(await productsSitemapSource.count()).toBe(1);
    });

    it('leaves out a hidden product and a soft-deleted one', async () => {
        const listed = await createProduct();
        await createProduct({ active: false });
        await createProduct({ deletedAt: new Date() });

        expect(await productsSitemapSource.count()).toBe(1);
        const entries = await productsSitemapSource.page(1, 10);
        expect(entries.map(({ path }) => path)).toEqual([`products/${String(listed._id)}`]);
    });

    it('cuts the catalogue into runs of the size asked, oldest id first', async () => {
        const ids: string[] = [];
        for (let created = 0; created < 3; created += 1) {
            const product = await createProduct();
            ids.push(String(product._id));
        }

        const first = await productsSitemapSource.page(1, 2);
        const second = await productsSitemapSource.page(2, 2);

        expect([...first, ...second].map(({ path }) => path)).toEqual(
            ids.toSorted().map((id) => `products/${id}`)
        );
        expect(first).toHaveLength(2);
        expect(second).toHaveLength(1);
    });
});
