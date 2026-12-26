/**
 * @module
 * The four notices this module mails: every part of the content is present, in the recipient's
 * language, and each notice names the event that caused it.
 */

import { translator } from '@infrastructure/i18n';
import {
    apiKeyMintedEmail,
    apiKeyReplaceEmail,
    apiKeyRevokedByManagerEmail,
    apiKeysRevokedEmail,
    type KeysReplaceReason
} from '../../emails';

describe('the minted notice', () => {
    it('says which key, its public id and when it stops working', () => {
        const mail = apiKeyMintedEmail('en', 'partner', 'abc123', '1 January 2031');

        expect(mail.template).toBe('api-keys.minted');
        expect(mail.subject).toBe('An API key was created on your account');
        expect(mail.data).toMatchObject({
            locale: 'en',
            pageMetaTitle: 'API key created',
            greeting: 'Hello!',
            body: 'An API key named "partner" (abc123) was created on your account. It stops working on 1 January 2031.',
            advice: 'If this was not you, sign out, then reset your password with "Forgot password" on the sign-in page. A reset signs every device out and revokes your API keys and personal tokens. If you sign in with Google or GitHub, secure that account too.'
        });
        expect(mail.data.footer).toEqual(expect.any(String));
        expect(mail.data.footer).not.toBe('');
    });

    it('gives the same advice in Italian', () => {
        const mail = apiKeyMintedEmail('it', 'partner', 'abc123', '1 gennaio 2031');

        expect(mail.data.advice).toBe(
            'Se non sei stato tu, esci dall\'account, poi reimposta la password con "Password dimenticata" nella pagina di accesso. Una reimpostazione disconnette tutti i dispositivi e revoca le tue chiavi API e i tuoi token personali. Se accedi con Google o GitHub, metti al sicuro anche quell\'account.'
        );
    });
});

describe('the revoked notice', () => {
    it.each([
        ['logout-all', 'You signed out of every device, so the API keys you created were revoked:'],
        ['password-reset', 'Your password was reset, so the API keys you created were revoked:'],
        [
            'email-change-undo',
            'You reported an email change as not yours, so the API keys you created were revoked:'
        ]
    ] as const)('names the %s event and lists the keys', (reason, body) => {
        const mail = apiKeysRevokedEmail('en', reason, ['a (1)', 'b (2)']);

        expect(mail.template).toBe('api-keys.revoked');
        expect(mail.subject).toBe('Your API keys were revoked');
        expect(mail.data).toMatchObject({
            locale: 'en',
            pageMetaTitle: 'API keys revoked',
            greeting: 'Hello!',
            body,
            list: 'a (1), b (2)',
            advice: 'Create new keys once you are sure the account is yours.'
        });
        expect(mail.data.footer).not.toBe('');
    });
});

describe('the replace notice', () => {
    const reasons: KeysReplaceReason[] = [
        'owner-demoted',
        'owner-banned',
        'owner-deletion-requested',
        'owner-removed',
        'owner-compromised',
        'owner-erased',
        'owner-erased-banned'
    ];

    it.each(['en', 'it'])('has a text for every reason in %s, naming the key', (locale) => {
        for (const reason of reasons) {
            const mail = apiKeyReplaceEmail(locale, reason, 'program (sk_abc123)');

            expect(mail.template).toBe('api-keys.replace');
            expect(String(mail.data.body)).toContain('program (sk_abc123)');
            expect(mail.data.advice).not.toBe('api-keys.email-replace.advice');
            expect(mail.subject).not.toBe('api-keys.email-replace.subject');
        }
    });

    it('says how to replace the key', () => {
        const mail = apiKeyReplaceEmail('en', 'owner-demoted', 'program (sk_abc123)');

        expect(mail.data.advice).toBe(
            'To replace it, create a new key with only what it needs, put it in the program that uses this one, then revoke this one.'
        );
    });
});

describe('the revoked-by-manager notice', () => {
    it.each(['en', 'it'])('names the key and who revoked it in %s', (locale) => {
        const mail = apiKeyRevokedByManagerEmail(locale, 'program (sk_abc123)', 'ada');
        const t = translator(locale);

        expect(mail.template).toBe('api-keys.revoked-by-manager');
        expect(mail.subject).toBe(t('api-keys.email-revoked-by-manager.subject'));
        expect(mail.data.body).toBe(
            t('api-keys.email-revoked-by-manager.body', {
                key: 'program (sk_abc123)',
                revoker: 'ada'
            })
        );
        expect(String(mail.data.body)).toContain('ada');
        expect(mail.data.advice).not.toBe('api-keys.email-revoked-by-manager.advice');
    });
});
