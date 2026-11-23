/**
 * One language per request, from every language that is switched on.
 *
 * FE files, BE files and DB records must agree on the language a request is answered in. These
 * drive the real routes with a language that exists only as database rows (Spanish: no deployed
 * dictionary file) and with a deployed one (Italian) that an admin switches off, and check every
 * place that follows the pick: the example text, the search, the `Content-Language` label, the
 * API's own wording, the language a signup saves, and what happens the moment a switch is flipped.
 *
 * Cross-module by nature (locales, example, account), so it lives at the top level. The shop's own
 * entity (a product, found by the word it has in the language) is in
 * `src/modules/products/tests/integration/language-search.test.ts`.
 */

import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs } from '@tests/http';
import { createUser, PLAIN_PASSWORD } from '@modules/users/tests/factories';
import { createExample } from '@modules/example/tests/factories';
import { ExampleStatus } from '@types';
import { userModel } from '@modules/users/model';
import { translationRepository } from '@modules/locales/repository';
import { givenLocale } from '@modules/locales/tests/factories';
import { localeService } from '@modules/locales/services';
import {
    refreshLocaleOverrides,
    registerLocaleOverrideProvider,
    resetLocaleOverrides,
    translator
} from '@infrastructure/i18n';

setupTestDb();

beforeAll(() => {
    registerLocaleOverrideProvider(() => localeService.readLocaleOverlay());
});

afterEach(() => {
    resetLocaleOverrides();
});

afterAll(() => {
    registerLocaleOverrideProvider(undefined);
});

/** The English wording of the 404 for an unknown example, which Spanish has no file for. */
const ENGLISH_NOT_FOUND = translator('en')('example.not-found');

/** A published example, which anyone may read, owned by a fresh account. */
const publishedExample = (title: string) =>
    createUser().then((owner) =>
        createExample({
            userId: String(owner._id),
            title,
            status: ExampleStatus.published,
            publishedAt: new Date()
        })
    );

/**
 * Registers Spanish as rows only, with one example titled in it, and lets the served list learn
 * about it the way the refresh timer would.
 */
const givenSpanishExample = async (title: string, spanishTitle: string) => {
    await givenLocale('es');
    const example = await publishedExample(title);
    await translationRepository.upsertEntityLocale(
        'example',
        String(example._id),
        'es',
        { title: spanishTitle },
        'human',
        undefined,
        'digest'
    );
    await refreshLocaleOverrides();
    return String(example._id);
};

describe('a language that exists only as database rows', () => {
    it('serves example text in it once it is switched on', async () => {
        const id = await givenSpanishExample('Lamp', 'Lámpara');

        const response = await api().get(`/examples/${id}`).set('Accept-Language', 'es');

        expect(response.status).toBe(200);
        expect(response.body.title).toBe('Lámpara');
    });

    it('labels the answer with the language it is written for', async () => {
        const id = await givenSpanishExample('Lamp', 'Lámpara');

        const response = await api().get(`/examples/${id}`).set('Accept-Language', 'es');

        expect(response.headers['content-language']).toBe('es');
    });

    /**
     * The API has no Spanish wording of its own: each message falls back to the default language,
     * one key at a time, and nothing throws or logs a rejected language on the way.
     */
    it("words the API's own messages in the default language", async () => {
        await givenSpanishExample('Lamp', 'Lámpara');

        const response = await api()
            .get('/examples/000000000000000000000000')
            .set('Accept-Language', 'es');

        expect(response.status).toBeGreaterThanOrEqual(400);
        expect(response.headers['content-language']).toBe('es');
        expect(response.body.errors[0].message).toBe(ENGLISH_NOT_FOUND);
    });

    it('is the language a signup saves for the new account', async () => {
        await givenSpanishExample('Lamp', 'Lámpara');

        const response = await api().post('/account/signup').set('Accept-Language', 'es').send({
            email: 'nueva@example.com',
            username: 'nueva',
            password: PLAIN_PASSWORD,
            passwordConfirm: PLAIN_PASSWORD,
            termsAccepted: true
        });

        expect(response.status).toBe(201);
        const saved = await userModel.findOne({ email: 'nueva@example.com' }).lean().exec();
        expect(saved?.locale).toBe('es');
    });

    it('does not mix with the default language on the same example', async () => {
        const id = await givenSpanishExample('Lamp', 'Lámpara');

        const english = await api().get(`/examples/${id}`).set('Accept-Language', 'en');
        const spanish = await api().get(`/examples/${id}`).set('Accept-Language', 'es');
        const again = await api().get(`/examples/${id}`).set('Accept-Language', 'en');

        expect(english.body.title).toBe('Lamp');
        expect(spanish.body.title).toBe('Lámpara');
        expect(again.body.title).toBe('Lamp');
    });

    it('stops being picked the moment an admin switches it off', async () => {
        const id = await givenSpanishExample('Lamp', 'Lámpara');
        const { bearer } = await authenticateAs('admin');

        const off = await api().post('/locales/es/deactivate').set('Authorization', bearer);
        const response = await api().get(`/examples/${id}`).set('Accept-Language', 'es');

        expect(off.status).toBe(200);
        expect(response.headers['content-language']).toBe('en');
        expect(response.body.title).toBe('Lamp');
    });

    it('is picked again the moment an admin switches it back on', async () => {
        const id = await givenSpanishExample('Lamp', 'Lámpara');
        const { bearer } = await authenticateAs('admin');
        await api().post('/locales/es/deactivate').set('Authorization', bearer);

        await api().post('/locales/es/activate').set('Authorization', bearer);
        const response = await api().get(`/examples/${id}`).set('Accept-Language', 'es');

        expect(response.headers['content-language']).toBe('es');
        expect(response.body.title).toBe('Lámpara');
    });

    it('is picked as soon as an admin registers it switched on, without a wait for the timer', async () => {
        const { bearer } = await authenticateAs('admin');
        const example = await publishedExample('Lamp');

        const created = await api()
            .post('/locales')
            .set('Authorization', bearer)
            .send({ tag: 'es', name: 'Spanish', nativeName: 'Español' });
        const response = await api()
            .get(`/examples/${String(example._id)}`)
            .set('Accept-Language', 'es');

        expect(created.status).toBe(201);
        expect(response.headers['content-language']).toBe('es');
    });
});

describe('a language with a deployed file that an admin switches off', () => {
    it('is never picked again, and a request for it gets the default language', async () => {
        await givenLocale('it');
        const example = await publishedExample('Dog Bed');
        await translationRepository.upsertEntityLocale(
            'example',
            String(example._id),
            'it',
            { title: 'Cuccia' },
            'human',
            undefined,
            'digest'
        );
        const { bearer } = await authenticateAs('admin');

        const before = await api()
            .get(`/examples/${String(example._id)}`)
            .set('Accept-Language', 'it');
        await api().post('/locales/it/deactivate').set('Authorization', bearer);
        const after = await api()
            .get(`/examples/${String(example._id)}`)
            .set('Accept-Language', 'it');

        expect(before.body.title).toBe('Cuccia');
        expect(before.headers['content-language']).toBe('it');
        expect(after.body.title).toBe('Dog Bed');
        expect(after.headers['content-language']).toBe('en');
    });

    it("answers the API's own dictionary for it with a 404, like an unknown language", async () => {
        await givenLocale('it', { active: false });
        await refreshLocaleOverrides();

        const response = await api().get('/locales/it/dictionary');

        expect(response.status).toBe(404);
    });
});

describe('an admin and a language that is switched off', () => {
    it('is answered in it when it comes first, and in the live pick when it does not', async () => {
        const id = await givenSpanishExample('Lamp', 'Lámpara');
        const { bearer } = await authenticateAs('admin');
        await api().post('/locales/es/deactivate').set('Authorization', bearer);

        const first = await api()
            .get(`/examples/${id}`)
            .set('Authorization', bearer)
            .set('Accept-Language', 'es');
        const behind = await api()
            .get(`/examples/${id}`)
            .set('Authorization', bearer)
            .set('Accept-Language', 'en, es;q=0.5');

        expect(first.headers['content-language']).toBe('es');
        expect(first.body.title).toBe('Lámpara');
        expect(behind.headers['content-language']).toBe('en');
        expect(behind.body.title).toBe('Lamp');
    });
});
