/**
 * @module
 * The three notices this module mails: every part of the content is present, in the recipient's
 * language, and each names the event that caused it.
 */

import {
    personalTokenCreatedEmail,
    personalTokenRevokedByStaffEmail,
    personalTokensRevokedEmail
} from '../../emails';

describe('the created notice', () => {
    it('says which token, its public id and when it stops working', () => {
        const mail = personalTokenCreatedEmail('en', 'my script', 'pat_abc12345', '1 January 2031');

        expect(mail.template).toBe('personal-tokens.created');
        expect(mail.subject).toBe('A personal token was created on your account');
        expect(mail.data).toMatchObject({
            locale: 'en',
            greeting: 'Hello!',
            body: 'A personal token named "my script" (pat_abc12345) was created on your account. It stops working on 1 January 2031.'
        });
        expect(mail.data.footer).not.toBe('');
    });

    it('is written in the recipient’s language', () => {
        expect(personalTokenCreatedEmail('it', 'x', 'pat_abc12345', 'domani').subject).toBe(
            'È stato creato un token personale sul tuo account'
        );
    });
});

describe('the revoked notice', () => {
    it.each([
        [
            'password-change',
            'You changed your password, so the personal tokens you created were revoked:'
        ],
        [
            'password-reset',
            'Your password was reset, so the personal tokens you created were revoked:'
        ],
        [
            'logout-all',
            'You signed out of every device, so the personal tokens you created were revoked:'
        ],
        [
            'email-change-undo',
            'You reported an email change as not yours, so the personal tokens you created were revoked:'
        ]
    ] as const)('names the %s event and lists the tokens', (reason, body) => {
        const mail = personalTokensRevokedEmail('en', reason, ['a (pat_1)', 'b (pat_2)']);

        expect(mail.template).toBe('personal-tokens.revoked');
        expect(mail.data).toMatchObject({ body, list: 'a (pat_1), b (pat_2)' });
        expect(mail.data.footer).not.toBe('');
    });
});

describe('the revoked-by-staff notice', () => {
    it('names the token and who revoked it', () => {
        const mail = personalTokenRevokedByStaffEmail('en', 'my script (pat_abc12345)', 'carla');

        expect(mail.template).toBe('personal-tokens.revoked-by-staff');
        expect(mail.data).toMatchObject({
            body: 'Your personal token my script (pat_abc12345) was revoked by carla.'
        });
    });
});
