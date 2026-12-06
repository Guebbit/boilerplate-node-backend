/**
 * @module
 * The sitemap over HTTP with the real modules registered, and the sources swapped for fixtures
 * where the case is about the files and not about any module's pages: the index and the files it
 * names, one entry per language with its alternates, `lastmod`, the split at the file limit, and
 * the 404 for a file the index does not list. What each module lists is that module's own test.
 *
 * @see docs/modules/sitemap.md#the-files
 */

import { Readable } from 'node:stream';
import { parseSitemap, parseSitemapIndex } from 'sitemap';
import { setupTestDb } from '@tests/setup-test-db';
import { api } from '@tests/http';
import { withEnvironmentOverrides } from '@tests/environment';
import { resetServedLanguages } from '@infrastructure/i18n';
import { registerModules, type SitemapSource } from '@kernel/registry';
import { resetDomainEvents } from '@kernel/events';
import { enabledModules } from '../../../../modules';
import { STATIC_PAGES } from '../../config';
import { sitemapService } from '../../service';

setupTestDb();

beforeEach(() => {
    // The served-language list is process memory, so the previous case's languages would leak in.
    resetServedLanguages();
    resetDomainEvents();
    registerModules(enabledModules);
});

/** The frontend origin the test environment points links at. */
const FRONTEND = 'http://localhost:8080';

/** This API's own origin, which the index names its files on. */
const API_ORIGIN = 'http://localhost:3000';

/** A moment a fixture page was last changed. */
const CHANGED = new Date('2026-03-04T05:06:07.000Z');

/**
 * A source of `total` pages named `<prefix>-<n>`, each dated, in order.
 * @param prefix - the path stem
 * @param total - how many pages it lists
 */
const listing = (prefix: string, total: number): SitemapSource => ({
    count: () => Promise.resolve(total),
    page: (page, size) =>
        Promise.resolve(
            Array.from(
                { length: Math.max(0, Math.min(size, total - (page - 1) * size)) },
                (_, index) => ({
                    path: `${prefix}/${String((page - 1) * size + index + 1)}`,
                    lastmod: CHANGED
                })
            )
        )
});

/** The sitemap file at `path`, parsed as a sitemap (which fails on malformed XML). */
const entriesOf = (path: string) =>
    api()
        .get(path)
        .then((response) => {
            expect(response.status).toBe(200);
            return parseSitemap(Readable.from([response.text]));
        });

/** The addresses the index lists, parsed as a sitemap index. */
const filesOf = () =>
    api()
        .get('/sitemap/index.xml')
        .then((response) => {
            expect(response.status).toBe(200);
            return parseSitemapIndex(Readable.from([response.text]));
        })
        .then((files) => files.map(({ url }) => url));

describe('GET /sitemap/index.xml', () => {
    it('names one file per source, sources alphabetically, as cacheable XML', async () => {
        sitemapService.setSources({ pages: listing('p', 1), blog: listing('b', 1) });

        const response = await api().get('/sitemap/index.xml');

        expect(response.headers['content-type']).toMatch(/^application\/xml/);
        expect(response.headers['cache-control']).toBe('public, max-age=3600');
        expect(await filesOf()).toEqual([
            `${API_ORIGIN}/sitemap/blog-1.xml`,
            `${API_ORIGIN}/sitemap/pages-1.xml`
        ]);
    });

    it('leaves out a source that lists nothing', async () => {
        sitemapService.setSources({ pages: listing('p', 1), blog: listing('b', 0) });

        expect(await filesOf()).toEqual([`${API_ORIGIN}/sitemap/pages-1.xml`]);
    });

    it('names a second file for a source once it passes the limit', () =>
        withEnvironmentOverrides({ NODE_SITEMAP_URL_LIMIT: '4' }, async () => {
            // Two languages and four URLs a file: two pages to a file, so three pages need two files.
            sitemapService.setSources({ blog: listing('b', 3) });

            expect(await filesOf()).toEqual([
                `${API_ORIGIN}/sitemap/blog-1.xml`,
                `${API_ORIGIN}/sitemap/blog-2.xml`
            ]);
        }));
});

describe('GET /sitemap/pages-{page}.xml', () => {
    it('lists the home page and every static page once per active language, with every alternate and x-default', async () => {
        const entries = await entriesOf('/sitemap/pages-1.xml');
        const urls = entries.map(({ url }) => url);

        expect(urls).toHaveLength(STATIC_PAGES.length * 2);
        expect(urls).toEqual(expect.arrayContaining([`${FRONTEND}/en`, `${FRONTEND}/it`]));
        expect(urls).toEqual(
            expect.arrayContaining([`${FRONTEND}/en/legal`, `${FRONTEND}/it/terms`])
        );

        const legal = entries.find(({ url }) => url === `${FRONTEND}/it/legal`);
        expect(legal?.links).toEqual([
            { lang: 'en', url: `${FRONTEND}/en/legal` },
            { lang: 'it', url: `${FRONTEND}/it/legal` },
            { lang: 'x-default', url: `${FRONTEND}/en/legal` }
        ]);
        // Nothing dates a prose page.
        expect(entries.every(({ lastmod }) => lastmod === undefined)).toBe(true);
    });
});

describe('GET /sitemap/{source}-{page}.xml', () => {
    it('lists a source page once per language, with alternates and the source`s own lastmod', async () => {
        sitemapService.setSources({ blog: listing('posts', 1) });

        const entries = await entriesOf('/sitemap/blog-1.xml');

        expect(entries.map(({ url }) => url)).toEqual([
            `${FRONTEND}/en/posts/1`,
            `${FRONTEND}/it/posts/1`
        ]);
        expect(entries.map(({ lastmod }) => lastmod)).toEqual([
            CHANGED.toISOString(),
            CHANGED.toISOString()
        ]);
        expect(entries[0].links).toEqual([
            { lang: 'en', url: `${FRONTEND}/en/posts/1` },
            { lang: 'it', url: `${FRONTEND}/it/posts/1` },
            { lang: 'x-default', url: `${FRONTEND}/en/posts/1` }
        ]);
    });

    it('splits at the file limit, counting each language, so no file passes it', () =>
        withEnvironmentOverrides({ NODE_SITEMAP_URL_LIMIT: '4' }, async () => {
            // Two languages and four URLs a file: two pages to a file, so five pages need three.
            sitemapService.setSources({ blog: listing('posts', 5) });

            const files = await filesOf();
            const runs = await Promise.all(files.map((file) => entriesOf(new URL(file).pathname)));

            expect(files).toHaveLength(3);
            expect(runs.map((run) => run.length)).toEqual([4, 4, 2]);
            const listed = new Set(runs.flat().map(({ url }) => url.split('/').at(-1)));
            expect(listed).toEqual(new Set(['1', '2', '3', '4', '5']));
        }));

    it.each(['2', '0', '01', 'abc', '-1', '99999999999999999999'])(
        'answers 404 for a file the index does not list (%s)',
        async (page) => {
            sitemapService.setSources({ blog: listing('posts', 1) });

            const response = await api().get(`/sitemap/blog-${page}.xml`);

            expect(response.status).toBe(404);
        }
    );

    it.each(['unknown', 'constructor', 'Blog', 'blog2', 'bl-og', 'a'.repeat(33)])(
        'answers 404 for a source nothing registered (%s)',
        async (source) => {
            sitemapService.setSources({ blog: listing('posts', 1) });

            const response = await api().get(`/sitemap/${source}-1.xml`);

            expect(response.status).toBe(404);
        }
    );

    it('answers 404 for a source that lists nothing', async () => {
        sitemapService.setSources({ blog: listing('posts', 0) });

        const response = await api().get('/sitemap/blog-1.xml');

        expect(response.status).toBe(404);
    });
});
