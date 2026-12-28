/**
 * @module
 * Contract tests for /locales — both tiers, and the boundary between them. The manifest's SHAPE
 * is the only thing `openapi.yaml` can pin, since which languages are deployed is runtime state;
 * the property really being guarded is that a language existing in the database never implies the
 * API can answer in it, and the assertions below are written so a change collapsing the two tiers
 * fails here rather than in a client.
 */

import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs } from '@tests/http';
import { credentialHolding } from '@tests/credentials';
import { listSupportedLocales, getDefaultLocale, getFallbackLocale } from '@infrastructure/i18n';
import { translator } from '@infrastructure/i18n';
import { MISSING_ID } from '@tests/ids';
import { Types } from 'mongoose';
import { localeEntryModel } from '../../model';
import { createLanguage, PORTUGUESE } from './support';
import itTranslation from '../../../../../shared/locales/it.json';

setupTestDb();

/** Adds one key through the real route and returns its id. Client-side unless told otherwise. */
const createEntry = async (
    bearer: string,
    tag: string,
    key: string,
    value: string,
    app = 'demo-fe'
) => {
    const response = await api()
        .post(`/locales/${tag}/apps/${app}/entries`)
        .set('Authorization', bearer)
        .send({ key, value });

    if (response.status !== 201)
        throw new Error(
            `entry setup failed: POST /locales/${tag}/apps/${app}/entries returned ${response.status} — ` +
                JSON.stringify(response.body)
        );

    return response.body.id as string;
};

/** The language tags a manifest response lists. */
const tags = (response: { body: { locales: { tag: string }[] } }): string[] =>
    response.body.locales.map(({ tag }) => tag);

describe('GET /locales', () => {
    it('reports every deployed language as one the API can answer in', async () => {
        const response = await api().get('/locales');

        expect(response.body.locales.map(({ tag }: { tag: string }) => tag)).toEqual(
            listSupportedLocales()
        );
        for (const row of response.body.locales) expect(row.apps).toContain('demo-be');

        expect(response.body.default).toBe(getDefaultLocale());
        expect(response.body.fallback).toBe(getFallbackLocale());
    });

    /**
     * The distinction the whole manifest exists to express. A client seeing `pt` must be able to
     * tell that it may DOWNLOAD a Portuguese dictionary and may NOT expect Portuguese error
     * messages — those are different questions, and a flat list of tags answers neither.
     */
    it('reports a database-only language as downloadable but not answerable', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api().get('/locales');
        const portuguese = response.body.locales.find(({ tag }: { tag: string }) => tag === 'pt');

        expect(portuguese.apps).toEqual(['demo-fe']);
        expect(portuguese.source).toBe('dynamic');
    });

    it('merges a language present in both tiers into one row with both apps', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer, { tag: 'it', name: 'Italian', nativeName: 'Italiano' });

        const response = await api().get('/locales');
        const italian = response.body.locales.filter(({ tag }: { tag: string }) => tag === 'it');

        expect(italian).toHaveLength(1);
        expect(italian[0].apps).toEqual(['demo-be', 'demo-fe']);
        expect(italian[0].source).toBe('both');
    });

    it('counts a language’s entries, so a half-translated one is visible at a glance', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await createEntry(bearer, 'pt', 'cart.title', 'O seu carrinho');

        const response = await api().get('/locales');
        const portuguese = response.body.locales.find(({ tag }: { tag: string }) => tag === 'pt');

        expect(portuguese.entryCount).toBe(1);
        expect(portuguese.revision).toBe(1);
    });

    it('hides an inactive language entirely', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await api().post('/locales/pt/deactivate').set('Authorization', bearer);

        const response = await api().get('/locales');

        expect(response.body.locales.some(({ tag }: { tag: string }) => tag === 'pt')).toBe(false);
    });

    it('is public — the client that needs it most is the one that just failed to authenticate', async () => {
        const response = await api().get('/locales');

        expect(response.status).toBe(200);
    });

    it('lists an inactive language to an API key minted with readAll:Locale, and not to a stranger', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await api().post('/locales/pt/deactivate').set('Authorization', bearer);
        const secret = await credentialHolding(['readAll:Locale']);
        const asKey = await api().get('/locales').set('Authorization', `Bearer ${secret}`);
        const asStranger = await api().get('/locales');

        expect(tags(asKey)).toContain('pt');
        expect(tags(asStranger)).not.toContain('pt');
    });
});

describe('GET /locales/:locale/dictionary', () => {
    it('matches the contract', async () => {
        const response = await api().get('/locales/en/dictionary');

        expect(response.status).toBe(200);
    });

    it('serves the API’s own dictionary, shared keys and module keys together', async () => {
        const response = await api().get('/locales/it/dictionary');

        expect(response.body.locale).toBe('it');
        // The shared half — `generic.*` in particular, which the paired frontend reads by name.
        expect(response.body.messages).toMatchObject(itTranslation);
        /**
         * The module half: a client rendering API copy needs domain messages on the wire too, not
         * just i18next's in-memory resources. Asserted as "extra namespaces" rather than by name,
         * since this test doesn't know which modules exist.
         */
        const shared = new Set(Object.keys(itTranslation));
        const contributed = Object.keys(response.body.messages as Record<string, unknown>).filter(
            (namespace) => !shared.has(namespace)
        );

        expect(contributed.length).toBeGreaterThan(0);
    });

    it('404s for a locale this deployment does not have', async () => {
        const response = await api().get('/locales/kl/dictionary');

        expect(response.status).toBe(404);
        expect(response.type).toBe('application/problem+json');
    });

    /**
     * Registering a language in the database must NOT make this endpoint answer for it. This is
     * the tier boundary stated as a test: the API's own copy comes from deployed files, and the
     * day it starts coming from a store is the day it stops being available in the outage it
     * exists for.
     */
    it('still 404s for a language that exists only in the database', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api().get('/locales/pt/dictionary');

        expect(response.status).toBe(404);
    });

    /**
     * The locale goes into a filename, so the supported-list check is the traversal guard too.
     * Express normalises `..` out of a path before routing, so the realistic attempt is an
     * encoded one — either way it must not reach the filesystem.
     */
    it.each(['..%2F..%2Fpackage', '%2Fetc%2Fpasswd', 'en.json'])(
        'refuses %s rather than reading a file',
        async (attempt) => {
            const response = await api().get(`/locales/${attempt}/dictionary`);

            expect(response.status).toBe(404);
        }
    );
});

describe('GET /locales/:locale', () => {
    it('reads a registered language in the shape the list and the writes use', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api().get('/locales/pt').set('Authorization', bearer);
        const list = await api().get('/locales').set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body).toEqual(
            (list.body.locales as { tag: string }[]).find(({ tag }) => tag === 'pt')
        );
        expect(response.body).toMatchObject({
            tag: 'pt',
            baseLanguage: 'pt',
            source: 'dynamic',
            entryCount: 0
        });
        expect(response.body.id).toEqual(expect.any(String));
    });

    it('answers what POST /locales just created at the Location it returned', async () => {
        const { bearer } = await authenticateAs('admin');
        const created = await api().post('/locales').set('Authorization', bearer).send(PORTUGUESE);

        const followed = await api().get(created.headers.location).set('Authorization', bearer);

        expect(followed.status).toBe(200);
        expect(followed.body).toEqual(created.body);
    });

    it('answers a language that is only a deployed file, with no row and no actions', async () => {
        const response = await api().get('/locales/en');

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
            tag: 'en',
            source: 'static',
            actions: { update: false, activate: false, deactivate: false, delete: false }
        });
        expect(response.body).not.toHaveProperty('id');
        expect(response.body).not.toHaveProperty('createdAt');
    });

    it('404s for a language that is neither deployed nor registered', async () => {
        const response = await api().get('/locales/kl');

        expect(response.status).toBe(404);
        expect(response.type).toBe('application/problem+json');
    });

    it('hides a switched-off registered language from a visitor and shows it to staff', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer, { ...PORTUGUESE, active: false });

        const asVisitor = await api().get('/locales/pt');
        const asStaff = await api().get('/locales/pt').set('Authorization', bearer);

        expect(asVisitor.status).toBe(404);
        expect(asStaff.status).toBe(200);
        expect(asStaff.body.active).toBe(false);
    });
});

describe('GET /locales/:locale/messages', () => {
    it('matches the contract and serves the tree a client merges', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await createEntry(bearer, 'pt', 'products.list.title', 'Catálogo');
        await createEntry(bearer, 'pt', 'products.list.empty', 'Sem resultados');

        const response = await api().get('/locales/pt/messages');

        expect(response.status).toBe(200);
        expect(response.body.messages).toEqual({
            products: { list: { title: 'Catálogo', empty: 'Sem resultados' } }
        });
    });

    it('states the revision the dictionary belongs to', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await createEntry(bearer, 'pt', 'cart.title', 'Carrinho');

        const response = await api().get('/locales/pt/messages');

        expect(response.body.revision).toBe(1);
    });

    it('answers an empty dictionary for a language with no entries yet', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api().get('/locales/pt/messages');

        expect(response.status).toBe(200);
        expect(response.body.messages).toEqual({});
    });

    it('is public, like every other locale read', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api().get('/locales/pt/messages');

        expect(response.status).toBe(200);
    });

    it('404s for an inactive language, exactly as for an unknown one', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await api().post('/locales/pt/deactivate').set('Authorization', bearer);

        const hidden = await api().get('/locales/pt/messages');
        const unknown = await api().get('/locales/zz/messages');

        expect(hidden.status).toBe(404);
        expect(unknown.status).toBe(404);
    });

    it('serves an inactive language to staff, and to a key minted with readAll:Locale', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await api().post('/locales/pt/deactivate').set('Authorization', bearer);
        const secret = await credentialHolding(['readAll:Locale']);

        const asStaff = await api().get('/locales/pt/messages').set('Authorization', bearer);
        const asKey = await api()
            .get('/locales/pt/messages')
            .set('Authorization', `Bearer ${secret}`);
        const asStranger = await api().get('/locales/pt/messages');

        expect(asStaff.status).toBe(200);
        expect(asKey.status).toBe(200);
        expect(asStranger.status).toBe(404);
    });

    it('still 404s a language that does not exist, for staff too', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api().get('/locales/zz/messages').set('Authorization', bearer);

        expect(response.status).toBe(404);
    });
});

describe('POST /locales', () => {
    it('matches the contract', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .post('/locales')
            .set('Authorization', bearer)
            .send({ tag: 'pt', name: 'Portuguese', nativeName: 'Português' });

        expect(response.status).toBe(201);
    });

    it('answers the real tag, so the first edit needs no re-read', async () => {
        const { bearer } = await authenticateAs('admin');

        const created = await api()
            .post('/locales')
            .set('Authorization', bearer)
            .send({ tag: 'pt', name: 'Portuguese', nativeName: 'Português' });

        // The tag is accepted as `If-Match` on the language it names (a byte-hash would be a 412).
        await api()
            .patch(created.headers['content-location'])
            .set('Authorization', bearer)
            .set('If-Match', created.headers.etag)
            .send({ nativeName: 'Português (Brasil)' })
            .expect(200);
    });

    it('409s on a duplicate tag', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .post('/locales')
            .set('Authorization', bearer)
            .send({ tag: 'pt', name: 'Portuguese', nativeName: 'Português' });

        expect(response.status).toBe(409);
    });

    it('422s on a tag that is not a language tag', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .post('/locales')
            .set('Authorization', bearer)
            .send({ tag: 'Portuguese!', name: 'Portuguese', nativeName: 'Português' });

        expect(response.status).toBe(422);
    });

    // The pattern accepts the shape of `en-a`; only the grammar check refuses it.
    it('422s on a tag the pattern accepts but BCP 47 does not', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .post('/locales')
            .set('Authorization', bearer)
            .send({ tag: 'en-a', name: 'English', nativeName: 'English' });

        expect(response.status).toBe(422);
    });

    it('stores a tag written in any casing as its canonical spelling', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .post('/locales')
            .set('Authorization', bearer)
            .send({ tag: 'PT-br', name: 'Portuguese (Brazil)', nativeName: 'Português' });

        expect(response.status).toBe(201);
        expect(response.body.tag).toBe('pt-BR');
    });

    /**
     * Found by the fuzz suite: a single space satisfies `minLength: 1`, then trims to empty at a
     * column declared `required`, and Mongoose's ValidationError answered 500 for a stray space.
     * JSON Schema can't express "non-empty after trim", so the check lives in the controller.
     */
    it.each(['name', 'nativeName'])(
        '422s on a whitespace-only %s rather than 500',
        async (field) => {
            const { bearer } = await authenticateAs('admin');

            const response = await api()
                .post('/locales')
                .set('Authorization', bearer)
                .send({ ...PORTUGUESE, [field]: '   ' });

            expect(response.status).toBe(422);
        }
    );

    it('trims the display names it does store', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .post('/locales')
            .set('Authorization', bearer)
            .send({ ...PORTUGUESE, nativeName: '  Português  ' });

        expect(response.body.nativeName).toBe('Português');
    });
});

describe('PUT /locales/:locale', () => {
    it('matches the contract when replacing every writable field', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api().put('/locales/pt').set('Authorization', bearer).send({
            name: 'Portuguese',
            nativeName: 'Português (Brasil)',
            direction: 'ltr'
        });

        expect(response.status).toBe(200);
        expect(response.body.nativeName).toBe('Português (Brasil)');
    });

    it('refuses `active` in the body — activate and deactivate own it', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api().put('/locales/pt').set('Authorization', bearer).send({
            name: 'Portuguese',
            nativeName: 'Português',
            direction: 'ltr',
            active: false
        });

        expect(response.status).toBe(422);
    });

    /**
     * A PUT body IS the new resource (RFC 9110 §9.3.4) — none of this resource's three fields has
     * a legal "cleared" state, so all three are required.
     */
    it('refuses a PUT body missing a required field', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .put('/locales/pt')
            .set('Authorization', bearer)
            .send({ nativeName: 'Português (Brasil)' });

        expect(response.status).toBe(422);
    });

    it('404s for a language that does not exist', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .put('/locales/zz')
            .set('Authorization', bearer)
            .send({ name: 'X', nativeName: 'X', direction: 'ltr' });

        expect(response.status).toBe(404);
    });

    it('422s on a whitespace-only name, the same as the create route', async () => {
        /**
         * Asserted on both routes because they parse separately: fixing one and not the other is
         * the shape this defect had in the first place.
         */
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .put('/locales/pt')
            .set('Authorization', bearer)
            .send({ name: '   ', nativeName: 'Português', direction: 'ltr' });

        expect(response.status).toBe(422);
    });
});

describe('PATCH /locales/:locale', () => {
    it('matches the contract, leaving omitted fields unchanged', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .patch('/locales/pt')
            .set('Authorization', bearer)
            .send({ nativeName: 'Português (Brasil)' });

        expect(response.status).toBe(200);
        expect(response.body.nativeName).toBe('Português (Brasil)');
        expect(response.body.active).toBe(true);
        expect(response.body.name).toBe('Portuguese');
    });

    it('refuses `active` in the body — activate and deactivate own it', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .patch('/locales/pt')
            .set('Authorization', bearer)
            .send({ active: false });

        expect(response.status).toBe(422);
    });

    it('404s for a language that does not exist', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .patch('/locales/zz')
            .set('Authorization', bearer)
            .send({ name: 'X' });

        expect(response.status).toBe(404);
    });

    it('422s on a whitespace-only name, the same as the create route', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .patch('/locales/pt')
            .set('Authorization', bearer)
            .send({ name: '   ' });

        expect(response.status).toBe(422);
    });
});

describe('POST /locales/:locale/activate and /deactivate', () => {
    it('matches the contract when switching a language off and back on', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const off = await api().post('/locales/pt/deactivate').set('Authorization', bearer);
        const on = await api().post('/locales/pt/activate').set('Authorization', bearer);

        expect(off.status).toBe(200);
        expect(off.body.active).toBe(false);
        expect(on.status).toBe(200);
        expect(on.body.active).toBe(true);
    });

    it('answer the real tag of the language, usable as If-Match right away', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const off = await api().post('/locales/pt/deactivate').set('Authorization', bearer);
        const on = await api().post('/locales/pt/activate').set('Authorization', bearer);

        expect([off.headers['content-location'], on.headers['content-location']]).toEqual([
            '/locales/pt',
            '/locales/pt'
        ]);
        await api()
            .patch('/locales/pt')
            .set('Authorization', bearer)
            .set('If-Match', on.headers.etag)
            .send({ nativeName: 'Português (Brasil)' })
            .expect(200);
    });

    it('carries the flags that follow the move on the response', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const off = await api().post('/locales/pt/deactivate').set('Authorization', bearer);

        expect(off.body.actions).toEqual({
            update: true,
            activate: true,
            deactivate: false,
            delete: true
        });
    });

    it('409s with a code when the language is already in the state asked for', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const alreadyOn = await api().post('/locales/pt/activate').set('Authorization', bearer);
        await api().post('/locales/pt/deactivate').set('Authorization', bearer);
        const alreadyOff = await api().post('/locales/pt/deactivate').set('Authorization', bearer);

        expect(alreadyOn.status).toBe(409);
        expect(alreadyOn.body.errors[0].code).toBe('LOCALE_LANGUAGE_ALREADY_ACTIVE');
        expect(alreadyOff.status).toBe(409);
        expect(alreadyOff.body.errors[0].code).toBe('LOCALE_LANGUAGE_ALREADY_INACTIVE');
    });

    it('refuses to switch the fallback language off, with its code', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer, {
            ...PORTUGUESE,
            tag: getFallbackLocale()
        });

        const response = await api()
            .post(`/locales/${getFallbackLocale()}/deactivate`)
            .set('Authorization', bearer);

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('LOCALE_LANGUAGE_IS_FALLBACK');
    });

    it('404s for a language nobody registered', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api().post('/locales/zz/activate').set('Authorization', bearer);

        expect(response.status).toBe(404);
        expect(response.body.errors[0].code).toBe('LOCALE_LANGUAGE_NOT_FOUND');
    });
});

/** The `actions` block of one language in a `GET /locales` answer. */
const flagsOf = (
    response: { body: { locales: { tag: string; actions: unknown }[] } },
    tag: string
) => response.body.locales.find((row) => row.tag === tag)?.actions;

describe('actions on a language', () => {
    it('gives a guest every flag false, so the shared cache never carries a real one', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const asGuest = await api().get('/locales');

        expect(flagsOf(asGuest, 'pt')).toEqual({
            update: false,
            activate: false,
            deactivate: false,
            delete: false
        });
    });

    it('tells an admin what each language can do', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await createLanguage(bearer, {
            tag: 'fr',
            name: 'French',
            nativeName: 'Français',
            active: false
        });

        const asAdmin = await api().get('/locales').set('Authorization', bearer);

        expect(flagsOf(asAdmin, 'pt')).toEqual({
            update: true,
            activate: false,
            deactivate: true,
            delete: true
        });
        expect(flagsOf(asAdmin, 'fr')).toEqual({
            update: true,
            activate: true,
            deactivate: false,
            delete: true
        });
    });

    it('keeps a deployed file with no row of its own at every flag false, even for an admin', async () => {
        const { bearer } = await authenticateAs('admin');

        const asAdmin = await api().get('/locales').set('Authorization', bearer);

        expect(flagsOf(asAdmin, getFallbackLocale())).toEqual({
            update: false,
            activate: false,
            deactivate: false,
            delete: false
        });
    });

    it('names the fallback, not the switch, as what blocks deleting it', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer, { ...PORTUGUESE, tag: getFallbackLocale() });

        const asAdmin = await api().get('/locales').set('Authorization', bearer);

        expect(flagsOf(asAdmin, getFallbackLocale())).toMatchObject({
            deactivate: false,
            delete: false,
            deleteBlocked: 'fallback'
        });
    });
});

describe('DELETE /locales/:locale', () => {
    it('matches the contract for an active language, and takes its entries', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await createEntry(bearer, 'pt', 'cart.title', 'Carrinho');

        const response = await api().delete('/locales/pt').set('Authorization', bearer);

        expect(response.status).toBe(204);

        const gone = await api().get('/locales/pt/messages');
        expect(gone.status).toBe(404);
    });

    it('404s for a language that does not exist', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api().delete('/locales/zz').set('Authorization', bearer);

        expect(response.status).toBe(404);
    });
});

describe('GET /locales/:locale/entries', () => {
    it('matches the contract', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await createEntry(bearer, 'pt', 'cart.title', 'Carrinho');

        const response = await api().get('/locales/pt/entries').set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(1);
    });

    it('matches the contract when the language has no entries yet', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api().get('/locales/pt/entries').set('Authorization', bearer);

        expect(response.body.items).toHaveLength(0);
    });

    /**
     * Without its own pagination validation this endpoint would silently clamp `?pageSize=500`
     * while every other search endpoint answers 422 for the very same request.
     */
    it.each(['pageSize=500', 'page=0'])(
        'rejects out-of-range pagination like every other search endpoint (%s)',
        async (queryString) => {
            const { bearer } = await authenticateAs('admin');
            await createLanguage(bearer);

            const response = await api()
                .get(`/locales/pt/entries?${queryString}`)
                .set('Authorization', bearer);

            expect(response.status).toBe(422);
        }
    );

    it('decodes ?page=2 from the query, since the page schema takes numbers only', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await createEntry(bearer, 'pt', 'cart.title', 'Carrinho');

        const response = await api()
            .get('/locales/pt/entries?page=2&pageSize=1')
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.meta.page).toBe(2);
    });

    it('422s a stale ?app= filter, instead of widening it to every app', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .get('/locales/pt/entries?app=demo-fe')
            .set('Authorization', bearer);

        expect(response.status).toBe(422);
    });
});

describe('GET /locales/:locale/apps/:app/entries', () => {
    it('422s an app nobody configured, rather than answering an empty page', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await createEntry(bearer, 'pt', 'cart.title', 'Carrinho');

        const response = await api()
            .get('/locales/pt/apps/nobody/entries')
            .set('Authorization', bearer);

        expect(response.status).toBe(422);
    });

    it('422s an app outside the id pattern', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .get('/locales/pt/apps/Not%20Valid/entries')
            .set('Authorization', bearer);

        expect(response.status).toBe(422);
    });
});

describe('POST /locales/:locale/apps/:app/entries', () => {
    it('matches the contract', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .post('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ key: 'cart.title', value: 'Carrinho' });

        expect(response.status).toBe(201);
    });

    it('409s on a duplicate key', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await createEntry(bearer, 'pt', 'cart.title', 'Carrinho');

        const response = await api()
            .post('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ key: 'cart.title', value: 'Outro' });

        expect(response.status).toBe(409);
    });

    /**
     * The collision, refused at write time. Left to the read, this pair produces a dictionary
     * silently missing one of the two strings — and which one depends on insertion order.
     */
    it('409s on a key that collides with an existing one', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await createEntry(bearer, 'pt', 'products.list.title', 'Catálogo');

        const response = await api()
            .post('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ key: 'products.list', value: 'Lista' });

        expect(response.status).toBe(409);
    });

    it('409s in the other direction too', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await createEntry(bearer, 'pt', 'products.list', 'Lista');

        const response = await api()
            .post('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ key: 'products.list.title', value: 'Catálogo' });

        expect(response.status).toBe(409);
    });

    it('422s on an empty key', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .post('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ key: '', value: 'x' });

        expect(response.status).toBe(422);
    });

    it('404s for a language that does not exist', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .post('/locales/zz/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ key: 'cart.title', value: 'x' });

        expect(response.status).toBe(404);
    });
});

describe('GET /locales/:locale/apps/:app/entries/:entryId', () => {
    it('matches the contract for the translator who may edit the slice', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        const entryId = await createEntry(bearer, 'pt', 'cart.title', 'Carrinho');

        const response = await api()
            .get(`/locales/pt/apps/demo-fe/entries/${entryId}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
            id: entryId,
            key: 'cart.title',
            value: 'Carrinho'
        });
    });

    it('answers 404 for an unknown entry, a malformed id and an entry of another app', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        const entryId = await createEntry(bearer, 'pt', 'cart.title', 'Carrinho', 'demo-fe');

        const unknown = await api()
            .get(`/locales/pt/apps/demo-fe/entries/${MISSING_ID}`)
            .set('Authorization', bearer);
        const malformed = await api()
            .get('/locales/pt/apps/demo-fe/entries/not-an-id')
            .set('Authorization', bearer);
        const otherApp = await api()
            .get(`/locales/pt/apps/demo-be/entries/${entryId}`)
            .set('Authorization', bearer);

        expect([unknown.status, malformed.status, otherApp.status]).toEqual([404, 404, 404]);
    });
});

describe('PUT and DELETE /locales/:locale/apps/:app/entries/:entryId', () => {
    it('matches the contract when editing a value', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        const entryId = await createEntry(bearer, 'pt', 'cart.title', 'Carrinho');

        const response = await api()
            .put(`/locales/pt/apps/demo-fe/entries/${entryId}`)
            .set('Authorization', bearer)
            .send({ value: 'O seu carrinho' });

        expect(response.status).toBe(200);
        expect(response.body.value).toBe('O seu carrinho');
    });

    it('matches the contract when removing one key', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        const entryId = await createEntry(bearer, 'pt', 'cart.title', 'Carrinho');

        const response = await api()
            .delete(`/locales/pt/apps/demo-fe/entries/${entryId}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(204);

        const dictionary = await api().get('/locales/pt/messages');
        expect(dictionary.body.messages).toEqual({});
    });

    it('404s when the entry belongs to another app than the one in the path', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        const entryId = await createEntry(bearer, 'pt', 'cart.title', 'Carrinho', 'demo-fe');

        const edited = await api()
            .put(`/locales/pt/apps/demo-be/entries/${entryId}`)
            .set('Authorization', bearer)
            .send({ value: 'x' });
        const removed = await api()
            .delete(`/locales/pt/apps/demo-be/entries/${entryId}`)
            .set('Authorization', bearer);

        expect([edited.status, removed.status]).toEqual([404, 404]);

        const listed = await api()
            .get('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer);
        expect(listed.body.items.map(({ value }: { value: string }) => value)).toEqual([
            'Carrinho'
        ]);
    });

    it('422s an app nobody configured', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const edited = await api()
            .put(`/locales/pt/apps/nobody/entries/${MISSING_ID}`)
            .set('Authorization', bearer)
            .send({ value: 'x' });
        const removed = await api()
            .delete(`/locales/pt/apps/nobody/entries/${MISSING_ID}`)
            .set('Authorization', bearer);

        expect([edited.status, removed.status]).toEqual([422, 422]);
    });

    it('404s for an entry that does not exist', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .put(`/locales/pt/apps/demo-fe/entries/${MISSING_ID}`)
            .set('Authorization', bearer)
            .send({ value: 'x' });

        expect(response.status).toBe(404);
    });
});

/** A language with two keys — the starting state both bulk routes are asserted against. */
const seedTwoKeys = async (bearer: string) => {
    await createLanguage(bearer);
    await createEntry(bearer, 'pt', 'cart.title', 'Carrinho');
    await createEntry(bearer, 'pt', 'cart.empty', 'Vazio');
};

/**
 * The two bulk routes, asserted AS A PAIR: "does an import delete keys it didn't mention" is the
 * semantic most likely implemented backwards, and either half alone passes against a build that
 * ignores the distinction. Together they cannot.
 */
describe('the app is the path', () => {
    it('names the stored language in Content-Location, however the path spelled it', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .post('/locales/pt%0A/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ key: 'cart.title', value: 'Carrinho' });

        expect(response.status).toBe(201);
        expect(response.headers['content-location']).toBe(
            `/locales/pt/apps/demo-fe/entries/${String(response.body.id)}`
        );
    });

    it('sends the created entry Location, addressed by its id', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .post('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ key: 'cart.title', value: 'Carrinho' });

        expect(response.headers.location).toBe(
            `/locales/pt/apps/demo-fe/entries/${String(response.body.id)}`
        );
    });

    // A PUT replaces exactly what the GET on the same URI lists — the point of the path segment.
    it('lists at the same address it replaces, and leaves the other apps alone', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await createEntry(bearer, 'pt', 'cart.title', 'Carrinho');
        await createEntry(bearer, 'pt', 'cart.title', 'Carrinho (be)', 'demo-be');

        const replaced = await api()
            .put('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ entries: { 'cart.empty': 'Vazio' } });
        const slice = await api()
            .get('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer);
        const everything = await api().get('/locales/pt/entries').set('Authorization', bearer);

        expect(replaced.status).toBe(200);
        expect(slice.body.items.map(({ key }: { key: string }) => key)).toEqual(['cart.empty']);
        expect(everything.body.items).toHaveLength(2);
    });

    it('422s an app the deployment does not configure', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .put('/locales/pt/apps/nobody/entries')
            .set('Authorization', bearer)
            .send({ entries: {} });

        expect(response.status).toBe(422);
    });

    it('refuses an app in the body — it is no longer a field', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .post('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ app: 'demo-fe', key: 'cart.title', value: 'x' });

        expect(response.status).toBe(422);
    });
});

describe('PUT vs PATCH /locales/:locale/apps/:app/entries', () => {
    it('PUT removes what was not sent', async () => {
        const { bearer } = await authenticateAs('admin');
        await seedTwoKeys(bearer);

        const response = await api()
            .put('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ entries: { 'cart.title': 'O seu carrinho' } });

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({ created: 0, updated: 1, removed: 1 });

        const dictionary = await api().get('/locales/pt/messages');
        expect(dictionary.body.messages).toEqual({ cart: { title: 'O seu carrinho' } });
    });

    it('PATCH keeps what was not sent', async () => {
        const { bearer } = await authenticateAs('admin');
        await seedTwoKeys(bearer);

        const response = await api()
            .patch('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ entries: { 'cart.title': 'O seu carrinho' } });

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({ created: 0, updated: 1, removed: 0 });

        const dictionary = await api().get('/locales/pt/messages');
        expect(dictionary.body.messages).toEqual({
            cart: { title: 'O seu carrinho', empty: 'Vazio' }
        });
    });

    it('PATCH deletes a key sent as null and ignores a null for a key it never had', async () => {
        const { bearer } = await authenticateAs('admin');
        await seedTwoKeys(bearer);

        const response = await api()
            .patch('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ entries: { 'cart.empty': null, 'cart.never': null } });

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({ created: 0, updated: 0, removed: 1 });

        const dictionary = await api().get('/locales/pt/messages');
        expect(dictionary.body.messages).toEqual({ cart: { title: 'Carrinho' } });
    });

    it('PATCH answers 200 and writes nothing on an empty map', async () => {
        const { bearer } = await authenticateAs('admin');
        await seedTwoKeys(bearer);

        const response = await api()
            .patch('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ entries: {} });

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({ created: 0, updated: 0, removed: 0 });

        const dictionary = await api().get('/locales/pt/messages');
        expect(dictionary.body.messages).toEqual({
            cart: { title: 'Carrinho', empty: 'Vazio' }
        });
    });

    it('PUT 422s on a null value, which only PATCH reads as a delete', async () => {
        const { bearer } = await authenticateAs('admin');
        await seedTwoKeys(bearer);

        const response = await api()
            .put('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ entries: { 'cart.title': null } });

        expect(response.status).toBe(422);
    });

    it('reports the revision the import produced, so a client need not re-read the manifest', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .patch('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ entries: { 'cart.title': 'Carrinho' } });

        expect(response.body.revision).toBe(1);
    });

    it('409s on a batch that collides with itself', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .patch('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ entries: { 'products.list': 'Lista', 'products.list.title': 'Catálogo' } });

        expect(response.status).toBe(409);
    });

    it('422s on a body that is not a key-to-text map', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .put('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ entries: ['cart.title'] });

        expect(response.status).toBe(422);
    });
});

/**
 * The independence rule, from the API's side: a language works end to end with no client
 * involvement — no route change, no list to update, no row in any collection. Uses Italian rather
 * than Spanish deliberately: Spanish is now the OPPOSITE case, existing only as database rows
 * (see `scenarios/locales.ts`).
 */
describe('a locale only the API has', () => {
    it('answers validation errors in Italian for Accept-Language: it', async () => {
        const response = await api().post('/account/signup').set('Accept-Language', 'it').send({
            email: 'not-an-email',
            username: 'ab',
            password: 'x',
            passwordConfirm: 'x'
        });

        expect(response.status).toBe(422);
        expect(response.headers['content-language']).toBe('it');
        /**
         * The expected copy is read from the MERGED dictionary rather than imported from the
         * module that ships it: this spec is about locale negotiation, and it should not be the
         * thing that breaks when a domain it merely borrows an endpoint from is deleted.
         */
        const italian = translator('it');

        expect(response.body.errors.map(({ message }: { message: string }) => message)).toContain(
            italian('validation.format-email', {
                attribute: italian('validation.attributes.email')
            })
        );
    });

    /**
     * And the other half of the one-pick rule: a language that exists only in the database is
     * answered in once it is switched on. `Content-Language` names the audience the answer is
     * written for; the API's own messages have no Portuguese wording, so each falls back to the
     * default language, key by key. A switched-off one is never picked.
     * Read off a refusal (`GET /locales/xx`): the manifest is language-neutral and names none.
     */
    it('answers in a language that exists only in the database, once it is switched on', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api().get('/locales/xx').set('Accept-Language', 'pt');

        expect(response.headers['content-language']).toBe('pt');
    });

    it('words its own messages in the default language when the picked one has no wording', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api().get('/locales/xx').set('Accept-Language', 'pt');

        expect(response.status).toBe(404);
        expect(response.body.errors[0].message).toBe(
            translator(getFallbackLocale())('locales.error-language-not-found')
        );
    });

    it('does not pick a language that exists only in the database while it is switched off', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer, { ...PORTUGUESE, active: false });

        const response = await api().get('/locales/xx').set('Accept-Language', 'pt');

        expect(response.headers['content-language']).toBe(getFallbackLocale());
    });

    it('stops picking it the moment it is switched off', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await api().post('/locales/pt/deactivate').set('Authorization', bearer);

        const response = await api().get('/locales/xx').set('Accept-Language', 'pt');

        expect(response.headers['content-language']).toBe(getFallbackLocale());
    });
});

describe('GET /locales/apps', () => {
    it('matches the contract and lists the demo pair, the backend first', async () => {
        const response = await api().get('/locales/apps');

        expect(response.status).toBe(200);
        expect(response.body.apps).toEqual([
            { id: 'demo-be', label: 'API', kind: 'backend' },
            { id: 'demo-fe', label: 'Frontend', kind: 'frontend' }
        ]);
    });

    it('is not a language called "apps" — the static route wins over the parameter', async () => {
        // The one ordering mistake the router comment warns about.
        const response = await api().get('/locales/apps');

        expect(response.body.messages).toBeUndefined();
    });
});

describe('apps on the write routes', () => {
    it('refuses an entry for an app nobody configured, with a 422', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .post('/locales/pt/apps/nobody/entries')
            .set('Authorization', bearer)
            .send({ key: 'cart.title', value: 'Carrinho' });

        expect(response.status).toBe(422);
    });

    it('refuses a bulk import for an app nobody configured, before writing anything', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api()
            .patch('/locales/pt/apps/nobody/entries')
            .set('Authorization', bearer)
            .send({ entries: { 'cart.title': 'Carrinho' } });

        expect(response.status).toBe(422);

        const listed = await api().get('/locales/pt/entries').set('Authorization', bearer);
        expect(listed.body.items).toEqual([]);
    });

    it('keeps the same key apart across two apps', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await createEntry(bearer, 'pt', 'generic.title', 'do frontend', 'demo-fe');
        await createEntry(bearer, 'pt', 'generic.title', 'do backend', 'demo-be');

        const listed = await api()
            .get('/locales/pt/apps/demo-be/entries')
            .set('Authorization', bearer);

        expect(listed.body.items.map(({ value }: { value: string }) => value)).toEqual([
            'do backend'
        ]);
    });
});

describe('GET /locales/:locale/messages?app=', () => {
    it('serves the named frontend app and never the backend one', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await createEntry(bearer, 'pt', 'cart.title', 'Carrinho', 'demo-fe');
        await createEntry(bearer, 'pt', 'generic.error-internal-server-error', 'Falha', 'demo-be');

        const named = await api().get('/locales/pt/messages?app=demo-fe');
        expect(named.status).toBe(200);
        expect(named.body.messages).toEqual({ cart: { title: 'Carrinho' } });

        // The backend's rows are layered internally; asking for them is asking for nothing.
        const backend = await api().get('/locales/pt/messages?app=demo-be');
        expect(backend.status).toBe(404);

        const stranger = await api().get('/locales/pt/messages?app=nobody');
        expect(stranger.status).toBe(404);
    });

    it.each([
        ['a repeated parameter', '?app=demo-fe&app=demo-be'],
        ['an empty value, which is not "the default"', '?app='],
        ['a value that is not an app id', '?app=NOT%20AN%20ID']
    ])('answers 422 for %s, never 500', async (_label, query) => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);

        const response = await api().get(`/locales/pt/messages${query}`);

        expect(response.status).toBe(422);
    });
});

describe('POST /locales answers the language it created', () => {
    it('hands out its tag and names the resource it belongs to', async () => {
        const { bearer } = await authenticateAs('admin');

        const created = await api().post('/locales').set('Authorization', bearer).send(PORTUGUESE);
        const read = await api()
            .get(created.headers['content-location'])
            .set('Authorization', bearer);

        expect(created.status).toBe(201);
        expect(created.headers['content-location']).toBe(created.headers.location);
        // The tag a first edit sends: the same edit part a read of the language answers.
        expect(created.headers.etag.split('.', 1)[0]).toBe(read.headers.etag.split('.', 1)[0]);
    });
});

/** The edit part of an `ETag` (`"<version>.<digest>"`): the number a write compares. */
const versionOfTag = (tag: string): number => Number(tag.slice(1).split('.', 1)[0]);

describe('the dictionary version: one tag per language, any app', () => {
    it('answers the language revision as the tag of both lists', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await createEntry(bearer, 'pt', 'generic.search', 'Buscar');
        await createEntry(bearer, 'pt', 'generic.cancel', 'Cancelar');

        const all = await api().get('/locales/pt/entries').set('Authorization', bearer);
        const one = await api()
            .get('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer);

        // Two single-entry writes, two bumps: the counter started at 0.
        expect(versionOfTag(all.headers.etag)).toBe(2);
        expect(versionOfTag(one.headers.etag)).toBe(2);
    });

    it('lets an import through on the tag of the list it was made from, and answers the next', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        const list = await api().get('/locales/pt/entries').set('Authorization', bearer);

        const imported = await api()
            .put('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .set('If-Match', list.headers.etag)
            .send({ entries: { 'generic.search': 'Buscar' } });
        const merged = await api()
            .patch('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .set('If-Match', list.headers.etag)
            .send({ entries: { 'generic.cancel': 'Cancelar' } });

        expect(imported.status).toBe(200);
        // The first import moved the counter, so the same tag is now stale for the second.
        expect(merged.status).toBe(412);
    });

    it('answers the new tag on a merge, which the next import takes', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        const list = await api().get('/locales/pt/entries').set('Authorization', bearer);
        const first = await api()
            .patch('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .set('If-Match', list.headers.etag)
            .send({ entries: { 'generic.search': 'Buscar' } });

        const second = await api()
            .patch('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .set('If-Match', first.headers.etag)
            .send({ entries: { 'generic.cancel': 'Cancelar' } });

        expect(versionOfTag(first.headers.etag)).toBe(1);
        expect(second.status).toBe(200);
    });

    it('refuses an import after an entry was written in ANOTHER app, and writes nothing', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        const list = await api().get('/locales/pt/entries').set('Authorization', bearer);
        await createEntry(bearer, 'pt', 'generic.other', 'Outro', 'demo-be');

        const refused = await api()
            .put('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .set('If-Match', list.headers.etag)
            .send({ entries: { 'generic.search': 'Buscar' } });
        const stored = await api()
            .get('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer);

        expect(refused.status).toBe(412);
        expect(stored.body.items).toEqual([]);
    });

    it('checks an import that would change nothing too', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        const list = await api().get('/locales/pt/entries').set('Authorization', bearer);
        await createEntry(bearer, 'pt', 'generic.search', 'Buscar');

        const noop = await api()
            .patch('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .set('If-Match', list.headers.etag)
            .send({ entries: { 'generic.search': 'Buscar' } });

        expect(noop.status).toBe(412);
    });

    it('imports unconditionally without an If-Match', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await createEntry(bearer, 'pt', 'generic.search', 'Buscar');

        const write = await api()
            .patch('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ entries: { 'generic.cancel': 'Cancelar' } });

        expect(write.status).toBe(200);
    });
});

/** A language with one word, as an admin: the bearer and the word's own URL. */
const seedWord = async () => {
    const { bearer } = await authenticateAs('admin');
    await createLanguage(bearer);
    const entryId = await createEntry(bearer, 'pt', 'cart.title', 'Carrinho');
    return { bearer, entryId, url: `/locales/pt/apps/demo-fe/entries/${entryId}` };
};

/** The word as the item read answers it now. */
const readWord = async (bearer: string, url: string) => {
    const response = await api().get(url).set('Authorization', bearer);
    return response.body as { value: string; etag: string };
};

/** The tags a list of the app's words hands out, by key. */
const listedTags = async (bearer: string) => {
    const response = await api()
        .get('/locales/pt/apps/demo-fe/entries')
        .set('Authorization', bearer);
    return Object.fromEntries(
        response.body.items.map(({ key, etag }: { key: string; etag: string }) => [key, etag])
    ) as Record<string, string>;
};

/** Saves one word, with `ifMatch` as the header when given. */
const saveWord = (bearer: string, url: string, value: string, ifMatch?: string) => {
    const request = api().put(url).set('Authorization', bearer);
    return (ifMatch === undefined ? request : request.set('If-Match', ifMatch)).send({ value });
};

describe('the version of one entry: etag in the body, If-Match on its PUT', () => {
    it('answers one tag for one entry on the create, the item read and both lists', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        const created = await api()
            .post('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ key: 'cart.title', value: 'Carrinho' });
        const url = `/locales/pt/apps/demo-fe/entries/${String(created.body.id)}`;

        const read = await readWord(bearer, url);
        const all = await api().get('/locales/pt/entries').set('Authorization', bearer);
        const listed = await listedTags(bearer);

        expect(typeof created.body.etag).toBe('string');
        expect([read.etag, all.body.items[0].etag, listed['cart.title']]).toEqual([
            created.body.etag,
            created.body.etag,
            created.body.etag
        ]);
    });

    it('sends the same version as the ETag of the item read', async () => {
        const { bearer, url } = await seedWord();

        const read = await api().get(url).set('Authorization', bearer);
        const saved = await saveWord(bearer, url, 'A');
        const reread = await api().get(url).set('Authorization', bearer);

        expect(saved.status).toBe(200);
        expect([versionOfTag(read.headers.etag), versionOfTag(read.body.etag)]).toEqual([0, 0]);
        expect([versionOfTag(reread.headers.etag), versionOfTag(reread.body.etag)]).toEqual([1, 1]);
    });

    it('saves when If-Match is the tag a list handed out, and answers a newer tag', async () => {
        const { bearer, url } = await seedWord();
        const { 'cart.title': tag } = await listedTags(bearer);

        const saved = await saveWord(bearer, url, 'Novo', tag);

        expect(saved.status).toBe(200);
        expect(versionOfTag(saved.body.etag)).toBe(versionOfTag(tag) + 1);
    });

    it('refuses a save whose tag is older than the stored word, and writes nothing', async () => {
        const { bearer, url } = await seedWord();
        const { etag: kept } = await readWord(bearer, url);
        const first = await saveWord(bearer, url, 'A');
        expect(first.status).toBe(200);

        const refused = await saveWord(bearer, url, 'B', kept);

        expect(refused.status).toBe(412);
        expect(refused.body.errors[0].code).toBe('PRECONDITION_FAILED');
        const stored = await readWord(bearer, url);
        expect(stored.value).toBe('A');
    });

    it('refuses a header that is not a tag', async () => {
        const { bearer, url } = await seedWord();

        const refused = await saveWord(bearer, url, 'A', 'nonsense');

        expect(refused.status).toBe(412);
    });

    it('lets exactly one of two concurrent saves through when both carry the same tag', async () => {
        const { bearer, url } = await seedWord();
        const { etag } = await readWord(bearer, url);

        const responses = await Promise.all(
            ['A', 'B'].map((value) => saveWord(bearer, url, value, etag))
        );
        const stored = await readWord(bearer, url);

        expect(responses.map(({ status }) => status).toSorted()).toEqual([200, 412]);
        expect(stored.value).toBe(responses.find(({ status }) => status === 200)?.body.value);
    });

    it('answers 200 to the same text sent again under an old tag', async () => {
        const { bearer, url } = await seedWord();
        const { etag: old } = await readWord(bearer, url);
        const first = await saveWord(bearer, url, 'A');
        expect(first.status).toBe(200);

        const again = await saveWord(bearer, url, 'A', old);

        expect(again.status).toBe(200);
        expect(again.body.value).toBe('A');
    });

    it('removes the word whatever tag the delete carries', async () => {
        const { bearer, url } = await seedWord();
        const { etag: old } = await readWord(bearer, url);
        const first = await saveWord(bearer, url, 'A');
        expect(first.status).toBe(200);

        const removed = await api().delete(url).set('Authorization', bearer).set('If-Match', old);

        expect(removed.status).toBe(204);
    });

    /** A row stored before entries had a counter reads as version 0, in the header and the body. */
    it('accepts the header tag and the body tag of a word stored with no counter', async () => {
        const { bearer, entryId, url } = await seedWord();
        const dropCounter = () =>
            localeEntryModel.collection.updateOne(
                { _id: new Types.ObjectId(entryId) },
                { $unset: { editRevision: '' } }
            );
        await dropCounter();
        const read = await api().get(url).set('Authorization', bearer);

        const byHeader = await saveWord(bearer, url, 'A', read.headers.etag);
        await dropCounter();
        const reread = await readWord(bearer, url);
        const byBody = await saveWord(bearer, url, 'B', reread.etag);

        expect(read.headers.etag).toMatch(/^"0\./);
        expect(byHeader.status).toBe(200);
        expect(byBody.status).toBe(200);
    });

    it.each([
        ['merge', 'patch'],
        ['replace', 'put']
    ] as const)(
        'a %s import moves the tag of a word it changes, so a save holding the old one is refused',
        async (_mode, method) => {
            const { bearer } = await authenticateAs('admin');
            await seedTwoKeys(bearer);
            const before = await listedTags(bearer);
            const all = await api().get('/locales/pt/entries').set('Authorization', bearer);
            const changed = all.body.items.find(({ key }: { key: string }) => key === 'cart.title');
            const url = `/locales/pt/apps/demo-fe/entries/${String(changed.id)}`;

            await api()
                [method]('/locales/pt/apps/demo-fe/entries')
                .set('Authorization', bearer)
                .send({ entries: { 'cart.title': 'Novo', 'cart.empty': 'Vazio' } });
            const refused = await saveWord(bearer, url, 'Antigo', before['cart.title']);

            expect(refused.status).toBe(412);
            const stored = await readWord(bearer, url);
            const after = await listedTags(bearer);
            expect(stored.value).toBe('Novo');
            expect(after['cart.empty']).toBe(before['cart.empty']);
        }
    );

    it('a word an import created is saved with the tag it is listed with', async () => {
        const { bearer } = await authenticateAs('admin');
        await createLanguage(bearer);
        await api()
            .patch('/locales/pt/apps/demo-fe/entries')
            .set('Authorization', bearer)
            .send({ entries: { 'cart.new': 'Novo' } });
        const all = await api().get('/locales/pt/entries').set('Authorization', bearer);
        const created = all.body.items[0];

        const saved = await saveWord(
            bearer,
            `/locales/pt/apps/demo-fe/entries/${String(created.id)}`,
            'Outro',
            created.etag
        );

        expect(saved.status).toBe(200);
    });
});
