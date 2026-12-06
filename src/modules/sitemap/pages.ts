/**
 * @module
 * The sitemap's own source: the home page and the static pages. They are the paired frontend's
 * public pages that take no id, so this is the one source that needs no module's data.
 *
 * @see docs/modules/sitemap.md#the-files
 */

import type { SitemapSource } from '@kernel/registry';
import { STATIC_PAGES } from './config';

/** The `pages` source. They carry no `lastmod`: nothing dates them. */
export const pagesSitemapSource: SitemapSource = {
    count: () => Promise.resolve(STATIC_PAGES.length),
    page: (page, size) =>
        Promise.resolve(
            STATIC_PAGES.slice((page - 1) * size, page * size).map((path) => ({ path }))
        )
};
