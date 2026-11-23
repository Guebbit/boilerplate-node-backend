/**
 * @module
 * Staff preview a draft language's text on a core entity, and nobody else ever reads it.
 *
 * The core twin of `tests/integration/draft-language-preview.test.ts`, which holds the shop's
 * cached catalogue (a credential holding `display:Locale` WITHOUT `display:Product` reading the
 * shared Redis entry). The example is the translatable entity every deployment keeps; its item read
 * is private by design, so the cache half of the rule is the original's and the preview half — who
 * sees the draft, in what language, under which validator — is proved here.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs, authenticateAsRole } from '@tests/http';
import { credentialHolding } from '@tests/credentials';
import { createUser } from '@modules/users/tests/factories';
import { createExample } from '@modules/example/tests/factories';
import { translationRepository } from '@modules/locales/repository';
import { givenLocale } from '@modules/locales/tests/factories';
import { localeService } from '@modules/locales/services';
import {
    refreshLocaleOverrides,
    registerLocaleOverrideProvider,
    resetLocaleOverrides
} from '@infrastructure/i18n';
import { ExampleStatus } from '@types';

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

/** The title only a previewing editor may read. */
const DRAFT_TITLE = 'Hundekorb';

/** The title every visitor reads. */
const LIVE_TITLE = 'Dog basket';

/**
 * A published example titled in the fallback language with a DRAFT German row, German switched off.
 * @returns the example id
 */
const givenDraftGerman = async () => {
    await givenLocale('en');
    await givenLocale('de', { active: false });
    const owner = await createUser({ email: 'author@example.test', username: 'author' });
    const example = await createExample({
        userId: String(owner._id),
        title: LIVE_TITLE,
        body: 'Soft bed',
        status: ExampleStatus.published,
        publishedAt: new Date()
    });
    const id = String(example._id);
    await translationRepository.upsertEntityLocale(
        'example',
        id,
        'de',
        { title: DRAFT_TITLE },
        'human',
        undefined,
        'digest'
    );
    await refreshLocaleOverrides();
    return id;
};

/** A request header set for a caller and a language. */
const asking = (language: string, bearer?: string): Record<string, string> => ({
    'Accept-Language': language,
    ...(bearer ? { Authorization: bearer } : {})
});

describe('a staff credential that holds display:Locale and nothing else', () => {
    it('reads the draft, labelled with the draft language and kept out of any shared cache', async () => {
        const id = await givenDraftGerman();
        const key = `Bearer ${await credentialHolding(['display:Locale'])}`;

        const visitor = await api().get(`/examples/${id}`).set(asking('de'));
        const preview = await api().get(`/examples/${id}`).set(asking('de', key));

        expect(visitor.body.title).toBe(LIVE_TITLE);
        expect(preview.body.title).toBe(DRAFT_TITLE);
        expect(preview.headers['content-language']).toBe('de');
        expect(preview.headers['cache-control']).toContain('no-store');
        expect(preview.headers['cache-status']).toBeUndefined();
    });

    it('answers a field the draft lacks from the live chain, field by field', async () => {
        const id = await givenDraftGerman();
        const key = `Bearer ${await credentialHolding(['display:Locale'])}`;

        const preview = await api().get(`/examples/${id}`).set(asking('de', key));

        expect(preview.body.title).toBe(DRAFT_TITLE);
        expect(preview.body.body).toBe('Soft bed');
    });

    it('answers the same preview its own tag with an empty 304, keeping ETag and no-store', async () => {
        const id = await givenDraftGerman();
        const key = `Bearer ${await credentialHolding(['display:Locale'])}`;
        const first = await api().get(`/examples/${id}`).set(asking('de', key));

        const again = await api()
            .get(`/examples/${id}`)
            .set({ ...asking('de', key), 'If-None-Match': first.headers.etag });

        expect(again.status).toBe(304);
        expect(again.text).toBe('');
        expect(again.headers.etag).toBe(first.headers.etag);
        expect(again.headers['cache-control']).toContain('no-store');
    });

    it('answers the draft body to a visitor’s tag: the live answer’s tag never matches it', async () => {
        const id = await givenDraftGerman();
        const key = `Bearer ${await credentialHolding(['display:Locale'])}`;
        const visitor = await api().get(`/examples/${id}`).set(asking('de'));

        const preview = await api()
            .get(`/examples/${id}`)
            .set({ ...asking('de', key), 'If-None-Match': visitor.headers.etag });

        expect(preview.status).toBe(200);
        expect(preview.body.title).toBe(DRAFT_TITLE);
    });

    it('answers in the live language when the draft is not the first choice', async () => {
        const id = await givenDraftGerman();
        const key = `Bearer ${await credentialHolding(['display:Locale'])}`;

        const response = await api().get(`/examples/${id}`).set(asking('en, de;q=0.5', key));

        expect(response.body.title).toBe(LIVE_TITLE);
        expect(response.headers['content-language']).toBe('en');
    });
});

describe('everyone else asking for the draft', () => {
    it('gets the live pick and a 200: an anonymous visitor', async () => {
        const id = await givenDraftGerman();

        const response = await api().get(`/examples/${id}`).set(asking('de'));

        expect(response.status).toBe(200);
        expect(response.body.title).toBe(LIVE_TITLE);
        expect(response.headers['content-language']).toBe('en');
    });

    it('gets the live pick too: a customer, who may not read drafts', async () => {
        const id = await givenDraftGerman();
        const { bearer } = await authenticateAsRole('customer');

        const response = await api().get(`/examples/${id}`).set(asking('de', bearer));

        expect(response.status).toBe(200);
        expect(response.body.title).toBe(LIVE_TITLE);
        expect(response.headers['content-language']).toBe('en');
    });
});

describe('the oracle', () => {
    it('shows the preview exactly as a visitor reads it once the language is switched on', async () => {
        const id = await givenDraftGerman();
        const key = `Bearer ${await credentialHolding(['display:Locale'])}`;
        const preview = await api().get(`/examples/${id}`).set(asking('de', key));
        const { bearer } = await authenticateAs('admin');

        const activated = await api().post('/locales/de/activate').set('Authorization', bearer);
        const visitor = await api().get(`/examples/${id}`).set(asking('de'));

        expect(activated.status).toBe(200);
        expect(visitor.body).toEqual(preview.body);
        expect(visitor.headers['content-language']).toBe('de');
    });
});
