/**
 * @module
 * The copy of every email this module sends, resolved into finished strings — same rule as
 * `@modules/account/emails`: language is an argument, the output is finished text, a template
 * only interpolates. Four mails: to the person who just minted a credential; to them when their
 * credentials were revoked because the account may be compromised; to the people who manage keys
 * when a key's owner left or lost rights (`replace`); and when one of them revoked a key
 * (`revoked-by-manager`).
 */

import type { EmailContent } from '@infrastructure/adapters/mailer';
import { translator } from '@infrastructure/i18n';
import type { SessionsRevokedReason } from '@modules/account';

/**
 * Why a person's keys were revoked wholesale: their sessions were ended by something that means
 * "I may be compromised". A password change is not one: the key acts as itself, with fixed rights.
 */
export type KeysRevokedReason = Exclude<SessionsRevokedReason, 'password-change'>;

/** Why the people who manage keys are asked to replace one: what happened to the account that created it. */
export type KeysReplaceReason =
    | 'owner-demoted'
    | 'owner-banned'
    | 'owner-deletion-requested'
    | 'owner-removed'
    | 'owner-compromised'
    | 'owner-erased'
    | 'owner-erased-banned';

/**
 * Sent to the minter the moment a credential is created: a stolen session that mints a key is
 * otherwise silent, and the key outlives the session. Carries no secret and no link that acts.
 *
 * @param locale - the recipient's own locale
 * @param keyName - the caller-chosen label
 * @param credential - the credential's public display id, never the secret
 * @param expires - the expiry, already formatted for the reader
 */
export const apiKeyMintedEmail = (
    locale: string,
    keyName: string,
    credential: string,
    expires: string
): EmailContent => {
    const t = translator(locale);
    return {
        template: 'api-keys.minted',
        subject: t('api-keys.email-minted.subject'),
        data: {
            locale,
            pageMetaTitle: t('api-keys.email-minted.meta-title'),
            greeting: t('api-keys.email-minted.greeting'),
            body: t('api-keys.email-minted.body', { name: keyName, credential, expires }),
            advice: t('api-keys.email-minted.advice'),
            footer: t('email.footer')
        }
    };
};

/**
 * Sent when the account's credentials were revoked wholesale, listing each so the owner knows what
 * stopped working.
 *
 * @param locale - the recipient's own locale
 * @param reason - which event triggered it
 * @param credentials - one line per revoked credential: label and public display id
 */
export const apiKeysRevokedEmail = (
    locale: string,
    reason: KeysRevokedReason,
    credentials: readonly string[]
): EmailContent => {
    const t = translator(locale);
    return {
        template: 'api-keys.revoked',
        subject: t('api-keys.email-revoked.subject'),
        data: {
            locale,
            pageMetaTitle: t('api-keys.email-revoked.meta-title'),
            greeting: t('api-keys.email-revoked.greeting'),
            body: t(`api-keys.email-revoked.body-${reason}`),
            list: credentials.join(', '),
            advice: t('api-keys.email-revoked.advice'),
            footer: t('email.footer')
        }
    };
};

/**
 * Sent to the people who manage keys when the account behind a key left, lost rights or was
 * compromised: the key is theirs to replace. Names the key, never the person.
 *
 * @param locale - the recipient's own locale
 * @param reason - what happened to the owner
 * @param key - the key's label and public display id
 */
export const apiKeyReplaceEmail = (
    locale: string,
    reason: KeysReplaceReason,
    key: string
): EmailContent => {
    const t = translator(locale);
    return {
        template: 'api-keys.replace',
        subject: t('api-keys.email-replace.subject'),
        data: {
            locale,
            pageMetaTitle: t('api-keys.email-replace.meta-title'),
            greeting: t('api-keys.email-replace.greeting'),
            body: t(`api-keys.email-replace.body-${reason}`, { key }),
            advice: t('api-keys.email-replace.advice'),
            footer: t('email.footer')
        }
    };
};

/**
 * Sent to a key's owner and the other people who manage keys when one of them revokes it.
 *
 * @param locale - the recipient's own locale
 * @param key - the key's label and public display id
 * @param revoker - the username of whoever revoked it
 */
export const apiKeyRevokedByManagerEmail = (
    locale: string,
    key: string,
    revoker: string
): EmailContent => {
    const t = translator(locale);
    return {
        template: 'api-keys.revoked-by-manager',
        subject: t('api-keys.email-revoked-by-manager.subject'),
        data: {
            locale,
            pageMetaTitle: t('api-keys.email-revoked-by-manager.meta-title'),
            greeting: t('api-keys.email-revoked-by-manager.greeting'),
            body: t('api-keys.email-revoked-by-manager.body', { key, revoker }),
            advice: t('api-keys.email-revoked-by-manager.advice'),
            footer: t('email.footer')
        }
    };
};
