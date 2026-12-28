/**
 * `accountFrontendLink` — this module's own link config: `infrastructure/http/frontend-link.ts` only
 * turns a resolved template into a URL, so the four kinds' env vars and default templates live
 * here, not in infrastructure.
 */
import {
    accountConfig,
    accountFrontendLink,
    accountTermsLink,
    deletionPurgeAt,
    unverifiedClock,
    unverifiedEraseAt,
    unverifiedLinkEndsAt
} from '@modules/account/config';
import { assertConfigIn } from '@infrastructure/config/define';
import { withoutEnvironmentInThisFile, setEnvironment } from '@tests/environment';

withoutEnvironmentInThisFile([
    'NODE_FRONTEND_URL',
    'NODE_FRONTEND_LINK_VERIFY',
    'NODE_FRONTEND_LINK_RESET',
    'NODE_FRONTEND_LINK_RESTORE',
    'NODE_ACCOUNT_DELETION_GRACE_DAYS',
    'NODE_FRONTEND_LINK_EMAIL_CHANGE',
    'NODE_UNVERIFIED_REMINDER_DAYS',
    'NODE_UNVERIFIED_DELETE_DAYS',
    'NODE_UNVERIFIED_ERASE_DAYS'
]);

/** A fixed opaque token, so an expectation can name it. */
const TOKEN = 'a1b2c3d4e5f6';

describe('accountFrontendLink — the default template per kind', () => {
    it("builds the verify link: locale, then the frontend's verify-email page, token as a query param", () => {
        expect(accountFrontendLink('verify', { locale: 'en', token: TOKEN })).toBe(
            `http://localhost:8080/en/verify-email/confirm#token=${TOKEN}`
        );
    });

    it('builds the reset link', () => {
        expect(accountFrontendLink('reset', { locale: 'en', token: TOKEN })).toBe(
            `http://localhost:8080/en/password-reset/confirm#token=${TOKEN}`
        );
    });

    it('builds the setup link on its own page, apart from the reset one', () => {
        expect(accountFrontendLink('setup', { locale: 'en', token: TOKEN })).toBe(
            `http://localhost:8080/en/account-setup#token=${TOKEN}`
        );
    });

    it('builds the Terms link', () => {
        expect(accountTermsLink('en')).toBe('http://localhost:8080/en/terms');
    });

    it('builds the restore link', () => {
        expect(accountFrontendLink('restore', { locale: 'en', token: TOKEN })).toBe(
            `http://localhost:8080/en/account-restore#token=${TOKEN}`
        );
    });

    it('builds the email-change link', () => {
        expect(accountFrontendLink('email-change', { locale: 'en', token: TOKEN })).toBe(
            `http://localhost:8080/en/email-change/confirm#token=${TOKEN}`
        );
    });

    it('gives every kind a distinct path, so one token can never be mistaken for another flow', () => {
        const urls = (['verify', 'reset', 'setup', 'restore', 'email-change'] as const).map(
            (kind) => accountFrontendLink(kind, { locale: 'en', token: TOKEN })
        );

        expect(new Set(urls).size).toBe(urls.length);
    });
});

describe('accountFrontendLink — per-kind override', () => {
    it("lets a deployment override one kind's template without touching the others", () => {
        setEnvironment({ NODE_FRONTEND_LINK_RESET: 'change-password?t={token}' });

        expect(accountFrontendLink('reset', { locale: 'en', token: TOKEN })).toBe(
            `http://localhost:8080/en/change-password?t=${TOKEN}`
        );
        expect(accountFrontendLink('verify', { locale: 'en', token: TOKEN })).toBe(
            `http://localhost:8080/en/verify-email/confirm#token=${TOKEN}`
        );
    });
});

describe('NODE_ACCOUNT_DELETION_GRACE_DAYS', () => {
    it('defaults to 30 days', () => {
        expect(accountConfig().NODE_ACCOUNT_DELETION_GRACE_DAYS).toBe(30);
    });

    it.each(['0', '32'])('refuses %s, outside 1-31', (value) => {
        setEnvironment({ NODE_ACCOUNT_DELETION_GRACE_DAYS: value });
        expect(() => accountConfig()).toThrow();
    });
});

describe('deletionPurgeAt', () => {
    it('is the grace when that is the shorter bound: 5 March + 30 days', () => {
        expect(deletionPurgeAt(new Date('2026-03-05T10:00:00Z')).toISOString()).toBe(
            '2026-04-04T10:00:00.000Z'
        );
    });

    it('is one calendar month when February is in the window: 30 January lands on 28 February', () => {
        expect(deletionPurgeAt(new Date('2026-01-30T10:00:00Z')).toISOString()).toBe(
            '2026-02-28T00:00:00.000Z'
        );
    });

    it('never passes the month, even with the longest grace', () => {
        setEnvironment({ NODE_ACCOUNT_DELETION_GRACE_DAYS: '31' });
        expect(deletionPurgeAt(new Date('2026-04-30T23:00:00Z')).toISOString()).toBe(
            '2026-05-30T00:00:00.000Z'
        );
        expect(deletionPurgeAt(new Date('2026-03-05T10:00:00Z')).toISOString()).toBe(
            '2026-04-05T00:00:00.000Z'
        );
    });
});

/** The settings as a boot reads them: the cross-field check does not run under `test`. */
const boot = (environment: Record<string, string>) => () =>
    assertConfigIn([accountConfig.slice], { NODE_ENV: 'development', ...environment });

describe('the settings of an account nobody confirms', () => {
    it('are on by default: reminders on days 3 and 6, locked on 7, erased 30 days later', () => {
        expect(accountConfig().NODE_UNVERIFIED_REMINDER_DAYS).toEqual([3, 6]);
        expect(accountConfig().NODE_UNVERIFIED_DELETE_DAYS).toBe(7);
        expect(accountConfig().NODE_UNVERIFIED_ERASE_DAYS).toBe(30);
    });

    it('refuses a reminder that is not before the lock', () => {
        expect(
            boot({ NODE_UNVERIFIED_REMINDER_DAYS: '3,7', NODE_UNVERIFIED_DELETE_DAYS: '7' })
        ).toThrow(
            /NODE_UNVERIFIED_REMINDER_DAYS has 7, which is not below NODE_UNVERIFIED_DELETE_DAYS \(7\)/
        );
    });

    it('takes any reminder days once the feature is off', () => {
        expect(
            boot({ NODE_UNVERIFIED_REMINDER_DAYS: '3,7', NODE_UNVERIFIED_DELETE_DAYS: '0' })
        ).not.toThrow();
    });
});

describe('the dates of an account nobody confirms', () => {
    const signedUp = new Date('2026-01-01T12:00:00Z');

    it('sets the lock and both reminders from the start of the clock', () => {
        expect(unverifiedClock(signedUp)).toEqual({
            unverifiedDueAt: new Date('2026-01-08T12:00:00Z'),
            unverifiedRemindersDue: [
                new Date('2026-01-04T12:00:00Z'),
                new Date('2026-01-07T12:00:00Z')
            ]
        });
    });

    it('sets no date at all with delete days 0', () => {
        setEnvironment({ NODE_UNVERIFIED_DELETE_DAYS: '0' });
        expect(unverifiedClock(signedUp)).toEqual({});
    });

    it('erases 30 days after the lock', () => {
        expect(unverifiedEraseAt(new Date('2026-01-08T12:00:00Z'))).toEqual(
            new Date('2026-02-07T12:00:00Z')
        );
    });

    it('keeps the link alive 7 days past the erasure', () => {
        expect(unverifiedLinkEndsAt(new Date('2026-01-08T12:00:00Z'))).toEqual(
            new Date('2026-02-14T12:00:00Z')
        );
    });
});
