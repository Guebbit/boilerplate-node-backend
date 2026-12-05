// requires-module: tasks
/**
 * @module
 * Per-request locale negotiation on a route that validates in the controller: `POST /tasks`. Its
 * own file because the route is the tasks module's, and a tier without it carries no such file. The
 * rest of the negotiation is `locale.test.ts`.
 */
import { api } from '@tests/http';
import { translator } from '@infrastructure/i18n';

/** The "not an email" sentence for the email field, in one language, rendered by the same `t`. */
const emailRefusal = (locale: 'en' | 'it'): string => {
    const t = translator(locale);
    return t('validation.format-email', { attribute: t('validation.attributes.email') });
};

/** The validation messages of an error body. */
const messagesOf = (body: { errors?: { message?: string }[] }) =>
    (body.errors ?? []).map(({ message }) => message);

/**
 * The controller-parsed path, in the same language.
 *
 * `POST /tasks` validates in the controller against the orval-generated schema, which
 * declares no messages at all. `@infrastructure/http/validation-messages` translates Zod's refusals
 * globally, without touching the codegen, so it answers in the negotiated language like signup.
 * Public and rejected before any repository call, so these need no database.
 */
const INVALID_CONTACT = { email: 'not-an-email', subject: '', message: '' };

/** Posts the contact form with the given Accept-Language and returns the response. */
const contactWith = (acceptLanguage?: string) => {
    const pending = api().post('/tasks');
    return acceptLanguage ? pending.set('Accept-Language', acceptLanguage) : pending;
};

describe('generated-schema validation answers in the negotiated language', () => {
    it('answers in Italian when the client asks for it', async () => {
        const response = await contactWith('it').send(INVALID_CONTACT);

        expect(response.status).toBe(422);
        expect(response.headers['content-language']).toBe('it');
        expect(messagesOf(response.body)).toContain(emailRefusal('it'));
    });

    it('answers in English when the client asks for nothing', async () => {
        const response = await contactWith().send(INVALID_CONTACT);

        expect(response.status).toBe(422);
        expect(messagesOf(response.body)).toContain(emailRefusal('en'));
    });

    it('never leaves a Zod default on the wire', async () => {
        const [italian, english] = await Promise.all([
            contactWith('it').send(INVALID_CONTACT),
            contactWith('en').send(INVALID_CONTACT)
        ]);

        const italianMessages = messagesOf(italian.body);
        const englishMessages = messagesOf(english.body);

        expect(italianMessages).toHaveLength(3);
        expect(englishMessages).toHaveLength(3);

        /**
         * Every message differs between the two languages — asserted without naming any copy, so
         * it holds for whatever the dictionary says today. An untranslated Zod default is
         * identical in both responses, which is exactly what this catches: before the shared map
         * all three of these were the same English string on both sides.
         */
        for (const [index, message] of italianMessages.entries())
            expect(message).not.toBe(englishMessages[index]);

        // And nothing resolved to a raw dictionary key, the other way copy goes missing.
        for (const message of italianMessages) expect(message).not.toMatch(/^\w+(?:\.[\w-]+)+$/);
    });
});
