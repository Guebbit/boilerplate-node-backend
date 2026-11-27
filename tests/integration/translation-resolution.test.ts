/**
 * A page of notes resolves in ONE query, in the caller's negotiated language — the read half
 * of the translator's door. Cross-module by nature (a note's read path, a row the `locales`
 * module owns), so this lives at the top level rather than under either module's `tests/`. The
 * product's free-text search is in `src/modules/products/tests/integration/translation-search.test.ts`.
 */

import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs } from '@tests/http';
import { createUser } from '@modules/users/tests/factories';
import { createNote } from '@modules/notes/tests/factories';
import { NoteStatus } from '@types';
import { translationRepository } from '@modules/locales/repository';
import { givenLocale } from '@modules/locales/tests/factories';

setupTestDb();

/** `en` is the fallback locale in every environment this suite runs in — see `.env-note`. */
const FALLBACK = 'en';

/** A published note, which anyone may read, owned by `ownerId` or by a fresh account. */
const publishedNote = (title: string, ownerId?: string) =>
    (ownerId === undefined
        ? createUser().then((owner) => String(owner._id))
        : Promise.resolve(ownerId)
    ).then((userId) =>
        createNote({
            userId,
            title,
            status: NoteStatus.published,
            publishedAt: new Date()
        })
    );

/** Stores a translation for the given note and locale. */
const givenTranslation = (noteId: string, locale: string, title: string) =>
    translationRepository.upsertEntityLocale(
        'note',
        noteId,
        locale,
        { title },
        'human',
        undefined,
        locale === FALLBACK ? undefined : 'digest'
    );

describe('GET /notes/:id resolves to the caller’s language', () => {
    it('returns the Italian title for Accept-Language: it', async () => {
        await givenLocale('it');
        const note = await publishedNote('Dog Bed');
        await givenTranslation(String(note._id), 'it', 'Cuccia');

        const response = await api()
            .get(`/notes/${String(note._id)}`)
            .set('Accept-Language', 'it');

        expect(response.status).toBe(200);
        expect(response.body.title).toBe('Cuccia');
    });

    it('falls back to the source title rather than blanking when untranslated', async () => {
        const note = await publishedNote('Dog Bed');

        const response = await api()
            .get(`/notes/${String(note._id)}`)
            .set('Accept-Language', 'it');

        expect(response.status).toBe(200);
        expect(response.body.title).toBe('Dog Bed');
    });

    it('resolves a region tag to its base language', async () => {
        await givenLocale('it');
        const note = await publishedNote('Dog Bed');
        await givenTranslation(String(note._id), 'it', 'Cuccia');

        const response = await api()
            .get(`/notes/${String(note._id)}`)
            .set('Accept-Language', 'it-CH');

        expect(response.body.title).toBe('Cuccia');
    });
});

describe('GET /notes resolves a whole page in one batched query', () => {
    it('translates every item on the page for the negotiated language', async () => {
        await givenLocale('it');
        const { user, bearer } = await authenticateAs('admin');
        const bed = await publishedNote('Dog Bed', user.id);
        const bowl = await publishedNote('Dog Bowl', user.id);
        await givenTranslation(String(bed._id), 'it', 'Cuccia');
        await givenTranslation(String(bowl._id), 'it', 'Ciotola');

        const response = await api()
            .get('/notes')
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
        const translated = await publishedNote('Dog Bed', user.id);
        const untranslated = await publishedNote('Dog Bowl', user.id);
        await givenTranslation(String(translated._id), 'it', 'Cuccia');

        const response = await api()
            .get('/notes')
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
