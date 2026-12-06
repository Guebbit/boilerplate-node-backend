/**
 * @module
 * Sitemap: `sitemap.xml` for search engines, built on request from what the modules list. Owns no
 * collection and imports no module: every other module's pages arrive through the registry.
 *
 * @see docs/modules/sitemap.md#its-neighbourhood
 */

import { resolveSitemapSources, type AppModule } from '@kernel/registry';
import { sitemapConfig } from './config';
import { pagesSitemapSource } from './pages';
import { router } from './routes';
import { sitemapService } from './service';

/**
 * Once every enabled module is known, collect their `sitemapSources` declarations — `subscribe()`
 * runs too early for this, the same reason `webhooks` collects its `publicEvents` here.
 *
 * @param modules - every enabled module, in registration order
 */
const onRegistered = (modules: readonly AppModule[]): void => {
    sitemapService.setSources(resolveSitemapSources(modules));
};

/** This module's manifest entry: its routes, its settings and its own source. */
export default {
    name: 'sitemap',
    mounts: [{ basePath: '/sitemap', routes: router }],
    config: [sitemapConfig.slice],
    sitemapSources: { pages: pagesSitemapSource },
    onRegistered,
    /** Owns no collection: it publishes addresses that are already public. */
    personalData: 'none'
} satisfies AppModule;
