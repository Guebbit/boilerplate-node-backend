/**
 * @module
 * The sitemap's languages follow the `locales` module: a language written through its service, or
 * switched off, changes every address and alternate. Lives here, not in the sitemap module, because
 * it needs `locales` and a strip of that module must not silently delete the sitemap's own tests.
 * This half lists only what every tier has (the static pages, the notes); the products half is
 * `tests/integration/sitemap-products.test.ts`.
 *
 * @see docs/modules/sitemap.md#the-files
 */

import { Readable } from 'node:stream';
import { parseSitemap } from 'sitemap';
import { setupTestDb } from '@tests/setup-test-db';
import { api } from '@tests/http';
import { withEnvironmentOverrides } from '@tests/environment';
import { createNote } from '@modules/notes/tests/factories';
import { NoteStatus } from '@types';
import { Types } from 'mongoose';
import { localeService } from '@modules/locales';
import { givenLocale } from '@modules/locales/tests/factories';
import { refreshLocaleOverrides, resetServedLanguages } from '@infrastructure/i18n';
import { registerModules } from '@kernel/registry';
import { resetDomainEvents } from '@kernel/events';
import { enabledModules } from '../../src/modules';

setupTestDb();

beforeEach(() => {
    // The served-language list is process memory, so the previous case's languages would leak in.
    resetServedLanguages();
    resetDomainEvents();
    registerModules(enabledModules);
});

/**
 * `givenLocale` writes the row only; the served list follows the overlay refresh that a real
 * language write triggers, so it is run here too.
 */
const givenServedLocale = (...args: Parameters<typeof givenLocale>) =>
    givenLocale(...args).then(() => refreshLocaleOverrides());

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

describe('GET /sitemap/pages-{page}.xml with the locales module', () => {
    it('points x-default at the first active language when the default one is deactivated', () =>
        withEnvironmentOverrides({ NODE_DEFAULT_LOCALE: 'de' }, async () => {
            await givenServedLocale('de', { active: false });

            const entries = await entriesOf('/sitemap/pages-1.xml');

            const legal = entries.find(({ url }) => url === `${FRONTEND}/it/legal`);
            expect(legal?.links).toEqual([
                { lang: 'en', url: `${FRONTEND}/en/legal` },
                { lang: 'it', url: `${FRONTEND}/it/legal` },
                { lang: 'x-default', url: `${FRONTEND}/en/legal` }
            ]);
        }));

    it('leaves out a switched-off language that has a deployed file, from every address and alternate', async () => {
        await givenServedLocale('it', { active: false });

        const entries = await entriesOf('/sitemap/pages-1.xml');

        const legal = entries.find(({ url }) => url === `${FRONTEND}/en/legal`);
        expect(entries.some(({ url }) => url.includes('/it/') || url.endsWith('/it'))).toBe(false);
        expect(legal?.links).toEqual([
            { lang: 'en', url: `${FRONTEND}/en/legal` },
            { lang: 'x-default', url: `${FRONTEND}/en/legal` }
        ]);
    });

    it('lists a newly registered active language, and leaves an inactive one out', async () => {
        await localeService.createLanguage({ tag: 'de', name: 'German', nativeName: 'Deutsch' });
        await localeService.createLanguage({
            tag: 'fr',
            name: 'French',
            nativeName: 'Français',
            active: false
        });

        const entries = await entriesOf('/sitemap/pages-1.xml');
        const urls = entries.map(({ url }) => url);

        expect(urls).toContain(`${FRONTEND}/de/legal`);
        expect(urls.some((url) => url.includes('/fr'))).toBe(false);
    });
});

describe('GET /sitemap/notes-{page}.xml with the locales module', () => {
    it('lists a published note once per active language, with every alternate', async () => {
        const note = await createNote({
            userId: new Types.ObjectId().toHexString(),
            status: NoteStatus.published,
            publishedAt: new Date()
        });
        const page = `notes/published/${String(note._id)}`;

        const entries = await entriesOf('/sitemap/notes-1.xml');

        expect(entries.map(({ url }) => url)).toEqual([
            `${FRONTEND}/en/${page}`,
            `${FRONTEND}/it/${page}`
        ]);
        expect(entries[0].links).toEqual([
            { lang: 'en', url: `${FRONTEND}/en/${page}` },
            { lang: 'it', url: `${FRONTEND}/it/${page}` },
            { lang: 'x-default', url: `${FRONTEND}/en/${page}` }
        ]);
    });
});
