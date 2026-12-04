/**
 * @module
 * The note's title is translatable. This drives the `locales` door end to end: the module
 * registered itself as a translatable entity type, the default language is the row's own title
 * (this door refuses it), and another language is a row that leaves the title alone.
 */

import mongoose from 'mongoose';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs, authenticateAsRole } from '@tests/http';
import { NoteStatus } from '@types';
import { localeService } from '@modules/locales';
import {
    refreshLocaleOverrides,
    registerLocaleOverrideProvider,
    resetLocaleOverrides
} from '@infrastructure/i18n';
import { createNote, fieldOf } from '../factories';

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

/** Registers a language through the real route; a translation slot needs a real `locales` row. */
const registerLanguage = (
    bearer: string,
    language: { tag: string; name: string; nativeName: string }
) => api().post('/locales').set('Authorization', bearer).send(language);

/** Signs in as an administrator with `en` (the fallback) and `it` registered. */
const adminWithLanguages = async () => {
    const admin = await authenticateAs('admin');
    await registerLanguage(admin.bearer, { tag: 'en', name: 'English', nativeName: 'English' });
    await registerLanguage(admin.bearer, { tag: 'it', name: 'Italian', nativeName: 'Italiano' });
    return admin;
};

describe('translating a note’s title through /locales', () => {
    it('refuses the default language, and leaves the row’s own title alone', async () => {
        const { user, bearer } = await adminWithLanguages();
        const note = await createNote({ userId: user.id, title: 'Before' });

        const response = await api()
            .patch(`/locales/translations/note/${String(note._id)}`)
            .set('Authorization', bearer)
            .send({ en: { fields: { title: 'After' }, origin: 'human' } });

        expect(response.status).toBe(422);
        expect(response.body.errors[0].details).toEqual({ field: 'en' });
        expect(await fieldOf(String(note._id), 'title')).toBe('Before');
    });

    it('leaves the row’s own title alone for another language, and stores that language', async () => {
        const { user, bearer } = await adminWithLanguages();
        const note = await createNote({ userId: user.id, title: 'Hello' });

        const response = await api()
            .patch(`/locales/translations/note/${String(note._id)}`)
            .set('Authorization', bearer)
            .send({ it: { fields: { title: 'Ciao' }, origin: 'human' } });

        expect(response.status).toBe(200);
        expect(response.body.translations[0]).toMatchObject({
            locale: 'it',
            fields: { title: 'Ciao' }
        });
        expect(await fieldOf(String(note._id), 'title')).toBe('Hello');
    });

    it('refuses a field the module did not declare translatable', async () => {
        const { user, bearer } = await adminWithLanguages();
        const note = await createNote({ userId: user.id });

        const response = await api()
            .patch(`/locales/translations/note/${String(note._id)}`)
            .set('Authorization', bearer)
            .send({ it: { fields: { body: 'Not translatable' }, origin: 'human' } });

        expect(response.status).toBe(422);
    });

    it.each([
        ['a cleared title', 'it', null],
        ['a title past the contract bound', 'it', 'x'.repeat(201)],
        ['a title of only spaces', 'it', '   ']
    ])('refuses %s and leaves the row alone', async (_label, locale, title) => {
        const { user, bearer } = await adminWithLanguages();
        const note = await createNote({ userId: user.id, title: 'Keep' });

        const response = await api()
            .patch(`/locales/translations/note/${String(note._id)}`)
            .set('Authorization', bearer)
            .send({ [locale]: { fields: { title }, origin: 'human' } });

        expect(response.status).toBe(422);
        expect(response.body.errors[0].details).toEqual({ field: `${locale}.title` });
        expect(await fieldOf(String(note._id), 'title')).toBe('Keep');
    });

    it('stores the trimmed title, as the note’s own door does', async () => {
        const { user, bearer } = await adminWithLanguages();
        const note = await createNote({ userId: user.id, title: 'Before' });

        const response = await api()
            .patch(`/locales/translations/note/${String(note._id)}`)
            .set('Authorization', bearer)
            .send({ it: { fields: { title: '  Dopo  ' }, origin: 'human' } });

        expect(response.status).toBe(200);
        expect(response.body.translations[0].fields).toEqual({ title: 'Dopo' });
    });

    it('answers 404 for a note that does not exist', async () => {
        const { bearer } = await adminWithLanguages();

        const response = await api()
            .patch(`/locales/translations/note/${'f'.repeat(24)}`)
            .set('Authorization', bearer)
            .send({ it: { fields: { title: 'Ciao' }, origin: 'human' } });

        expect(response.status).toBe(404);
    });
});

/** A published note titled in English, with an Italian row, and the served list refreshed. */
const publishedWithItalian = async (italianActive: boolean) => {
    const { user, bearer } = await adminWithLanguages();
    if (!italianActive) await api().post('/locales/it/deactivate').set('Authorization', bearer);
    const note = await createNote({
        userId: user.id,
        title: 'Hello',
        status: NoteStatus.published
    });
    const id = String(note._id);
    await api()
        .patch(`/locales/translations/note/${id}`)
        .set('Authorization', bearer)
        .send({ it: { fields: { title: 'Ciao' }, origin: 'human' } });
    await refreshLocaleOverrides();
    return { id, bearer };
};

describe('reading a note in the request’s language', () => {
    it('resolves the title in a language that is switched on, for anyone', async () => {
        const { id } = await publishedWithItalian(true);

        const response = await api().get(`/notes/${id}`).set('Accept-Language', 'it');

        expect(response.body.title).toBe('Ciao');
    });

    it('previews a draft language for staff, uncached, and not for a visitor', async () => {
        const { id, bearer } = await publishedWithItalian(false);

        const staff = await api()
            .get(`/notes/${id}`)
            .set('Authorization', bearer)
            .set('Accept-Language', 'it');
        const visitor = await api().get(`/notes/${id}`).set('Accept-Language', 'it');

        expect(staff.body.title).toBe('Ciao');
        expect(staff.headers['content-language']).toBe('it');
        expect(staff.headers['cache-control']).toBe('private, no-store');
        expect(visitor.body.title).toBe('Hello');
        expect(visitor.headers['content-language']).toBe('en');
    });

    it('resolves the title on the list too', async () => {
        const { bearer } = await publishedWithItalian(true);

        const response = await api()
            .get('/notes')
            .set('Authorization', bearer)
            .set('Accept-Language', 'it');

        expect(response.body.items[0].title).toBe('Ciao');
    });
});

/**
 * A note owned by `userId`, titled `title`, with an Italian row `italian` saved through the real
 * door; the served list is refreshed so `it` answers when it is switched on.
 */
const noteWithItalian = async (
    bearer: string,
    userId: string,
    title: string,
    italian: string,
    extra: { body?: string; status?: NoteStatus } = {}
) => {
    const note = await createNote({ userId, title, status: NoteStatus.published, ...extra });
    const id = String(note._id);
    await api()
        .patch(`/locales/translations/note/${id}`)
        .set('Authorization', bearer)
        .send({ it: { fields: { title: italian }, origin: 'human' } })
        .expect(200);
    await refreshLocaleOverrides();
    return id;
};

/** The ids a search answered, with its total, in the language asked. */
const found = (response: { body: { items: { id: string }[]; meta: { totalItems: number } } }) => ({
    ids: response.body.items.map((item) => item.id),
    total: response.body.meta.totalItems
});

describe('searching by a translated title', () => {
    /** `GET /notes?text=…` and `POST /notes/search` answer the same question. */
    const searchers = [
        [
            'GET /notes',
            (bearer: string, language: string, query: Record<string, string>) =>
                api()
                    .get('/notes')
                    .query(query)
                    .set('Authorization', bearer)
                    .set('Accept-Language', language)
        ],
        [
            'POST /notes/search',
            (bearer: string, language: string, query: Record<string, string>) =>
                api()
                    .post('/notes/search')
                    .set('Authorization', bearer)
                    .set('Accept-Language', language)
                    .send(query)
        ]
    ] as const;

    it.each(searchers)(
        '%s finds a note by its Italian title in Italian, and not in English',
        async (_label, search) => {
            const { user, bearer } = await adminWithLanguages();
            const id = await noteWithItalian(bearer, user.id, 'Hello', 'Ciao', {
                body: 'Greetings'
            });

            const italian = found(await search(bearer, 'it', { text: 'ciao' }));
            const english = found(await search(bearer, 'en', { text: 'ciao' }));

            expect(italian).toEqual({ ids: [id], total: 1 });
            expect(english).toEqual({ ids: [], total: 0 });
        }
    );

    it('still finds the note by its own title and by its body in Italian', async () => {
        const { user, bearer } = await adminWithLanguages();
        const id = await noteWithItalian(bearer, user.id, 'Hello', 'Ciao', { body: 'Greetings' });

        const byOwnTitle = await api()
            .get('/notes')
            .query({ text: 'hello' })
            .set('Authorization', bearer)
            .set('Accept-Language', 'it');
        const byBody = await api()
            .get('/notes')
            .query({ text: 'greetings' })
            .set('Authorization', bearer)
            .set('Accept-Language', 'it');

        expect(found(byOwnTitle).ids).toEqual([id]);
        expect(found(byBody).ids).toEqual([id]);
    });

    it('opens no note the caller may not read: another person’s Italian title finds nothing', async () => {
        const { user, bearer } = await adminWithLanguages();
        const id = await noteWithItalian(bearer, user.id, 'Hello', 'Ciao');
        const support = await authenticateAsRole('support');

        const asAdmin = await api()
            .get('/notes')
            .query({ text: 'ciao' })
            .set('Authorization', bearer)
            .set('Accept-Language', 'it');
        const asSupport = await api()
            .get('/notes')
            .query({ text: 'ciao' })
            .set('Authorization', support.bearer)
            .set('Accept-Language', 'it');

        // The admin finding it shows the row matches; the person with own-notes-only does not.
        expect(found(asAdmin).ids).toEqual([id]);
        expect(found(asSupport)).toEqual({ ids: [], total: 0 });
    });

    it('finds a note the caller owns by its Italian title', async () => {
        const { bearer } = await adminWithLanguages();
        const support = await authenticateAsRole('support');
        const id = await noteWithItalian(bearer, support.user.id, 'Hello', 'Ciao');

        const response = await api()
            .get('/notes')
            .query({ text: 'ciao' })
            .set('Authorization', support.bearer)
            .set('Accept-Language', 'it');

        expect(found(response)).toEqual({ ids: [id], total: 1 });
    });

    it('keeps the status filter: a published note is not a draft match', async () => {
        const { user, bearer } = await adminWithLanguages();
        await noteWithItalian(bearer, user.id, 'Hello', 'Ciao');

        const response = await api()
            .get('/notes')
            .query({ text: 'ciao', status: 'draft' })
            .set('Authorization', bearer)
            .set('Accept-Language', 'it');

        expect(found(response)).toEqual({ ids: [], total: 0 });
    });

    it('pages a union of own and translated matches, each note once', async () => {
        const { user, bearer } = await adminWithLanguages();
        const ownNote = await createNote({
            userId: user.id,
            title: 'Ciao amico',
            status: NoteStatus.published
        });
        const own = String(ownNote._id);
        const translated = await noteWithItalian(bearer, user.id, 'Zebra', 'Ciao zebra');
        const query = { text: 'ciao', sort: 'title', pageSize: '1' };

        const first = found(
            await api()
                .get('/notes')
                .query({ ...query, page: '1' })
                .set('Authorization', bearer)
                .set('Accept-Language', 'it')
        );
        const second = found(
            await api()
                .get('/notes')
                .query({ ...query, page: '2' })
                .set('Authorization', bearer)
                .set('Accept-Language', 'it')
        );

        expect(first.total).toBe(2);
        expect(second.total).toBe(2);
        expect([...first.ids, ...second.ids].toSorted()).toEqual([own, translated].toSorted());
    });

    it('returns a note that matches both ways once', async () => {
        const { user, bearer } = await adminWithLanguages();
        const id = await noteWithItalian(bearer, user.id, 'Ciao', 'Ciao ciao');

        const response = await api()
            .get('/notes')
            .query({ text: 'ciao' })
            .set('Authorization', bearer)
            .set('Accept-Language', 'it');

        expect(found(response)).toEqual({ ids: [id], total: 1 });
    });

    it('finds nothing in a switched-off language for its owner, and finds it for staff previewing', async () => {
        const { bearer } = await adminWithLanguages();
        await api().post('/locales/it/deactivate').set('Authorization', bearer);
        const support = await authenticateAsRole('support');
        const id = await noteWithItalian(bearer, support.user.id, 'Hello', 'Ciao');

        const asOwner = await api()
            .get('/notes')
            .query({ text: 'ciao' })
            .set('Authorization', support.bearer)
            .set('Accept-Language', 'it');
        const asAdmin = await api()
            .get('/notes')
            .query({ text: 'ciao' })
            .set('Authorization', bearer)
            .set('Accept-Language', 'it');

        expect(found(asOwner)).toEqual({ ids: [], total: 0 });
        expect(found(asAdmin)).toEqual({ ids: [id], total: 1 });
    });
});

/**
 * Rows in `translations` naming this entity, counted on the raw collection: the repository's read
 * hides the default language, and a leftover row must show whatever its locale is.
 */
const translationRowsOf = (id: string): Promise<number> =>
    mongoose.connection.collection('translations').countDocuments({ entityId: id });

describe('deleting a note that has translated titles', () => {
    it('takes the translated titles with it and leaves another note’s alone', async () => {
        const { id, bearer } = await publishedWithItalian(true);
        const owner = await authenticateAs('user');
        const other = await createNote({ userId: owner.user.id });
        const otherId = String(other._id);
        await api()
            .patch(`/locales/translations/note/${otherId}`)
            .set('Authorization', bearer)
            .send({ it: { fields: { title: 'Altro' }, origin: 'human' } })
            .expect(200);
        expect(await translationRowsOf(id)).toBe(1);

        const response = await api().delete(`/notes/${id}`).set('Authorization', bearer);

        expect(response.status).toBe(204);
        expect(await translationRowsOf(id)).toBe(0);
        expect(await translationRowsOf(otherId)).toBe(1);
    });

    it('takes the translated titles with it when they were saved under an id typed in capitals', async () => {
        const { id, bearer } = await publishedWithItalian(true);
        await mongoose.connection.collection('translations').deleteMany({});
        expect(id.toUpperCase()).not.toBe(id);
        await api()
            .patch(`/locales/translations/note/${id.toUpperCase()}`)
            .set('Authorization', bearer)
            .send({ it: { fields: { title: 'Salve' }, origin: 'human' } })
            .expect(200);
        // Counted whatever the spelling the row was stored under: a leftover must show.
        const rowsInEitherSpelling = () =>
            mongoose.connection
                .collection('translations')
                .countDocuments({ entityId: new RegExp(`^${id}$`, 'i') });
        expect(await rowsInEitherSpelling()).toBe(1);

        const response = await api().delete(`/notes/${id}`).set('Authorization', bearer);

        expect(response.status).toBe(204);
        expect(await rowsInEitherSpelling()).toBe(0);
    });

    it('leaves the note and its titles when the If-Match is stale (412)', async () => {
        const { id, bearer } = await publishedWithItalian(true);
        const read = await api().get(`/notes/${id}`).set('Authorization', bearer);
        // A translation save moves the owner's version, so the tag just read is stale.
        await api()
            .patch(`/locales/translations/note/${id}`)
            .set('Authorization', bearer)
            .send({ it: { fields: { title: 'Salve' }, origin: 'human' } })
            .expect(200);

        const response = await api()
            .delete(`/notes/${id}`)
            .set('Authorization', bearer)
            .set('If-Match', read.headers.etag);

        expect(response.status).toBe(412);
        expect(await fieldOf(id, 'title')).toBe('Hello');
        expect(await translationRowsOf(id)).toBe(1);
    });
});
