/**
 * A language-neutral read answers every caller the same, and says so.
 *
 * Risk:    `attachLocale` runs before routing, so which paths skip `Vary: Accept-Language` and
 *          `Content-Language` is a LIST there, apart from the routes that declare `languageNeutral`.
 *          A route on one list and not the other either splits its cache by a language its body
 *          never uses, or shares an answer whose words differ.
 * Asserts: the two lists are equal; on every listed route two languages get one body and no
 *          language headers; a refusal there is still labelled with the visitor's language.
 * Real:    the app, the routers and the middleware chain.
 *
 * No module of this tier declares a language-neutral read, so the refusal case installs one as a
 * fixture, as `setLanguageNeutralReads` allows, and puts the list back after.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { ADMIN_KEY, api } from '@tests/http';
import { asStub } from '@tests/stub';
import { languageNeutralReads } from '@tests/cached-routes';
import { enabledModules } from '../../src/modules';
import { setLanguageNeutralReads } from '@infrastructure/http/middlewares/locale';
import { resolveLanguageNeutralReads } from '@kernel/registry';
import { router as configRoutes } from '../../src/app/config-routes';

setupTestDb();

/** What `attachLocale` treats as language-neutral: what the installed modules declare, plus `/config`. */
const LANGUAGE_NEUTRAL_READS = ['/config', ...resolveLanguageNeutralReads(enabledModules)];

describe('the registry and the routes agree', () => {
    it('lists, per module, exactly the routes that declare languageNeutral', () => {
        const disagreeing = enabledModules.filter(
            ({ mounts = [], languageNeutralReads: listed = [] }) =>
                JSON.stringify(languageNeutralReads(mounts)) !== JSON.stringify(listed.toSorted())
        );

        expect(disagreeing.map(({ name }) => name)).toEqual([]);
        // The canary: the loops below are driven by this list, and `/config` is always on it.
        expect(LANGUAGE_NEUTRAL_READS).toContain('/config');
    });

    it('serves `/config`, the one read no module owns, from the app’s own router', () => {
        // Express keeps a route's path and methods on its layer (undocumented, pinned by `router-internals.test.ts`).
        const layers = asStub<{ route?: { path: string; methods: Record<string, boolean> } }[]>(
            configRoutes.stack
        );

        expect(layers.some(({ route }) => route?.path === '/config' && route.methods.get)).toBe(
            true
        );
    });
});

describe.each(LANGUAGE_NEUTRAL_READS)('GET %s', (path) => {
    it('answers two languages with one body and no language header', async () => {
        const english = await api().get(path).set('Accept-Language', 'en');
        const italian = await api().get(path).set('Accept-Language', 'it');

        expect(english.status).toBe(200);
        expect(italian.body).toEqual(english.body);
        expect(english.headers['content-language']).toBeUndefined();
        expect(italian.headers['content-language']).toBeUndefined();
        expect(english.headers.vary ?? '').not.toMatch(/accept-language/i);
    });
});

describe('a refusal on a language-neutral read', () => {
    beforeEach(() => {
        setLanguageNeutralReads(['/notes/{id}']);
    });

    afterEach(() => {
        setLanguageNeutralReads([]);
    });

    it('is still labelled with the visitor’s language, and says it varies', async () => {
        const refused = await api()
            .get('/notes/000000000000000000000000')
            .set('Authorization', `Bearer ${ADMIN_KEY}`)
            .set('Accept-Language', 'it');

        expect(refused.status).toBe(404);
        expect(refused.headers['content-language']).toBe('it');
        expect(refused.headers.vary).toMatch(/accept-language/i);
        expect(refused.headers['cache-control']).toBe('no-store');
    });
});
