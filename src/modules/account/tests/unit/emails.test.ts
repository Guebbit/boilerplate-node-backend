/**
 * @module
 * The account emails — four that carry a link, two that confirm something happened. These
 * builders look like data and fail like code: a wrong `template` renders someone else's email, a
 * wrong `linkUrl` 404s the link, a swapped token hands a reset to the wrong flow — none of which
 * throws. So these assert the built content itself, including that interpolation ran.
 */

import ejs from 'ejs';
import {
    verifyRequestEmail,
    resetRequestEmail,
    setupRequestEmail,
    resetConfirmEmail,
    passwordChangedEmail,
    emailChangeNoticeEmail,
    deletionScheduledEmail,
    accountRestoredEmail,
    accountDeletedEmail,
    signInMethodChangedEmail,
    twoFactorChangedEmail,
    twoFactorBackupCodeUsedEmail,
    twoFactorCodeEmail,
    twoFactorLockedEmail,
    exportFailedEmail,
    exportReadyEmail,
    greetableName,
    emailChangeUndoneEmail,
    unverifiedReminderEmail,
    type EmailUndoFacts
} from '@modules/account/emails';
import { accountExportLink, accountFrontendLink, accountTermsLink } from '@modules/account/config';
import { privacyFrontendLink } from '@modules/users';
import { registerTemplateDirectories, templateFile } from '@infrastructure/adapters/mailer';
import { enabledModuleDirectories } from '../../../../modules';
import { setEnvironment } from '@tests/environment';

// The collection `app.ts` builds at boot, for the case that renders a mail.
registerTemplateDirectories(enabledModuleDirectories('templates'));

/** The recipient name the templates are rendered with. */
const NAME = 'Ada Lovelace';

/** A fixed token the link in the mail is built from. */
const TOKEN = 'a1b2c3d4e5f6';

/** When the erasure falls due, in the scheduled-deletion mail. */
const PURGE_AT = new Date('2026-11-05T00:00:00Z');

/** {@link deletionScheduledEmail} with the due date pinned, shaped like the other link builders. */
const scheduledWithDate = (locale: string, name: string, token: string) =>
    deletionScheduledEmail(locale, name, token, PURGE_AT);

/** {@link accountRestoredEmail} for the staff variant, whose every slot is filled. */
const restoredByStaff = (locale: string, name: string) => accountRestoredEmail(locale, name, true);

/**
 * The four that exist to deliver a link, paired with the `accountFrontendLink` kind each must
 * delegate to. `setupRequestEmail` has its own `setup` kind: it spends the same `password`-type
 * token at `POST /account/password/reset/confirm`, but from the page that asks for the Terms tick
 * (see `password-reset-request.ts`'s `requestAccountSetup`).
 */
const LINK_EMAILS = [
    ['verifyRequestEmail', verifyRequestEmail, 'account.verify-request', 'verify'],
    ['resetRequestEmail', resetRequestEmail, 'account.reset-request', 'reset'],
    ['setupRequestEmail', setupRequestEmail, 'account.setup-request', 'setup'],
    ['deletionScheduledEmail', scheduledWithDate, 'account.deletion-scheduled', 'restore']
] as const;

/** The ones that report something that happened and carry no link. */
const CONFIRM_EMAILS = [
    ['resetConfirmEmail', resetConfirmEmail, 'account.reset-confirm'],
    ['accountDeletedEmail', accountDeletedEmail, 'account.deleted'],
    ['accountRestoredEmail', restoredByStaff, 'account.restored'],
    ['exportFailedEmail', exportFailedEmail, 'account.export-failed']
] as const;

/** Every string slot in a built email, with the locale and the empty meta-links excluded. */
const copySlots = (content: { subject: string; data: Record<string, unknown> }) =>
    Object.entries({ subject: content.subject, ...content.data })
        .filter(([key]) => key !== 'locale' && key !== 'linkUrl')
        .map(([key, value]) => [key, value] as const);

describe('account emails — the template each one names', () => {
    it.each(LINK_EMAILS)('%s renders %s', (_name, build, template) => {
        expect(build('en', NAME, TOKEN).template).toBe(template);
    });

    it.each(CONFIRM_EMAILS)('%s renders %s', (_name, build, template) => {
        expect(build('en', NAME).template).toBe(template);
    });

    it('gives every email a distinct template', () => {
        /**
         * Six templates, six emails. A copy-paste that leaves two builders pointing at the same
         * template sends the wrong copy for one whole flow, and every individual assertion above
         * would still pass if the pair agreed with each other.
         */
        const templates = [
            ...LINK_EMAILS.map(([, build]) => build('en', NAME, TOKEN).template),
            ...CONFIRM_EMAILS.map(([, build]) => build('en', NAME).template)
        ];

        expect(new Set(templates).size).toBe(templates.length);
    });
});

describe('account emails — the action links', () => {
    it.each(LINK_EMAILS)(
        '%s delegates to accountFrontendLink(%s, …)',
        (_name, build, _template, kind) => {
            const { data } = build('en', NAME, TOKEN);

            /**
             * The whole link, not just the token: `accountFrontendLink`/`frontendLink` are covered
             * by their own unit suites (`src/modules/account/tests/unit/config.test.ts`,
             * `tests/unit/infrastructure/http/frontend-link.test.ts`) — what this builder owns is
             * picking the right KIND and passing the recipient's own locale and token through
             * unchanged, never a swapped or hard-coded one.
             */
            expect(data.linkUrl).toBe(accountFrontendLink(kind, { locale: 'en', token: TOKEN }));
        }
    );

    it('sends each token to its own kind, never another flow"s', () => {
        /**
         * The consequence worth naming: a reset token delivered on the restore page, or the other
         * way round, is an account action performed by someone who asked for a different one.
         */
        const verify = verifyRequestEmail('en', NAME, TOKEN).data.linkUrl as string;
        const reset = resetRequestEmail('en', NAME, TOKEN).data.linkUrl as string;
        const remove = scheduledWithDate('en', NAME, TOKEN).data.linkUrl as string;

        expect(new Set([verify, reset, remove]).size).toBe(3);
    });

    it('links the Terms and the privacy notice in the setup mail, the first contact from us', () => {
        const { data } = setupRequestEmail('it', NAME, TOKEN);

        expect(data.termsUrl).toBe(accountTermsLink('it'));
        expect(data.privacyUrl).toBe(privacyFrontendLink('it'));
        expect(new URL(data.termsUrl as string).pathname).toBe('/it/terms');
        expect(new URL(data.privacyUrl as string).pathname).toBe('/it/privacy');
    });

    it.each([
        [
            'en',
            'This link works for 7 days. After that, use "Forgot password" on the sign-in page.'
        ],
        [
            'it',
            'Questo link funziona per 7 giorni. Dopo, usa "Password dimenticata" nella pagina di accesso.'
        ]
    ])('says in the %s setup mail how long its link works and what to do then', (locale, line) => {
        const { data } = setupRequestEmail(locale, NAME, TOKEN);

        expect(data.expiry).toBe(line);
        // Rendered too: the line reaches the reader only while the template prints it.
        return expect(
            ejs.renderFile(templateFile('account.setup-request'), data, { root: process.cwd() })
        ).resolves.toContain(ejs.escapeXML(line));
    });

    it('carries the recipient"s own locale into the link, not just the copy', () => {
        const english = verifyRequestEmail('en', NAME, TOKEN).data.linkUrl as string;
        const italian = verifyRequestEmail('it', NAME, TOKEN).data.linkUrl as string;

        expect(new URL(english).pathname.startsWith('/en/')).toBe(true);
        expect(new URL(italian).pathname.startsWith('/it/')).toBe(true);
    });
});

describe('account emails — the copy', () => {
    it.each(LINK_EMAILS)('%s resolves every slot to real copy', (_name, build) => {
        for (const [key, value] of copySlots(build('en', NAME, TOKEN))) {
            /**
             * Non-empty, and not the key echoed back — i18next returns the key itself when it
             * cannot find a translation, which renders in the inbox as
             * `account.email.verify-request.intro`.
             */
            expect(typeof value).toBe('string');
            expect(value).not.toBe('');
            expect(value).not.toMatch(/^account\.email\./);
            expect(key).toBeTruthy();
        }
    });

    it.each(CONFIRM_EMAILS)('%s resolves every slot to real copy', (_name, build) => {
        for (const [, value] of copySlots(build('en', NAME))) {
            expect(typeof value).toBe('string');
            expect(value).not.toBe('');
            expect(value).not.toMatch(/^account\.email\./);
        }
    });

    it('interpolates the recipient"s name rather than dropping it', () => {
        /**
         * The `{ name }` argument. Without it the greeting still resolves to real copy and still
         * passes every "is it non-empty" check — it just greets nobody, or renders `{{name}}`.
         */
        const greeting = verifyRequestEmail('en', NAME, TOKEN).data.greeting as string;
        const confirmGreeting = resetConfirmEmail('en', NAME).data.greeting as string;

        expect(greeting).toContain(NAME);
        expect(confirmGreeting).toContain(NAME);
        expect(greeting).not.toContain('{{');
    });

    it('carries the locale through to the template, and translates by it', () => {
        /**
         * `locale` in `data` is what the renderer sets `<html lang>` from; the copy differing is
         * what proves the locale reached `translator()` as well as the payload.
         */
        const english = verifyRequestEmail('en', NAME, TOKEN);
        const italian = verifyRequestEmail('it', NAME, TOKEN);

        expect(english.data.locale).toBe('en');
        expect(italian.data.locale).toBe('it');
        expect(italian.subject).not.toBe(english.subject);
    });

    it('shares one footer across every account email, bar the security notices that name support', () => {
        /**
         * `email.footer` is a shared key deliberately: six footers that drift are six places to
         * update when the company address changes.
         */
        const footers = [
            ...LINK_EMAILS.map(([, build]) => build('en', NAME, TOKEN).data.footer),
            ...CONFIRM_EMAILS.map(([, build]) => build('en', NAME).data.footer)
        ];

        const plain = footers.filter(
            (footer) => !String(footer).includes(String(process.env.NODE_SUPPORT_EMAIL))
        );

        expect(new Set(plain).size).toBe(1);
        expect(plain[0]).not.toBe('');
    });
});

describe('account emails — the scheduled-deletion moment', () => {
    it("names the date, the time and UTC in the reader's language", () => {
        expect(scheduledWithDate('en', NAME, TOKEN).data.intro).toMatch(
            /November 5, 2026 at 00:00 UTC/
        );
        expect(scheduledWithDate('it', NAME, TOKEN).data.intro).toMatch(
            /5 novembre 2026 alle ore 00:00 UTC/
        );
    });

    it('prints the time of day when the erasure is not at midnight', () => {
        const mail = deletionScheduledEmail('en', NAME, TOKEN, new Date('2026-11-05T10:37:00Z'));

        expect(mail.data.intro).toMatch(/November 5, 2026 at 10:37 UTC/);
    });
});

describe('account emails — the data export link', () => {
    it('renders its own template', () => {
        expect(exportReadyEmail('en', NAME, 7).template).toBe('account.export-ready');
    });

    it('links to the frontend page for that export, in the recipient’s language', () => {
        const { data } = exportReadyEmail('it', NAME, 7);

        expect(data.linkUrl).toBe(accountExportLink('it'));
        expect(new URL(data.linkUrl as string).pathname).toBe('/it/account-export');
    });

    it('says how many days the file is kept', () => {
        expect(exportReadyEmail('en', NAME, 7).data.expiry).toContain('7');
    });

    it('greets by name when it has one and plainly when it has not', () => {
        expect(exportReadyEmail('en', NAME, 7).data.greeting).toContain(NAME);
        expect(exportReadyEmail('en', '', 7).data.greeting).toBe('Hello!');
    });

    it.each(['en', 'it'])('resolves every slot to real copy in %s', (locale) => {
        for (const [, value] of copySlots(exportReadyEmail(locale, NAME, 7))) {
            expect(typeof value).toBe('string');
            expect(value).not.toBe('');
            expect(value).not.toMatch(/^account\.email\./);
        }
    });
});

/** The undo mail with nothing taken away and nothing left armed. */
const NOTHING: EmailUndoFacts = {
    passwordCancelled: false,
    providers: [],
    appRemoved: false,
    appKept: false,
    emailedCodesKept: false
};

/** The lines of an undo mail for these facts. */
const linesOf = (locale: string, facts: Partial<EmailUndoFacts>): string[] =>
    emailChangeUndoneEmail(locale, NAME, TOKEN, { ...NOTHING, ...facts }).data.facts as string[];

describe('account emails — the undone email change', () => {
    it('carries the reset link, and no line at all when the undo took and left nothing', () => {
        const mail = emailChangeUndoneEmail('en', NAME, TOKEN, NOTHING);

        expect(mail.template).toBe('account.email-change-undone');
        expect(mail.data.linkUrl).toBe(
            accountFrontendLink('reset', { locale: 'en', token: TOKEN })
        );
        expect(mail.data.facts).toEqual([]);
    });

    it.each(['en', 'it'])('says each fact on its own line, in real copy, in %s', (locale) => {
        const lines = linesOf(locale, {
            passwordCancelled: true,
            providers: ['google', 'github'],
            appRemoved: true,
            appKept: true,
            emailedCodesKept: true,
            purgeAt: PURGE_AT
        });

        expect(lines).toHaveLength(6);
        for (const line of lines) expect(line).not.toMatch(/account\.email\.|\{\{/);
        expect(lines[1]).toContain('Google, Github');
    });

    it.each([
        ['en', 'Make new backup codes'],
        ['it', 'Crea nuovi codici di backup']
    ])('asks for new backup codes whenever emailed codes stay on, in %s', (locale, asked) => {
        const lines = linesOf(locale, { emailedCodesKept: true });

        expect(lines).toHaveLength(1);
        expect(lines[0]).toContain(asked);
    });
});

describe('account emails — the two-factor lock notice', () => {
    it('renders its own template, in real copy in both shipped languages, naming the minutes', () => {
        expect(twoFactorLockedEmail('en', NAME, 15).template).toBe('account.two-factor-locked');

        for (const locale of ['en', 'it']) {
            const { data, subject } = twoFactorLockedEmail(locale, NAME, 15);

            for (const value of [subject, data.greeting, data.body, data.advice]) {
                expect(typeof value).toBe('string');
                expect(value).not.toBe('');
                expect(value).not.toMatch(/^account\.email\./);
                expect(value).not.toContain('{{');
            }
            expect(data.greeting).toContain(NAME);
            expect(data.body).toContain('15');
        }
    });
});

describe('account emails — the two-factor lock notice at the stop', () => {
    it('adds the stop line only when the running total reached its ceiling', () => {
        for (const locale of ['en', 'it']) {
            const plain = twoFactorLockedEmail(locale, NAME, 30);
            const stopped = twoFactorLockedEmail(locale, NAME, 30, true);

            expect(plain.data.body).toContain('30');
            expect(stopped.data.body).toContain(plain.data.body);
            expect(stopped.data.body).not.toBe(plain.data.body);
            expect(stopped.data.body).not.toMatch(/account\.email\.|\{\{/);
        }
    });

    it('tells the owner a password reset ends the wait, never the count', () => {
        expect(twoFactorLockedEmail('en', NAME, 15).data.advice).toContain('ends this wait');
    });
});

describe('account emails — the two-factor code mail', () => {
    it('is neutral: it never says the reader is signing in', () => {
        for (const locale of ['en', 'it']) {
            const { data } = twoFactorCodeEmail(locale, NAME, '123456', 10);

            expect(data.code).toBe('123456');
            expect(data.intro).not.toMatch(/sign|access/i);
            expect(data.ignore).not.toMatch(/signing in|accesso/i);
        }
    });
});

describe('account emails — the backup-code use notice', () => {
    it('renders its own template, naming how many codes are left, in both shipped languages', () => {
        expect(twoFactorBackupCodeUsedEmail('en', NAME, 7, 'sign-in').template).toBe(
            'account.two-factor-backup-code-used'
        );

        for (const locale of ['en', 'it']) {
            for (const use of ['sign-in', 'recheck'] as const) {
                const { data, subject } = twoFactorBackupCodeUsedEmail(locale, NAME, 7, use);

                for (const value of [subject, data.greeting, data.body, data.advice]) {
                    expect(typeof value).toBe('string');
                    expect(value).not.toMatch(/^account\.email\.|\{\{/);
                }
                expect(data.body).toContain('7');
            }
        }
    });

    it('says what the code was used for', () => {
        const signIn = twoFactorBackupCodeUsedEmail('en', NAME, 7, 'sign-in').data.body;
        const recheck = twoFactorBackupCodeUsedEmail('en', NAME, 7, 'recheck').data.body;

        expect(signIn).not.toBe(recheck);
    });
});

describe('account emails — the two-factor change notice', () => {
    it('renders its own template, distinct from every other', () => {
        expect(twoFactorChangedEmail('en', NAME, 'enrolled', 'email').template).toBe(
            'account.two-factor-changed'
        );
    });

    it.each(['enrolled', 'removed', 'disabled', 'codes-regenerated'] as const)(
        'says %s in real copy, in both shipped languages, with the name and no raw keys',
        (change) => {
            for (const locale of ['en', 'it']) {
                const { data, subject } = twoFactorChangedEmail(locale, NAME, change, 'email');

                for (const value of [subject, data.greeting, data.body, data.advice]) {
                    expect(typeof value).toBe('string');
                    expect(value).not.toBe('');
                    expect(value).not.toMatch(/^account\.email\./);
                    expect(value).not.toContain('{{');
                }
                expect(data.greeting).toContain(NAME);
            }
        }
    );

    it('names the factor for an add and a removal, and a different sentence for each change', () => {
        const bodies = (['enrolled', 'removed', 'disabled', 'codes-regenerated'] as const).map(
            (change) => twoFactorChangedEmail('en', NAME, change, 'totp').data.body as string
        );

        expect(bodies[0]).toContain('totp');
        expect(bodies[1]).toContain('totp');
        expect(new Set(bodies).size).toBe(4);
    });
});

describe('account emails — the name in a greeting', () => {
    const everyBuilder = [
        ...LINK_EMAILS.map(
            ([name, build]) => [name, (n: string) => build('en', n, TOKEN)] as const
        ),
        ...CONFIRM_EMAILS.map(([name, build]) => [name, (n: string) => build('en', n)] as const)
    ];

    it.each(everyBuilder)('%s greets by name when it has one', (_name, build) => {
        expect(build(NAME).data.greeting).toContain(NAME);
    });

    /**
     * The name is user-supplied text. For a mailbox nobody has proven it is withheld, and every
     * template that greets must cope with having none.
     */
    it.each(everyBuilder)('%s says a plain Hello! when it has none', (_name, build) => {
        expect(build('').data.greeting).toBe('Hello!');
    });

    it('speaks the recipient language when it has no name too', () => {
        expect(resetRequestEmail('it', '', TOKEN).data.greeting).toBe('Ciao!');
    });
});

describe('greetableName — when the name may appear', () => {
    const user = { username: NAME, email: 'ada@example.com', verifiedAt: new Date() };

    it('prints the name for the account’s own VERIFIED address, however it is cased', () => {
        expect(greetableName(user, 'ada@example.com')).toBe(NAME);
        expect(greetableName(user, ' ADA@Example.com ')).toBe(NAME);
    });

    it('withholds it from an address nobody has proven', () => {
        expect(greetableName({ ...user, verifiedAt: undefined }, 'ada@example.com')).toBe('');
        expect(greetableName({ ...user, verifiedAt: null }, 'ada@example.com')).toBe('');
    });

    // A pending new address is never the verified one, even on a verified account.
    it('withholds it from any address that is not the account’s own', () => {
        expect(greetableName(user, 'someone-else@example.com')).toBe('');
        expect(greetableName(user, 'ada+tag@example.com')).toBe('');
    });
});

describe('account emails — the sign-in method notice', () => {
    it('renders its own template', () => {
        expect(signInMethodChangedEmail('en', NAME, 'linked', 'google').template).toBe(
            'account.sign-in-method-changed'
        );
    });

    it.each(['linked', 'unlinked'] as const)(
        'says %s in real copy, in both shipped languages, naming the provider and no raw keys',
        (change) => {
            for (const locale of ['en', 'it']) {
                const { data, subject } = signInMethodChangedEmail(locale, NAME, change, 'github');

                for (const value of [subject, data.greeting, data.body, data.advice]) {
                    expect(typeof value).toBe('string');
                    expect(value).not.toBe('');
                    expect(value).not.toMatch(/^account\.email\./);
                    expect(value).not.toContain('{{');
                }
                expect(data.body).toContain('github');
                expect(data.greeting).toContain(NAME);
            }
        }
    );

    it('says a different sentence for a connect and a removal', () => {
        const [linked, unlinked] = (['linked', 'unlinked'] as const).map(
            (change) => signInMethodChangedEmail('en', NAME, change, 'google').data.body
        );

        expect(linked).not.toBe(unlinked);
    });
});

describe('account emails — the password-change notice', () => {
    it('renders its own template', () => {
        expect(passwordChangedEmail('en', NAME).template).toBe('account.password-changed');
    });

    it.each(['en', 'it'])('says what happened and what to do, in real copy in %s', (locale) => {
        const { data, subject } = passwordChangedEmail(locale, NAME);

        for (const value of [subject, data.greeting, data.body, data.advice]) {
            expect(typeof value).toBe('string');
            expect(value).not.toBe('');
            expect(value).not.toMatch(/^account\.email\./);
            expect(value).not.toContain('{{');
        }
        expect(data.greeting).toContain(NAME);
    });

    it('carries no link that acts', () => {
        expect(passwordChangedEmail('en', NAME).data).not.toHaveProperty('linkUrl');
    });

    it('says a reset revokes API keys and personal tokens, in en and it', () => {
        expect(passwordChangedEmail('en', NAME).data.advice).toContain(
            'revokes your API keys and personal tokens.'
        );
        expect(passwordChangedEmail('it', NAME).data.advice).toContain(
            'revoca le tue chiavi API e i tuoi token personali.'
        );
    });
});

describe('account emails — the reset confirmation advice', () => {
    it.each(['en', 'it'])('tells the reader what to do if it was not them, in %s', (locale) => {
        const { data } = resetConfirmEmail(locale, NAME);

        expect(typeof data.advice).toBe('string');
        expect(data.advice).not.toBe('');
        expect(data.advice).not.toMatch(/^account\.email\./);
    });
});

describe('the email-change notice', () => {
    it('carries the undo link for a proven address', () => {
        const { data } = emailChangeNoticeEmail('en', NAME, 'new@example.com', TOKEN);

        expect(data.linkUrl).toBe(
            accountFrontendLink('email-undo', { locale: 'en', token: TOKEN })
        );
        expect(data.body).toContain('new@example.com');
    });

    it('carries no link and no new address for an address nobody proved, in both languages', () => {
        for (const locale of ['en', 'it']) {
            const { data } = emailChangeNoticeEmail(locale, NAME, 'new@example.com');

            expect(data.linkUrl).toBeUndefined();
            expect(data.linkLabel).toBeUndefined();
            expect(data.body).not.toMatch(/new@example\.com|^account\.email\./);
        }
    });
});

/** One built email of every kind that is a notice about the account's own security. */
const securityNotices = (): Record<string, unknown>[] => [
    passwordChangedEmail('en', NAME).data,
    resetConfirmEmail('en', NAME).data,
    twoFactorChangedEmail('en', NAME, 'enrolled', 'totp').data,
    twoFactorLockedEmail('en', NAME, 15).data,
    signInMethodChangedEmail('en', NAME, 'linked', 'google').data,
    emailChangeNoticeEmail('en', NAME, 'new@example.com', TOKEN).data
];

describe('account emails — the support address in a security notice', () => {
    const SUPPORT = 'help@example.com';

    it('names the configured address in every security notice, in both languages', () => {
        setEnvironment({ NODE_SUPPORT_EMAIL: SUPPORT });

        for (const data of securityNotices()) expect(data.footer).toContain(SUPPORT);
        expect(passwordChangedEmail('it', NAME).data.footer).toContain(SUPPORT);
    });

    it('leaves a mail that is not a security notice on the plain footer', () => {
        setEnvironment({ NODE_SUPPORT_EMAIL: SUPPORT });

        expect(verifyRequestEmail('en', NAME, TOKEN).data.footer).toBe('Sent by our team.');
    });
});

/** The reminder to an account locked on 8 January and erased 30 days later, read on the 4th. */
const reminder = (
    locale: string,
    { lockAt = LOCK_AT, eraseAt = ERASE_AT, now = DAY_3, kind = 'verify' as const } = {}
) => unverifiedReminderEmail(locale, TOKEN, kind, lockAt, eraseAt, now);

/** The day-3 reminder's moment, its lock date and its erasure date. */
const DAY_3 = new Date('2026-01-04T12:00:00Z');

/** Four days after it. */
const LOCK_AT = new Date('2026-01-08T12:00:00Z');

/** Thirty days after the lock. */
const ERASE_AT = new Date('2026-02-07T12:00:00Z');

describe('account emails — the reminder to an address nobody confirmed', () => {
    it.each([
        ['en', 'in 4 days', 'in 1 day', 'January 8, 2026', 'February 7, 2026'],
        ['it', 'tra 4 giorni', 'tra 1 giorno', '8 gennaio 2026', '7 febbraio 2026']
    ])('tells in %s how long is left and both dates', (locale, fourDays, oneDay, lock, erase) => {
        const { data, template } = reminder(locale);
        const last = reminder(locale, { now: new Date('2026-01-07T12:00:00Z') });

        expect(template).toBe('account.unverified-reminder');
        expect(data.intro).toContain(fourDays);
        expect(data.intro).toContain(lock);
        expect(data.intro).toContain(erase);
        // Italian takes no article before a date: "il 8" and "il 11" are wrong.
        expect(data.intro).not.toMatch(/\bil \d/i);
        expect(last.data.intro).toContain(oneDay);
    });

    it.each([
        [
            'en',
            'unless a newer mail has asked you to confirm the address (then only the newest link works) or the password was changed after this mail.'
        ],
        [
            'it',
            "a meno che un'email più recente ti abbia chiesto di confermare l'indirizzo (allora funziona solo il link più recente) o che la password sia stata cambiata dopo questa email."
        ]
    ])('says in %s when the link stops working before the deletion', (locale, words) => {
        expect(reminder(locale).data.intro).toContain(words);
    });

    it.each(['en', 'it'])('has real copy in every slot in %s', (locale) => {
        for (const [, value] of copySlots(reminder(locale))) {
            expect(value).not.toContain('account.email.');
            expect(value).not.toContain('{{');
        }
    });

    it('never says fewer than one day is left', () => {
        const late = reminder('en', { now: new Date('2026-01-08T11:00:00Z') });

        expect(late.data.intro).toContain('in 1 day');
    });

    it.each([
        ['en', 'deleted for good'],
        ['it', 'eliminati per sempre']
    ])('does not speak of a lock in %s when the account is erased at once', (locale, words) => {
        const { data } = reminder(locale, { eraseAt: LOCK_AT });

        expect(data.intro).toContain(words);
        expect(data.intro).not.toMatch(/locked|bloccato|\bil \d/i);
    });

    it('greets nobody by name, names support, and links to the kind it was asked for', () => {
        setEnvironment({ NODE_SUPPORT_EMAIL: 'help@shop.test' });

        const { data } = unverifiedReminderEmail(
            'en',
            TOKEN,
            'email-change',
            LOCK_AT,
            ERASE_AT,
            DAY_3
        );

        expect(data.greeting).toBe('Hello!');
        expect(data.footer).toContain('help@shop.test');
        expect(data.linkUrl).toBe(
            accountFrontendLink('email-change', { locale: 'en', token: TOKEN })
        );
    });
});

describe('account emails — the deadline in the sign-up mail', () => {
    const deadline = { lockAt: LOCK_AT, eraseAt: ERASE_AT };

    it.each([
        ['en', 'locked on January 8, 2026', 'deleted on February 7, 2026', 'deleted by itself'],
        ['it', 'bloccato in data 8 gennaio', 'eliminato in data 7 febbraio', 'eliminato da solo']
    ])('tells both dates in %s, and what a stranger should do', (locale, lock, erase, ignore) => {
        const plain = verifyRequestEmail(locale, NAME, TOKEN);
        const { data } = verifyRequestEmail(locale, NAME, TOKEN, 'verify', deadline);

        expect(data.intro).toContain(String(plain.data.intro));
        expect(data.intro).toContain(lock);
        expect(data.intro).toContain(erase);
        expect(data.ignore).toContain(ignore);
    });

    it.each([
        ['en', 'deleted on', 'locked'],
        ['it', 'eliminato in data', 'bloccato']
    ])('speaks of the deletion alone in %s with erase days 0', (locale, words, lock) => {
        const { data } = verifyRequestEmail(locale, NAME, TOKEN, 'verify', {
            lockAt: LOCK_AT,
            eraseAt: LOCK_AT
        });

        expect(data.intro).toContain(words);
        expect(data.intro).not.toContain(lock);
    });

    it('is unchanged without a deadline', () => {
        const { data } = verifyRequestEmail('en', NAME, TOKEN);

        expect(data.intro).toBe('Please confirm that this email address is yours.');
        expect(data.ignore).toBe(
            'If you did not create this account, you can safely ignore this email.'
        );
    });
});
