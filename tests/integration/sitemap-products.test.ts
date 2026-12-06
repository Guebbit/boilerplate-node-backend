/**
 * @module
 * The sitemap with the shop's catalogue: what the whole sitemap lists on this tier, and how a
 * product's `lastmod` moves. The half every tier has is `tests/integration/sitemap-languages.test.ts`.
 *
 * Lives here, not in a module, because it needs `sitemap`, `notes`, `products`, `inventory` and
 * `locales` together, and no one of them depends on all the others.
 *
 * @see docs/modules/sitemap.md#the-files
 */

import { Readable } from 'node:stream';
import { Types } from 'mongoose';
import { parseSitemap, parseSitemapIndex } from 'sitemap';
import { NoteStatus } from '@types';
import { setupTestDb } from '@tests/setup-test-db';
import { api } from '@tests/http';
import { testCallerContext } from '@tests/callers';
import { createProduct } from '@modules/products/tests/factories';
import { createNote } from '@modules/notes/tests/factories';
import { inventoryService } from '@modules/inventory';
import { localeService } from '@modules/locales';
import { givenLocale } from '@modules/locales/tests/factories';
import { refreshLocaleOverrides, resetServedLanguages } from '@infrastructure/i18n';
import { registerModules } from '@kernel/registry';
import { resetDomainEvents } from '@kernel/events';
import { STATIC_PAGES } from '../../src/modules/sitemap/config';
import { enabledModules } from '../../src/modules';

setupTestDb();

beforeEach(() => {
    // The served-language list is process memory, so the previous case's languages would leak in.
    resetServedLanguages();
    resetDomainEvents();
    registerModules(enabledModules);
});

/** The frontend origin the test environment points links at. */
const FRONTEND = 'http://localhost:8080';

/** The sitemap file at `path`, parsed as a sitemap (which fails on malformed XML). */
const entriesOf = (path: string) =>
    api()
        .get(path)
        .then((response) => {
            expect(response.status).toBe(200);
            return parseSitemap(Readable.from([response.text]));
        });

/** The paths of the files the index lists, parsed as a sitemap index. */
const filesOf = () =>
    api()
        .get('/sitemap/index.xml')
        .then((response) => {
            expect(response.status).toBe(200);
            return parseSitemapIndex(Readable.from([response.text]));
        })
        .then((files) => files.map(({ url }) => new URL(url).pathname));

/** The first `lastmod` the products file gives, as a time. */
const lastmodOf = (): Promise<number> =>
    entriesOf('/sitemap/products-1.xml').then(([entry]) => new Date(entry.lastmod!).getTime());

describe('the whole sitemap with the catalogue', () => {
    it('lists the static pages, the public products and the published notes, and nothing else', async () => {
        const product = await createProduct();
        await createProduct({ active: false });
        const note = await createNote({
            userId: new Types.ObjectId().toHexString(),
            status: NoteStatus.published,
            publishedAt: new Date()
        });
        await createNote({ userId: new Types.ObjectId().toHexString() });

        const files = await filesOf();
        const listed = await Promise.all(files.map((file) => entriesOf(file))).then((runs) =>
            runs.flat().map(({ url }) => url)
        );

        expect(files).toEqual([
            '/sitemap/notes-1.xml',
            '/sitemap/pages-1.xml',
            '/sitemap/products-1.xml'
        ]);
        expect(new Set(listed)).toEqual(
            new Set(
                [
                    ...STATIC_PAGES,
                    `products/${String(product._id)}`,
                    `notes/published/${String(note._id)}`
                ].flatMap((path) =>
                    ['en', 'it'].map((tag) => `${FRONTEND}/${tag}${path === '' ? '' : `/${path}`}`)
                )
            )
        );
        expect(listed).toHaveLength(new Set(listed).size);
    });

    it('lists no products file when the catalogue is empty', async () => {
        expect(await filesOf()).not.toContain('/sitemap/products-1.xml');
    });
});

describe('GET /sitemap/products-{page}.xml', () => {
    it('lists a public product once per language, with alternates and its updatedAt as lastmod', async () => {
        const product = await createProduct();
        const id = String(product._id);

        const entries = await entriesOf('/sitemap/products-1.xml');

        expect(entries.map(({ url }) => url)).toEqual([
            `${FRONTEND}/en/products/${id}`,
            `${FRONTEND}/it/products/${id}`
        ]);
        expect(entries[0].lastmod).toBeDefined();
        expect(entries[0].links).toEqual([
            { lang: 'en', url: `${FRONTEND}/en/products/${id}` },
            { lang: 'it', url: `${FRONTEND}/it/products/${id}` },
            { lang: 'x-default', url: `${FRONTEND}/en/products/${id}` }
        ]);
    });

    it('leaves lastmod alone when only stock changes', async () => {
        const product = await createProduct();
        const before = await lastmodOf();
        await new Promise((resolve) => setTimeout(resolve, 20));

        const received = await inventoryService.receive(
            String(product._id),
            3,
            undefined,
            testCallerContext
        );
        expect(received.success).toBe(true);

        expect(await lastmodOf()).toBe(before);
    });

    it('moves lastmod when a translation is edited', async () => {
        const product = await createProduct();
        const before = await lastmodOf();
        // `updatedAt` has millisecond resolution; this keeps the edit from landing in the same one.
        await new Promise((resolve) => setTimeout(resolve, 20));

        await givenLocale('it').then(() => refreshLocaleOverrides());
        const edit = await localeService.updateEntityTranslations('product', String(product._id), {
            it: { fields: { title: 'Un titolo nuovo' } }
        });

        expect(edit.success).toBe(true);
        expect(await lastmodOf()).toBeGreaterThan(before);
    });
});
