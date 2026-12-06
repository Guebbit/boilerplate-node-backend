/**
 * @module
 * The products a search engine may find: the public catalogue (active and not deleted), each at
 * its product page.
 *
 * @see docs/modules/products.md#the-sitemap
 */

import type { SitemapSource } from '@kernel/registry';
import { productPagePath } from './config';
import { countListed, listPublicPage } from './services/lookups';

/**
 * The `products` source: oldest id first, dated by `updatedAt` — which a translation edit also
 * moves, and a sale does not (stock lives in `inventory`).
 */
export const productsSitemapSource: SitemapSource = {
    count: countListed,
    page: (page, size) =>
        listPublicPage(page, size).then((rows) =>
            rows.map(({ id, updatedAt }) => ({ path: productPagePath(id), lastmod: updatedAt }))
        )
};
