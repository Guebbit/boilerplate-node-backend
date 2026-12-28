/**
 * @module
 * The copy of every email this module sends, resolved into finished strings. Templates only
 * interpolate, never translate — an email renders later in `adapters/email.worker.ts` with no
 * request or locale store to resolve against, so language is an explicit argument: each builder
 * binds its own `t` to the recipient's locale and returns the whole `EmailContent` — template,
 * subject and render context together.
 */

import { supportEmail } from '@infrastructure/adapters/config';
import type { EmailContent } from '@infrastructure/adapters/mailer';
import { getDefaultLocale, longUtcDateTime, translator } from '@infrastructure/i18n';
import { DAY_MS } from '@domain-primitives/time';
import {
    accountExportLink,
    accountFrontendLink,
    accountTermsLink,
    type AccountLinkKind
} from './config';
import { privacyFrontendLink } from '@modules/users';
import type { CallerContext } from '@types';
import { normalizeEmail } from '@infrastructure/persistence/normalize-email';

/**
 * The greeting line of an account mail: the name, or a plain "Hello!" when there is none to print.
 *
 * One place for every template that greets by name, so an empty name is handled once. A name is
 * user-supplied text; {@link greetableName} decides when it may appear.
 *
 * @param t - the translator bound to the recipient's locale
 * @param key - the template's own `...greeting` key (takes a `name`)
 * @param name - the display name, or `''` for none
 */
const greetingFor = (t: ReturnType<typeof translator>, key: string, name: string): string =>
    name === '' ? t('account.email.greeting-anonymous') : t(key, { name });

/**
 * The name an account mail may print for the mailbox it goes to: the account's own `username`
 * ONLY when the mail goes to that account's VERIFIED address, otherwise `''`.
 *
 * `username` is a free display name. A mail to an address nobody has proven — a signup for a
 * stranger's address, a pending new address — would put attacker-chosen text in a stranger's inbox,
 * from the operator's own domain. One rule at the send site, so no template has to remember it.
 *
 * @param user - the account the mail concerns
 * @param address - the address the mail is going to
 * @returns the name to pass to a builder, or `''`
 */
export const greetableName = (
    user: { username: string; email: string; verifiedAt?: Date | null },
    address: string
): string =>
    user.verifiedAt && normalizeEmail(address) === normalizeEmail(user.email) ? user.username : '';

/**
 * The frame every account mail shares: the template and the subject, the page title, the greeting
 * and the footer — all keyed off one template name — around whatever the flow itself says.
 *
 * The `template` is passed whole and as a literal, on purpose: the name is an identifier shared
 * with the twin repository, and the cross-cutting sweeps read it from this source text.
 *
 * @param mail - `template`: the outbox name, `account.<flow>`, which also names the
 *   `account.email.<flow>.*` copy keys; `locale`: the recipient's language; `name`: the display
 *   name for the greeting, or `''` (see {@link greetableName}); `body`: the flow's own copy slots,
 *   from the translator bound to `locale`; `security`: a notice about the account's own security,
 *   whose footer names the support address (`NODE_SUPPORT_EMAIL`)
 */
const accountMail = ({
    template,
    locale,
    name,
    body,
    security = false
}: {
    /**
     * `readonly`: the cross-cutting sweeps read every line that starts `template:` as a published
     * name, and this is a type, not one.
     */
    readonly template: `account.${string}`;
    locale: string;
    name: string;
    body: (t: ReturnType<typeof translator>) => Record<string, unknown>;
    security?: boolean;
}): EmailContent => {
    const t = translator(locale);
    const copy = `account.email.${template.slice('account.'.length)}`;
    const support = security ? supportEmail() : undefined;
    return {
        template,
        subject: t(`${copy}.subject`),
        data: {
            locale,
            pageMetaTitle: t(`${copy}.meta-title`),
            greeting: greetingFor(t, `${copy}.greeting`, name),
            ...body(t),
            footer: support
                ? t('account.email.footer-support', { email: support })
                : t('email.footer')
        }
    };
};

/** The two dates an unconfirmed account's mails tell; equal when it is erased without a lock. */
export interface UnverifiedDeadline {
    lockAt: Date;
    eraseAt: Date;
}

/**
 * Email verification: the email carrying the one-time confirmation link. Shared by both
 * verification tokens (`account/services/verification.ts`) — only `kind` differs, so a
 * signup/re-send link lands on the frontend's verify-email page and an email-change link on its
 * email-change page; the copy makes no claim about which address it is.
 * @param kind - `'verify'` or `'email-change'`, matching the frontend page the token confirms
 * @param deadline - when an unconfirmed account ends; a confirmed account's mail has none
 */
export const verifyRequestEmail = (
    locale: string,
    name: string,
    token: string,
    kind: Extract<AccountLinkKind, 'verify' | 'email-change'> = 'verify',
    deadline?: UnverifiedDeadline
): EmailContent => {
    return accountMail({
        template: 'account.verify-request',
        locale,
        name,
        body: (t) => {
            const copy = 'account.email.verify-request';
            const link = {
                linkLabel: t(`${copy}.link-label`),
                linkUrl: accountFrontendLink(kind, { locale, token })
            };
            if (!deadline)
                return { ...link, intro: t(`${copy}.intro`), ignore: t(`${copy}.ignore`) };

            const { lockAt, eraseAt } = deadline;
            const told = t(`${copy}.${eraseAt > lockAt ? 'deadline' : 'deadline-no-lock'}`, {
                lockDate: longUtcDateTime(locale, lockAt),
                eraseDate: longUtcDateTime(locale, eraseAt)
            });
            return {
                ...link,
                intro: `${t(`${copy}.intro`)} ${told}`,
                ignore: t(`${copy}.ignore-deadline`)
            };
        }
    });
};

/**
 * The reminder `reap:unverified-accounts` sends to an address nobody confirmed: how long is left
 * before the lock, both dates and a new link. It names nobody, since nobody proved the mailbox.
 *
 * @see docs/understand/data-retention-accounts.md#never-confirmed-locked-then-erased
 *
 * @param token - the plaintext verification token, for the link only
 * @param kind - `'email-change'` when the account waits for a new address
 * @param lockAt - when the account is locked
 * @param eraseAt - when it is erased; equal to `lockAt` when there is no lock first
 * @param now - the moment the days left are counted from
 */
export const unverifiedReminderEmail = (
    locale: string,
    token: string,
    kind: Extract<AccountLinkKind, 'verify' | 'email-change'>,
    lockAt: Date,
    eraseAt: Date,
    now: Date
): EmailContent => {
    const days = Math.max(1, Math.round((lockAt.getTime() - now.getTime()) / DAY_MS));
    return accountMail({
        template: 'account.unverified-reminder',
        locale,
        name: '',
        body: (t) => {
            const copy = 'account.email.unverified-reminder';
            return {
                intro: t(`${copy}.${eraseAt > lockAt ? 'intro' : 'intro-no-lock'}`, {
                    /**
                     * `numeric: 'always'`: "in 1 day", never "tomorrow".
                     * https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl/RelativeTimeFormat
                     */
                    when: new Intl.RelativeTimeFormat(locale, { numeric: 'always' }).format(
                        days,
                        'day'
                    ),
                    lockDate: longUtcDateTime(locale, lockAt),
                    eraseDate: longUtcDateTime(locale, eraseAt)
                }),
                linkLabel: t(`${copy}.link-label`),
                linkUrl: accountFrontendLink(kind, { locale, token }),
                ignore: t(`${copy}.ignore`)
            };
        },
        security: true
    });
};

/**
 * Email-change notice: sent to the OLD address the moment a change is REQUESTED, not when it
 * completes — a warning that arrives before a takeover is a warning, one that arrives after is a
 * receipt. Carries the one-time undo link, valid for 7 days and kept through a password change:
 * the one thing the old mailbox can do about a change it did not ask for. An address nobody proved
 * gets no link, so whoever holds that mailbox cannot act on the account through it.
 *
 * @see docs/modules/account.md#proving-an-address
 * @param undoToken - the plaintext `email-change-undo` token, for the link only; absent for an
 *   unproved address
 */
export const emailChangeNoticeEmail = (
    locale: string,
    name: string,
    newEmail: string,
    undoToken?: string
): EmailContent => {
    return accountMail({
        template: 'account.email-change-notice',
        locale,
        name,
        body: (t) =>
            undoToken === undefined
                ? { body: t('account.email.email-change-notice.body-unproven') }
                : {
                      body: t('account.email.email-change-notice.body', { newEmail }),
                      linkLabel: t('account.email.email-change-notice.link-label'),
                      linkUrl: accountFrontendLink('email-undo', { locale, token: undoToken })
                  },
        security: true
    });
};

/** Provider names as a mail prints them: `google, github` reads `Google, Github`. */
const providerNames = (providers: readonly string[]): string =>
    providers.map((provider) => provider.charAt(0).toUpperCase() + provider.slice(1)).join(', ');

/** What an email undo took away and what it left, for {@link emailChangeUndoneEmail}. */
export interface EmailUndoFacts {
    /** The account had a password, and it is gone. */
    passwordCancelled: boolean;

    /** Registry names of the disconnected sign-in providers. */
    providers: readonly string[];

    /** The authenticator app armed since the change was asked for is gone. */
    appRemoved: boolean;

    /** An authenticator app is still armed. */
    appKept: boolean;

    /** Emailed codes are still armed. */
    emailedCodesKept: boolean;

    /** When a deletion the owner can still cancel erases the account, if one is scheduled. */
    purgeAt?: Date;
}

/**
 * Email change undone: sent to the restored address with the link that sets a new password, and
 * one line per thing the undo took away or left. Its own mail, not the reset one: that one says
 * "ignore this if you did not ask", and here ignoring it leaves the account with no password.
 *
 * @see docs/modules/account-proof-and-export.md#undo-reclaims
 * @param token - the plaintext reset token, for the link only
 */
export const emailChangeUndoneEmail = (
    locale: string,
    name: string,
    token: string,
    facts: EmailUndoFacts
): EmailContent => {
    return accountMail({
        template: 'account.email-change-undone',
        locale,
        name,
        body: (t) => {
            const line = (key: string, values: Record<string, string> = {}): string =>
                t(`account.email.email-change-undone.${key}`, values);
            return {
                intro: line('intro'),
                facts: [
                    facts.passwordCancelled && line('password-cancelled'),
                    facts.providers.length > 0 &&
                        line('providers-removed', { providers: providerNames(facts.providers) }),
                    facts.appRemoved && line('app-removed'),
                    facts.appKept && line('app-kept'),
                    // Backup codes a thief was shown stay good until new ones are made.
                    facts.emailedCodesKept &&
                        `${line('emailed-codes-kept')} ${line('new-backup-codes')}`,
                    facts.purgeAt &&
                        line('deletion', { date: longUtcDateTime(locale, facts.purgeAt) })
                ].filter(Boolean),
                linkLabel: line('link-label'),
                linkUrl: accountFrontendLink('reset', { locale, token }),
                expired: line('expired')
            };
        },
        security: true
    });
};

/** Password reset: the email carrying the one-time link. */
export const resetRequestEmail = (locale: string, name: string, token: string): EmailContent => {
    return accountMail({
        template: 'account.reset-request',
        locale,
        name,
        body: (t) => ({
            intro: t('account.email.reset-request.intro'),
            linkLabel: t('account.email.reset-request.link-label'),
            linkUrl: accountFrontendLink('reset', { locale, token }),
            ignore: t('account.email.reset-request.ignore')
        })
    });
};

/**
 * Account setup: an admin created this account with no password, and asked to have the user set
 * one themselves. Same link and token type as {@link resetRequestEmail}, but a longer life, which
 * the mail states — see `password-reset-request.ts`'s `requestAccountSetup`. The recipient did not lose a
 * password, they never had one. It is also the person's first contact from us, so it links the
 * Terms and the privacy notice (GDPR Art. 14(3)(b)); the page it opens asks for the Terms tick.
 */
export const setupRequestEmail = (locale: string, name: string, token: string): EmailContent => {
    return accountMail({
        template: 'account.setup-request',
        locale,
        name,
        body: (t) => ({
            intro: t('account.email.setup-request.intro'),
            linkLabel: t('account.email.setup-request.link-label'),
            linkUrl: accountFrontendLink('setup', { locale, token }),
            expiry: t('account.email.setup-request.expiry'),
            legalIntro: t('account.email.setup-request.legal-intro'),
            termsLabel: t('account.email.setup-request.terms-label'),
            termsUrl: accountTermsLink(locale),
            privacyLabel: t('account.email.setup-request.privacy-label'),
            privacyUrl: privacyFrontendLink(locale),
            ignore: t('account.email.setup-request.ignore')
        })
    });
};

/**
 * Two-factor login code: the six digits themselves, not a link.
 *
 * No `linkUrl` anywhere in it, deliberately — a mail that both carries a code and offers a button
 * teaches the recipient to click one, which is the exact reflex a phishing page needs. The
 * recipient types the code into the tab they already opened.
 *
 * @param locale - the recipient's own language
 * @param name - the display name for the greeting
 * @param code - the delivered code, in the clear; the account stores only its HMAC
 * @param minutes - how long the code lasts, so the copy and the server never disagree
 */
export const twoFactorCodeEmail = (
    locale: string,
    name: string,
    code: string,
    minutes: number
): EmailContent => {
    return accountMail({
        template: 'account.two-factor-code',
        locale,
        name,
        body: (t) => ({
            intro: t('account.email.two-factor-code.intro'),
            code,
            expiry: t('account.email.two-factor-code.expiry', { minutes }),
            ignore: t('account.email.two-factor-code.ignore')
        })
    });
};

/**
 * Step-up code mail: the code an account with no password types to prove it is still the one
 * signed in. Its own template name (the outbox name is an identifier, one per mail) with the
 * second-factor code's layout, and copy that never claims the reader is "signing in".
 *
 * @param code - the delivered code, in the clear; the account stores only its HMAC
 * @param minutes - how long the code lasts, so the copy and the server never disagree
 */
export const reauthCodeEmail = (
    locale: string,
    name: string,
    code: string,
    minutes: number
): EmailContent => {
    return accountMail({
        template: 'account.reauth-code',
        locale,
        name,
        body: (t) => ({
            intro: t('account.email.reauth-code.intro'),
            code,
            expiry: t('account.email.reauth-code.expiry', { minutes }),
            ignore: t('account.email.reauth-code.ignore')
        })
    });
};

/** What happened to the account's second factors, for {@link twoFactorChangedEmail}. */
export type TwoFactorChange = 'enrolled' | 'removed' | 'disabled' | 'codes-regenerated';

/**
 * Two-factor change notice: sent out of band the moment a factor is added or replaced, removed, or
 * 2FA is turned off, or the backup codes are replaced. A change made from a stolen session is otherwise silent — the owner's only
 * warning is this mail (OWASP MFA Cheat Sheet, "Changing MFA Factors"). Carries no link that acts.
 *
 * @param change - `'enrolled'` covers an added and a replaced factor alike
 * @param method - the wire name of the factor concerned; ignored for `'disabled'` and `'codes-regenerated'`
 */
export const twoFactorChangedEmail = (
    locale: string,
    name: string,
    change: TwoFactorChange,
    method: string
): EmailContent => {
    return accountMail({
        template: 'account.two-factor-changed',
        locale,
        name,
        body: (t) => ({
            body: t(`account.email.two-factor-changed.body-${change}`, { method }),
            advice: t('account.email.two-factor-changed.advice')
        }),
        security: true
    });
};

/** Where a backup code was used, for {@link twoFactorBackupCodeUsedEmail}. */
export type BackupCodeUse = 'sign-in' | 'recheck';

/**
 * Backup-code use notice: sent when a backup code signs someone in, or confirms it is them for a
 * guarded action. The codes are the way back into the account, so spending one is worth telling
 * the owner, with how many are left. Not sent for the actions that already mail (regenerating,
 * removing or turning 2FA off). Carries no link that acts.
 *
 * @param remaining - the backup codes left after this one
 * @param use - whether it was a sign-in or a re-check
 */
export const twoFactorBackupCodeUsedEmail = (
    locale: string,
    name: string,
    remaining: number,
    use: BackupCodeUse
): EmailContent => {
    return accountMail({
        template: 'account.two-factor-backup-code-used',
        locale,
        name,
        body: (t) => ({
            body: t(`account.email.two-factor-backup-code-used.body-${use}`, { remaining }),
            advice: t('account.email.two-factor-backup-code-used.advice')
        }),
        security: true
    });
};

/** What happened to the account's sign-in providers, for {@link signInMethodChangedEmail}. */
export type SignInMethodChange = 'linked' | 'unlinked';

/**
 * Sign-in method notice: sent out of band when a provider is connected to an existing account or
 * removed from it. A change made from a stolen session is otherwise silent, and NIST SP 800-63C-4
 * §3.8 says the account holder SHALL be told when a federated identifier is added or removed.
 * Carries no link that acts. Not sent for an account made through a provider: nothing was added to
 * an account somebody already had.
 *
 * @param change - connected or removed
 * @param provider - the registry name (`google`, `github`)
 */
export const signInMethodChangedEmail = (
    locale: string,
    name: string,
    change: SignInMethodChange,
    provider: string
): EmailContent => {
    return accountMail({
        template: 'account.sign-in-method-changed',
        locale,
        name,
        body: (t) => ({
            body: t(`account.email.sign-in-method-changed.body-${change}`, { provider }),
            advice: t('account.email.sign-in-method-changed.advice')
        }),
        security: true
    });
};

/**
 * Two-factor lock notice: sent once, when too many wrong codes lock the account's 2FA checks.
 * Someone is guessing codes; the owner is the one person who can tell whether it was them.
 * Carries no link that acts.
 *
 * @param minutes - how long the lock lasts, so the copy and the server never disagree
 * @param stopped - whether the running total just reached its ceiling, so the app and emailed codes
 *   are off until a backup code works or an email undo leaves no app on
 */
export const twoFactorLockedEmail = (
    locale: string,
    name: string,
    minutes: number,
    stopped = false
): EmailContent => {
    return accountMail({
        template: 'account.two-factor-locked',
        locale,
        name,
        body: (t) => ({
            body: [
                t('account.email.two-factor-locked.body', { minutes }),
                ...(stopped ? [t('account.email.two-factor-locked.stopped')] : [])
            ].join(' '),
            advice: t('account.email.two-factor-locked.advice')
        }),
        security: true
    });
};

/**
 * Password reset: the confirmation, after the password actually changed. Names the sign-in
 * providers still connected to the account: a reset changes the password, not what Google or
 * GitHub can still do, and the owner can only act on a connection they were told about.
 *
 * @param providers - registry names of the linked providers; empty says none are connected
 */
export const resetConfirmEmail = (
    locale: string,
    name: string,
    providers: readonly string[] = []
): EmailContent => {
    return accountMail({
        template: 'account.reset-confirm',
        locale,
        name,
        body: (t) => ({
            body: t('account.email.reset-confirm.body'),
            // Always a sentence: "none connected" is as useful to the owner as the list.
            providers:
                providers.length > 0
                    ? t('account.email.reset-confirm.providers', {
                          providers: providerNames(providers)
                      })
                    : t('account.email.reset-confirm.providers-none'),
            advice: t('account.email.reset-confirm.advice')
        }),
        security: true
    });
};

/**
 * Password-change notice: sent out of band after a signed-in password change, the one change a
 * stolen session can make with the current password in hand. A reset keeps its own
 * {@link resetConfirmEmail}. Carries no link that acts and no timestamp: the advice points at the
 * sign-in page's own "Forgot password", which signs every device out and revokes API keys and
 * personal tokens (NIST SP 800-63B-4 §4.6, ASVS 5.0 6.3.7).
 */
export const passwordChangedEmail = (locale: string, name: string): EmailContent => {
    return accountMail({
        template: 'account.password-changed',
        locale,
        name,
        body: (t) => ({
            body: t('account.email.password-changed.body'),
            advice: t('account.email.password-changed.advice')
        }),
        security: true
    });
};

/**
 * Account deletion scheduled: the account is locked, the date it is erased on, and the link that
 * cancels it. A security notice (a hijacked session could have asked for this), so it points at the
 * restore-then-change-password path.
 *
 * @param locale - the recipient's language
 * @param name - the display name, or `''` (see {@link greetableName})
 * @param token - the plaintext `account-restore` token, for the link only
 * @param purgeAt - when the erasure falls due
 */
export const deletionScheduledEmail = (
    locale: string,
    name: string,
    token: string,
    purgeAt: Date
): EmailContent => {
    return accountMail({
        template: 'account.deletion-scheduled',
        locale,
        name,
        body: (t) => ({
            intro: t('account.email.deletion-scheduled.intro', {
                date: longUtcDateTime(locale, purgeAt)
            }),
            linkLabel: t('account.email.deletion-scheduled.link-label'),
            linkUrl: accountFrontendLink('restore', { locale, token }),
            ignore: t('account.email.deletion-scheduled.ignore')
        }),
        security: true
    });
};

/**
 * Account restored: the deletion was canceled. The staff variant adds one line, so an owner who
 * never asked staff for this knows to delete the account again.
 *
 * @param byStaff - whether staff, not the owner, canceled the deletion
 */
export const accountRestoredEmail = (
    locale: string,
    name: string,
    byStaff: boolean
): EmailContent => {
    return accountMail({
        template: 'account.restored',
        locale,
        name,
        body: (t) => ({
            body: t('account.email.restored.body'),
            // Always a string: the template prints it only when it is not empty.
            staffNote: byStaff ? t('account.email.restored.staff-note') : ''
        }),
        security: true
    });
};

/** Account deleted: the goodbye, sent after the row is gone. */
export const accountDeletedEmail = (locale: string, name: string): EmailContent => {
    return accountMail({
        template: 'account.deleted',
        locale,
        name,
        body: (t) => ({
            body: t('account.email.deleted.body'),
            farewell: t('account.email.deleted.farewell')
        })
    });
};

/**
 * Inactivity, stage one: `reap:inactive-accounts` warning that the
 * account will be deactivated, then erased, unless the owner signs back in.
 */
export const inactivityWarningEmail = (
    locale: string,
    name: string,
    graceDays: number
): EmailContent => {
    return accountMail({
        template: 'account.inactivity-warning',
        locale,
        name,
        body: (t) => ({
            body: t('account.email.inactivity-warning.body', { days: graceDays })
        })
    });
};

/**
 * Data export failed: the notice that the build did not finish, so nobody waits for a link that
 * will never come. No link and no data: the way forward is to ask again from the profile.
 *
 * @param locale - the recipient's language
 * @param name - the display name, or `''` (see {@link greetableName})
 */
export const exportFailedEmail = (locale: string, name: string): EmailContent => {
    return accountMail({
        template: 'account.export-failed',
        locale,
        name,
        body: (t) => ({
            body: t('account.email.export-failed.body'),
            ignore: t('account.email.export-failed.ignore')
        })
    });
};

/**
 * Data export ready: the mail carrying the LINK to the file, never the data. The link opens a
 * page that needs a signed-in session, so a forwarded mail hands nobody the file.
 *
 * @param locale - the recipient's language
 * @param name - the display name, or `''` (see {@link greetableName})
 * @param days - how long the file is kept, for the "works until" sentence
 */
export const exportReadyEmail = (locale: string, name: string, days: number): EmailContent => {
    return accountMail({
        template: 'account.export-ready',
        locale,
        name,
        body: (t) => ({
            intro: t('account.email.export-ready.intro'),
            linkLabel: t('account.email.export-ready.link-label'),
            linkUrl: accountExportLink(locale),
            expiry: t('account.email.export-ready.expiry', { days }),
            ignore: t('account.email.export-ready.ignore')
        })
    });
};

/**
 * The recipient's OWN language, ahead of the request's — an account mail is read later, often on
 * another device, so `Accept-Language` says little about who it is for. `context` is the fallback
 * only when the account itself carries no locale, and is itself optional: a mail sent outside a
 * request (an admin-created account's setup link) has none to fall back to.
 * @param locale - the account's own locale, when it has one
 * @param context - the caller context whose locale is the fallback
 */
export const recipientLocale = (locale: string | undefined, context?: CallerContext): string =>
    locale ?? context?.locale ?? getDefaultLocale();
