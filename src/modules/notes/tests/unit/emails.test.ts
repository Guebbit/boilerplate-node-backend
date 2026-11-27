/**
 * @module
 * The publish mail's copy, resolved into finished strings per language.
 */

import { notePublishedEmail } from '../../emails';

describe('notePublishedEmail', () => {
    it('names the title in the subject and the body, in the owner’s language', () => {
        const mail = notePublishedEmail('en', 'Ada', 'Hello');

        expect(mail.template).toBe('note.published');
        expect(mail.subject).toBe('Your note is published: Hello');
        expect(mail.data).toMatchObject({
            locale: 'en',
            greeting: 'Hello, Ada!',
            body: '"Hello" is now public. Anyone can read it.'
        });
    });

    it('speaks Italian when the owner does', () => {
        const mail = notePublishedEmail('it', 'Ada', 'Ciao');

        expect(mail.subject).toBe('La tua nota è pubblicata: Ciao');
        expect(mail.data).toMatchObject({ greeting: 'Ciao, Ada!' });
    });
});
