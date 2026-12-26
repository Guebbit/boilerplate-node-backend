/**
 * @module
 * The copy of every email this module sends, resolved into finished strings — same rule as
 * `@modules/account/emails`: language is an argument, the output is finished text, a template
 * only interpolates. Three mails, all to the token's owner: a token was created; their tokens were
 * revoked wholesale (with the list and the reason); and staff revoked one (naming who).
 * Revoking your own token sends none. Each links to the owner's tokens page.
 *
 * @see docs/modules/personal-tokens.md#mails
 */

import type { EmailContent } from '@infrastructure/adapters/mailer';
import { translator } from '@infrastructure/i18n';
import type { SessionsRevokedReason } from '@modules/account';
import { personalTokensLink } from './config';

/** Why a person's tokens were revoked wholesale: their sessions were ended. */
export type TokensRevokedReason = SessionsRevokedReason;

/**
 * Sent to the owner the moment a token is created: a stolen session that makes one is otherwise
 * silent, and the token outlives the session. Carries no secret; its link opens a page and does
 * nothing by itself.
 *
 * @param locale - the recipient's own locale
 * @param tokenName - the caller-chosen label
 * @param credential - the token's public display id, never the secret
 * @param expires - the expiry, already formatted for the reader
 */
export const personalTokenCreatedEmail = (
    locale: string,
    tokenName: string,
    credential: string,
    expires: string
): EmailContent => {
    const t = translator(locale);
    return {
        template: 'personal-tokens.created',
        subject: t('personal-tokens.email-created.subject'),
        data: {
            locale,
            pageMetaTitle: t('personal-tokens.email-created.meta-title'),
            greeting: t('personal-tokens.email-created.greeting'),
            body: t('personal-tokens.email-created.body', {
                name: tokenName,
                credential,
                expires
            }),
            advice: t('personal-tokens.email-created.advice'),
            linkUrl: personalTokensLink(locale),
            linkLabel: t('personal-tokens.email-link-label'),
            footer: t('email.footer')
        }
    };
};

/**
 * Sent when the owner's tokens were revoked wholesale, listing each so they know what stopped working.
 *
 * @param locale - the recipient's own locale
 * @param reason - which event ended their sessions
 * @param tokens - one entry per revoked token: label and public display id
 */
export const personalTokensRevokedEmail = (
    locale: string,
    reason: TokensRevokedReason,
    tokens: readonly string[]
): EmailContent => {
    const t = translator(locale);
    return {
        template: 'personal-tokens.revoked',
        subject: t('personal-tokens.email-revoked.subject'),
        data: {
            locale,
            pageMetaTitle: t('personal-tokens.email-revoked.meta-title'),
            greeting: t('personal-tokens.email-revoked.greeting'),
            body: t(`personal-tokens.email-revoked.body-${reason}`),
            list: tokens.join(', '),
            advice: t('personal-tokens.email-revoked.advice'),
            linkUrl: personalTokensLink(locale),
            linkLabel: t('personal-tokens.email-link-label'),
            footer: t('email.footer')
        }
    };
};

/**
 * Sent to the owner when staff revoke their token.
 *
 * @param locale - the recipient's own locale
 * @param token - the token's label and public display id
 * @param revoker - the username of whoever revoked it
 */
export const personalTokenRevokedByStaffEmail = (
    locale: string,
    token: string,
    revoker: string
): EmailContent => {
    const t = translator(locale);
    return {
        template: 'personal-tokens.revoked-by-staff',
        subject: t('personal-tokens.email-revoked-by-staff.subject'),
        data: {
            locale,
            pageMetaTitle: t('personal-tokens.email-revoked-by-staff.meta-title'),
            greeting: t('personal-tokens.email-revoked-by-staff.greeting'),
            body: t('personal-tokens.email-revoked-by-staff.body', { token, revoker }),
            advice: t('personal-tokens.email-revoked-by-staff.advice'),
            linkUrl: personalTokensLink(locale),
            linkLabel: t('personal-tokens.email-link-label'),
            footer: t('email.footer')
        }
    };
};
