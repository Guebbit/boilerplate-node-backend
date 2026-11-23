/**
 * Guards the email/PDF template collection for the core's modules; the shop's half (orders,
 * payments, delivery, stock-alerts, returns, shop-tasks and the invoice document) is
 * `tests/unit/infrastructure/adapters/mailer-templates-shop.test.ts`.
 *
 *
 * A wrong template path breaks every templated email and nothing else — no type catches it, and a
 * suite that mocks the filesystem away cannot see it either. So this collects every enabled
 * module's own `templates/` directory exactly the way `app.ts` does at boot, then asserts the
 * result points at real files, and renders them.
 */
import ejs from 'ejs';
import type { EmailContent } from '@infrastructure/adapters/mailer';
import { registerTemplateDirectories, templateFile } from '@infrastructure/adapters/mailer';
import { templatesOf } from '@tests/mailer-templates';
import { enabledModuleDirectories } from '../../../../src/modules';
import { listSupportedLocales } from '@infrastructure/i18n';
import {
    verifyRequestEmail,
    resetRequestEmail,
    setupRequestEmail,
    resetConfirmEmail,
    passwordChangedEmail,
    deletionScheduledEmail,
    accountRestoredEmail,
    accountDeletedEmail,
    inactivityWarningEmail,
    twoFactorCodeEmail,
    reauthCodeEmail,
    emailChangeNoticeEmail,
    signInMethodChangedEmail,
    twoFactorChangedEmail,
    twoFactorLockedEmail,
    exportFailedEmail,
    exportReadyEmail
} from '@modules/account/emails';
import {
    contactRequestEmail,
    contactWaitingEmail,
    erasureNoticeEmail
} from '@modules/tasks/emails';
import { examplePublishedEmail } from '@modules/example';
import { purchaseHoldPlacedEmail } from '@modules/users/emails';
import { staffNoticeEmail } from '@modules/notifications/emails';
import { apiKeyMintedEmail, apiKeysRevokedEmail } from '@modules/api-keys/emails';

/**
 * Every case in this file renders against the real collection, the same one `app.ts` builds at
 * boot — a module's own manifest is what says which directory it owns.
 */
registerTemplateDirectories(enabledModuleDirectories('templates'));

describe('the template collection', () => {
    it('collects at least one template', () => {
        expect(templatesOf('core').length).toBeGreaterThan(0);
    });

    it.each([
        'api-keys.minted',
        'account.deleted',
        'account.deletion-scheduled',
        'account.restored',
        'tasks.contact'
    ])('resolves %s to a real file', (name) => {
        expect(() => templateFile(name)).not.toThrow();
    });

    it.each(['../etc/passwd', 'a/b', String.raw`a\b`, '', '.hidden'])(
        'refuses the name %p before it can become a path',
        (name) => {
            expect(() => templateFile(name)).toThrow(/not a valid template name/);
        }
    );

    it('does not resolve an Object.prototype key as a template', () => {
        expect(() => templateFile('constructor')).toThrow(/not a registered template/);
    });
});

/**
 * Every template, against the builder that fills it, all asked for the same language.
 *
 * No locale scope anywhere: the builders take the language as an argument and the render takes
 * nothing but their output, which is exactly the production sequence.
 */
const contentFor = (locale: string): Record<string, EmailContent> => ({
    'account.verify-request': verifyRequestEmail(locale, 'Ada', 'a-token'),
    'account.reset-request': resetRequestEmail(locale, 'Ada', 'a-token'),
    'account.setup-request': setupRequestEmail(locale, 'Ada', 'a-token'),
    'account.reset-confirm': resetConfirmEmail(locale, 'Ada'),
    'account.password-changed': passwordChangedEmail(locale, 'Ada'),
    'account.deletion-scheduled': deletionScheduledEmail(
        locale,
        'Ada',
        'a-token',
        new Date('2026-11-05T00:00:00Z')
    ),
    'account.restored': accountRestoredEmail(locale, 'Ada', true),
    'account.deleted': accountDeletedEmail(locale, 'Ada'),
    'account.inactivity-warning': inactivityWarningEmail(locale, 'Ada', 30),
    'account.two-factor-code': twoFactorCodeEmail(locale, 'Ada', '492013', 10),
    'account.reauth-code': reauthCodeEmail(locale, 'Ada', '492013', 10),
    'account.email-change-notice': emailChangeNoticeEmail(
        locale,
        'Ada',
        'new@example.com',
        'undo-token'
    ),
    'account.two-factor-changed': twoFactorChangedEmail(locale, 'Ada', 'enrolled', 'email'),
    'account.sign-in-method-changed': signInMethodChangedEmail(locale, 'Ada', 'linked', 'google'),
    'account.two-factor-locked': twoFactorLockedEmail(locale, 'Ada', 15),
    'api-keys.minted': apiKeyMintedEmail(locale, 'ci', 'sk_abcd1234', 'October 13, 2026'),
    'api-keys.revoked': apiKeysRevokedEmail(locale, 'logout-all', ['ci (sk_abcd1234)']),
    'account.export-failed': exportFailedEmail(locale, 'Ada'),
    'account.export-ready': exportReadyEmail(locale, 'Ada', 7),
    'users.purchase-hold-placed': purchaseHoldPlacedEmail(locale, {
        until: new Date('2026-10-26T22:00:00.000Z'),
        reason: 'repeated_cancellations',
        cancelCount: 3,
        windowDays: 7,
        note: 'Please write to us.',
        contactUrl: 'https://shop.example/en/contact?category=account',
        privacyUrl: 'https://shop.example/en/privacy'
    }),
    'notifications.staff-notice': staffNoticeEmail(
        locale,
        {
            code: 'notifications.staff.task-opened',
            params: { taskId: '6ad69a48f753b902e5b98dfe', kind: 'export_failed' }
        },
        { template: 'tasks/{id}', parameters: { id: '6ad69a48f753b902e5b98dfe' } }
    ),
    'example.published': examplePublishedEmail(locale, 'Ada', 'A title'),
    'tasks.contact': contactRequestEmail(locale, {
        id: '6ad69a48f753b902e5b98dfe',
        name: 'Ada',
        email: 'ada@example.com',
        subject: 'A subject',
        message: 'A message',
        createdAt: '2026-08-06T00:00:00.000Z'
    }),
    'tasks.contact-waiting': contactWaitingEmail(locale, { id: '6ad69a48f753b902e5b98dfe' }),
    'tasks.erasure-notice': erasureNoticeEmail(locale, ['6ad69a48f753b902e5b98dfe'])
});

/**
 * The same templates fed the LEAST their builder accepts: every optional input left out. A full
 * fixture proves the copy; this one proves a template renders when the optional parts are missing,
 * as they are for most real mails. Only a builder with an optional input has an entry.
 */
const minimalContentFor = (locale: string): Record<string, EmailContent> => ({
    'users.purchase-hold-placed': purchaseHoldPlacedEmail(locale, {
        until: new Date('2026-10-26T22:00:00.000Z'),
        reason: 'staff',
        contactUrl: 'https://shop.example/en/contact?category=account',
        privacyUrl: 'https://shop.example/en/privacy'
    })
});

/**
 * What a mail job looks like on the other side of the queue. The queue stores JSON, which drops a
 * key whose value is `undefined`, so every template is rendered from this and not from the
 * builder's own object.
 */
const throughTheQueue = (data: object): Record<string, unknown> =>
    // eslint-disable-next-line unicorn/prefer-structured-clone -- the queue stores JSON, so a key set to undefined must vanish exactly as it does there; a structured clone would keep it
    JSON.parse(JSON.stringify(data)) as Record<string, unknown>;

/**
 * Every template, rendered for real, in every supported locale — through the builder that owns
 * its copy.
 *
 * A missing key is invisible until an email lands in someone's inbox: i18next returns the key
 * itself, which is a perfectly valid string, so nothing throws and nothing logs. Rendering each
 * template against each dictionary and asserting no dotted identifier survives is the only place
 * that shows up before delivery.
 *
 * The translated keys live in each module's own `emails.ts` — so that is what `contentFor` above
 * drives. The first test below asserts it covers the collection, which is what keeps a new
 * template from arriving with no locale coverage.
 *
 * Rendering goes through EJS directly rather than `nodemailer`, so no SMTP transport is involved —
 * this is about the copy, not the delivery. `root: process.cwd()` matches production
 * (`sendTemplatedEmail`): a template's `/shared/templates/layouts/...` include is root-relative.
 */
const render = (
    name: string,
    locale: string,
    content: Record<string, EmailContent> = contentFor(locale)
) =>
    ejs.renderFile(templateFile(name), throughTheQueue(content[name].data), {
        root: process.cwd()
    });

describe('email templates render in every supported locale', () => {
    const names = templatesOf('core');

    it('has copy registered for every collected template', () => {
        expect(Object.keys(contentFor('en')).toSorted()).toEqual(names.toSorted());
    });

    /**
     * `enqueueEmail` never rejects, so a builder whose `template` differs from its map key fails
     * silently in the worker; render() above resolves by key and would not see it.
     */
    it('has each builder publish the name it is registered under', () => {
        const content = contentFor('en');

        expect(names.filter((name) => content[name].template !== name)).toEqual([]);
    });

    const cases = listSupportedLocales().flatMap((locale) =>
        names.map((name) => [name, locale] as const)
    );

    it.each(cases)('renders %s in %s with no unresolved keys', async (name, locale) => {
        const html = await render(name, locale);

        expect(html).toContain(`<html lang="${locale}"`);
        /**
         * A raw i18next key is a dotted identifier with no spaces — the shape a missing
         * translation leaves behind.
         */
        expect(html).not.toMatch(/>[^<>]*\b[a-z]+(?:\.[\da-z-]+){2,}\b[^<>]*</);
    });

    it('has a minimal payload only for collected templates', () => {
        const minimal = Object.keys(minimalContentFor('en'));

        expect(minimal.filter((name) => !names.includes(name))).toEqual([]);
    });

    const minimalCases = listSupportedLocales().flatMap((locale) =>
        Object.keys(minimalContentFor(locale)).map((name) => [name, locale] as const)
    );

    it.each(minimalCases)(
        'renders %s in %s from its minimal payload, with no unresolved keys',
        async (name, locale) => {
            const html = await render(name, locale, minimalContentFor(locale));

            expect(html).toContain(`<html lang="${locale}"`);
            expect(html).not.toMatch(/>[^<>]*\b[a-z]+(?:\.[\da-z-]+){2,}\b[^<>]*</);
        }
    );

    it('produces different copy per locale, so the dictionaries are actually consulted', async () => {
        const [english, italian] = await Promise.all([
            render('account.reset-confirm', 'en'),
            render('account.reset-confirm', 'it')
        ]);

        expect(english).not.toBe(italian);
    });
});

/**
 * A name is escaped once, by the template (the HTML sink). i18next must not escape it first, or
 * `O'Brien` arrives as `O&amp;#39;Brien` in the HTML and `O&#39;Brien` in a plain-text subject.
 */
describe('a name with an apostrophe in a mail', () => {
    it('reaches the template raw and leaves it as HTML-escaped exactly once', async () => {
        const content = resetRequestEmail('en', "O'Brien", 'a-token');
        const html = await ejs.renderFile(templateFile(content.template), content.data, {
            root: process.cwd()
        });

        expect(content.data.greeting).toContain("O'Brien");
        expect(html).toContain('O&#39;Brien');
        expect(html).not.toContain('&amp;#39;');
    });
});
