/**
 * @module
 * The note's title is translatable. This drives the `locales` door end to end: the module
 * registered itself as a translatable entity type, the default language is the row's own title
 * (this door refuses it), and another language is a row that leaves the title alone.
 */

import mongoose from 'mongoose';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs } from '@tests/http';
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
