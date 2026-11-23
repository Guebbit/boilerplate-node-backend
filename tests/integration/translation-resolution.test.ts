/**
 * A page of examples resolves in ONE query, in the caller's negotiated language — the read half
 * of the translator's door. Cross-module by nature (an example's read path, a row the `locales`
 * module owns), so this lives at the top level rather than under either module's `tests/`. The
 * product's free-text search is in `src/modules/products/tests/integration/translation-search.test.ts`.
 */

import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs } from '@tests/http';
import { createUser } from '@modules/users/tests/factories';
import { createExample } from '@modules/example/tests/factories';
import { ExampleStatus } from '@types';
import { translationRepository } from '@modules/locales/repository';
import { givenLocale } from '@modules/locales/tests/factories';

setupTestDb();

/** `en` is the fallback locale in every environment this suite runs in — see `.env-example`. */
const FALLBACK = 'en';

/** A published example, which anyone may read, owned by `ownerId` or by a fresh account. */
const publishedExample = (title: string, ownerId?: string) =>
    (ownerId === undefined
        ? createUser().then((owner) => String(owner._id))
        : Promise.resolve(ownerId)
    ).then((userId) =>
        createExample({
            userId,
            title,
            status: ExampleStatus.published,
            publishedAt: new Date()
        })
    );

/** Stores a translation for the given example and locale. */
const givenTranslation = (exampleId: string, locale: string, title: string) =>
    translationRepository.upsertEntityLocale(
        'example',
        exampleId,
        locale,
        { title },
        'human',
        undefined,
        locale === FALLBACK ? undefined : 'digest'
    );

describe('GET /examples/:id resolves to the caller’s language', () => {
    it('returns the Italian title for Accept-Language: it', async () => {
        await givenLocale('it');
        const example = await publishedExample('Dog Bed');
        await givenTranslation(String(example._id), 'it', 'Cuccia');

        const response = await api()
            .get(`/examples/${String(example._id)}`)
            .set('Accept-Language', 'it');

        expect(response.status).toBe(200);
        expect(response.body.title).toBe('Cuccia');
    });

    it('falls back to the source title rather than blanking when untranslated', async () => {
        const example = await publishedExample('Dog Bed');

        const response = await api()
            .get(`/examples/${String(example._id)}`)
            .set('Accept-Language', 'it');

        expect(response.status).toBe(200);
        expect(response.body.title).toBe('Dog Bed');
    });

    it('resolves a region tag to its base language', async () => {
        await givenLocale('it');
        const example = await publishedExample('Dog Bed');
        await givenTranslation(String(example._id), 'it', 'Cuccia');

        const response = await api()
            .get(`/examples/${String(example._id)}`)
            .set('Accept-Language', 'it-CH');

        expect(response.body.title).toBe('Cuccia');
    });
});

describe('GET /examples resolves a whole page in one batched query', () => {
    it('translates every item on the page for the negotiated language', async () => {
        await givenLocale('it');
        const { user, bearer } = await authenticateAs('admin');
        const bed = await publishedExample('Dog Bed', user.id);
        const bowl = await publishedExample('Dog Bowl', user.id);
        await givenTranslation(String(bed._id), 'it', 'Cuccia');
        await givenTranslation(String(bowl._id), 'it', 'Ciotola');

        const response = await api()
            .get('/examples')
            .set('Authorization', bearer)
            .set('Accept-Language', 'it');

        expect(response.status).toBe(200);
        const titles = (response.body.items as { title: string }[])
            .map(({ title }) => title)
            .toSorted();
        expect(titles).toEqual(['Ciotola', 'Cuccia']);
    });

    it('mixes translated and fallback items on the same page without blanking either', async () => {
        await givenLocale('it');
        const { user, bearer } = await authenticateAs('admin');
        const translated = await publishedExample('Dog Bed', user.id);
        const untranslated = await publishedExample('Dog Bowl', user.id);
        await givenTranslation(String(translated._id), 'it', 'Cuccia');

        const response = await api()
            .get('/examples')
            .set('Authorization', bearer)
            .set('Accept-Language', 'it');

        const byId = new Map(
            (response.body.items as { id: string; title: string }[]).map((item) => [
                item.id,
                item.title
            ])
        );
        expect(byId.get(String(translated._id))).toBe('Cuccia');
        expect(byId.get(String(untranslated._id))).toBe('Dog Bowl');
    });
});
