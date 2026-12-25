/**
 * Integration tests for per-request locale negotiation.
 *
 * `POST /notes` is the subject because its validation rejects before any repository call, so these
 * drive the real middleware stack — `attachLocale`, the routes, the Zod thunks and the error
 * shaping in `rejectResponse` — with no Redis or queue. The one multipart case needs a stored note.
 *
 * The concurrency case is the one that matters most: it is what stops `@infrastructure/i18n` being
 * "simplified" into an `i18next.changeLanguage()` call, which mutates one global and is async, so
 * two overlapping requests in different languages would answer each other's.
 */
import { ADMIN_KEY, api, authenticateAs } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { translator } from '@infrastructure/i18n';
import { createNote } from '@modules/notes/tests/factories';

/** The "must be text" sentence for the body field, in one language, rendered by the same `t`. */
const bodyRefusal = (locale: 'en' | 'it'): string => {
    const t = translator(locale);
    return t('validation.type-string', { attribute: t('validation.attributes.body') });
};

// Only the multipart case needs a stored note; every other case rejects before any repository call.
setupTestDb();

/** A note body whose `body` is not text, so its message is translated. */
const INVALID_NOTE = { title: 'A note', body: 5 };

/** Creates a note, as the key's holder, with the given Accept-Language and returns the request. */
const createNoteWith = (acceptLanguage?: string) => {
    const pending = api().post('/notes').set('Authorization', `Bearer ${ADMIN_KEY}`);
    return acceptLanguage ? pending.set('Accept-Language', acceptLanguage) : pending;
};

/** The validation messages of an error body. */
const messagesOf = (body: { errors?: { message?: string }[] }) =>
    (body.errors ?? []).map(({ message }) => message);

describe('Accept-Language negotiation', () => {
    it('answers in Italian when the client asks for it', async () => {
        const response = await createNoteWith('it').send(INVALID_NOTE);

        expect(response.status).toBe(422);
        expect(response.headers['content-language']).toBe('it');
        expect(messagesOf(response.body)).toContain(bodyRefusal('it'));
    });

    it('answers in English when the client asks for nothing', async () => {
        const response = await createNoteWith().send(INVALID_NOTE);

        expect(response.headers['content-language']).toBe('en');
        expect(messagesOf(response.body)).toContain(bodyRefusal('en'));
    });

    it('falls back when the requested language is not supported', async () => {
        const response = await createNoteWith('de').send(INVALID_NOTE);

        expect(response.headers['content-language']).toBe('en');
        expect(messagesOf(response.body)).toContain(bodyRefusal('en'));
    });

    it('honours q-weights rather than header order', async () => {
        const response = await createNoteWith('en;q=0.8,it;q=0.9').send(INVALID_NOTE);

        expect(response.headers['content-language']).toBe('it');
        expect(messagesOf(response.body)).toContain(bodyRefusal('it'));
    });

    it('matches a region tag against its base language', async () => {
        const response = await createNoteWith('it-CH').send(INVALID_NOTE);

        expect(response.headers['content-language']).toBe('it');
    });

    it('declares Accept-Language in Vary, so a shared cache cannot mix languages', async () => {
        const response = await createNoteWith('it').send(INVALID_NOTE);

        expect(response.headers.vary.toLowerCase()).toContain('accept-language');
    });

    /**
     * The multipart path, which lost the locale entirely and said nothing about it.
     *
     * `upload.image()` consumes the request stream, so the rest of the chain resumes from a
     * socket read callback whose async context predates `attachLocale` — the ALS store is gone
     * and the Zod thunks silently resolve against the boot language. The response still carried
     * `Content-Language: it`, because the header is set by the middleware, which does run. The
     * cases above all post JSON, where `express.json()` has already buffered the body before
     * `attachLocale`, so nothing awaits the stream afterwards and none of them could see it.
     *
     * `src/infrastructure/http/middlewares/upload.ts` re-enters the store after multer; this is the guard.
     */
    /**
     * `PUT /notes/{id}/cover` is the multipart door; sent with no file it refuses with the cover's
     * own message, which must come out in the caller's language.
     */
    it('keeps the locale across a multipart upload', async () => {
        const { bearer, user } = await authenticateAs('admin');
        const note = await createNote({ userId: user.id });

        const response = await api()
            .put(`/notes/${String(note._id)}/cover`)
            .set('Authorization', bearer)
            .set('Accept-Language', 'it')
            .field('title', 'unrelated');

        expect(response.status).toBe(422);
        expect(response.headers['content-language']).toBe('it');
        expect(messagesOf(response.body)).toContain(translator('it')('notes.cover-missing'));
    });

    /**
     * The whole reason for AsyncLocalStorage. Twenty interleaved requests, alternating languages,
     * all in flight at once: every one must be answered in the language IT asked for.
     */
    it('never answers one request in another request’s language', async () => {
        const languages = Array.from({ length: 20 }, (_, index) => (index % 2 ? 'it' : 'en'));

        const responses = await Promise.all(
            languages.map((language) => createNoteWith(language).send(INVALID_NOTE))
        );

        for (const [index, response] of responses.entries()) {
            const language = languages[index];
            expect(response.headers['content-language']).toBe(language);
            expect(messagesOf(response.body)).toContain(
                bodyRefusal(language === 'it' ? 'it' : 'en')
            );
        }
    });
});

/**
 * Refusals nobody wrote a message for: an unknown route, and a body the parser refused.
 *
 * The parser's 400 / 413 are answered BEFORE the routes, so they only speak the caller's language
 * if `attachLocale` is mounted ahead of request parsing in `createApp`. The global limiter is mounted
 * alone, after `attachLocale` and before the access log, so the order covers its 429 too; a test
 * cannot build a second app with a small budget without re-loading the i18n module, which the reload
 * leaves unbooted. These drive the real app, in Italian, and expect the status's own `generic.*` text
 * and the header.
 */
describe('a failure with no message of its own', () => {
    const italian = translator('it');

    it('answers an unknown route in the caller’s language', async () => {
        const response = await api().get('/no/such/route').set('Accept-Language', 'it');

        expect(response.status).toBe(404);
        expect(response.headers['content-language']).toBe('it');
        expect(messagesOf(response.body)).toEqual([italian('generic.error-not-found')]);
    });

    it('answers a malformed JSON body in the caller’s language', async () => {
        const response = await api()
            .post('/notes')
            .set('Accept-Language', 'it')
            .set('Content-Type', 'application/json')
            .send('{"title":');

        expect(response.status).toBe(400);
        expect(response.headers['content-language']).toBe('it');
        expect(messagesOf(response.body)).toEqual([italian('generic.error-bad-request')]);
    });

    it('answers an oversized body in the caller’s language', async () => {
        const response = await api()
            .post('/notes')
            .set('Accept-Language', 'it')
            .set('Content-Type', 'application/json')
            .send(JSON.stringify({ title: 'a'.repeat(200_000) }));

        expect(response.status).toBe(413);
        expect(response.headers['content-language']).toBe('it');
        expect(messagesOf(response.body)).toEqual([italian('generic.error-content-too-large')]);
    });

    it('keeps the title in English while detail and errors[] are translated', async () => {
        const response = await api().get('/no/such/route').set('Accept-Language', 'it');

        expect(response.body.title).toBe('Not Found');
        expect(response.body.detail).toBe(response.body.errors[0].message);
        expect(response.body.detail).toBe(italian('generic.error-not-found'));
    });
});
