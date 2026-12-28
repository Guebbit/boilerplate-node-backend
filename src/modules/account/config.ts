/**
 * @module
 * `account`'s own links into the paired frontend — the four token-bearing kinds a confirmation
 * email can carry (verify, reset, restore, email-change), each with its own default template and
 * `NODE_FRONTEND_LINK_*` override. `infrastructure/http/frontend-link.ts` only turns a resolved
 * template into a URL; it does not know these kinds exist, or that `account` does; infrastructure
 * may not know a module by name.
 *
 * Also here: the dates of an account whose address nobody confirms (`NODE_UNVERIFIED_*`), where a
 * built data export is kept (`NODE_ACCOUNT_EXPORT_STORE_PATH`) and the breached-password switches
 * (`NODE_PASSWORD_BREACH_*`), each read only by this module.
 *
 * @see docs/understand/layers.md#layer-stack-inside-one-module
 */

import path from 'node:path';
import { defineConfig } from '@infrastructure/config/define';
import { flag, int, ints, text } from '@infrastructure/config/fields';
import { frontendLink, linkTemplate, ownLinkRows } from '@infrastructure/http/frontend-link';
import { DAY_MS, HOUR_MS, oneCalendarMonthLaterUtc } from '@domain-primitives/time';

/** The six token-bearing account links — one per kind of proof a link can carry. */
export type AccountLinkKind =
    'verify' | 'reset' | 'setup' | 'restore' | 'email-change' | 'email-undo';

/** The account's link rows from the shared file; a missing or misspelt row stops the boot. */
const LINKS = ownLinkRows('links', {
    verify: linkTemplate,
    reset: linkTemplate,
    setup: linkTemplate,
    restore: linkTemplate,
    emailChange: linkTemplate,
    emailUndo: linkTemplate,
    export: linkTemplate,
    terms: linkTemplate
});

/**
 * The frontend link templates, the two mail-link lifetimes, the days of an unconfirmed account,
 * how long a data export is kept and the Terms version.
 *
 * Each template defaults to the paired frontend's own route
 * (`<paired-frontend>/src/modules/account/routes.ts`). `{token}` is filled in by
 * {@link frontendLink}, never left for the frontend to parse out of the path itself. The token
 * rides in the URL FRAGMENT (`#token=`), which a browser never sends to a server (RFC 3986 §3.5), so
 * it reaches no access log, proxy log or `Referer` header.
 */
export const accountConfig = defineConfig({
    name: 'account',
    shape: {
        NODE_FRONTEND_LINK_VERIFY: text({ default: LINKS.verify }),
        NODE_FRONTEND_LINK_RESET: text({ default: LINKS.reset }),
        NODE_FRONTEND_LINK_SETUP: text({ default: LINKS.setup }),
        NODE_FRONTEND_LINK_RESTORE: text({ default: LINKS.restore }),
        NODE_FRONTEND_LINK_EMAIL_CHANGE: text({ default: LINKS.emailChange }),
        NODE_FRONTEND_LINK_EMAIL_UNDO: text({ default: LINKS.emailUndo }),
        NODE_FRONTEND_LINK_EXPORT: text({ default: LINKS.export }),
        NODE_FRONTEND_LINK_TERMS: text({ default: LINKS.terms }),
        NODE_PASSWORD_RESET_TTL_MS: int({ default: HOUR_MS, min: 1 }),
        NODE_INACTIVE_ACCOUNT_DAYS: int({ default: 0, min: 0 }),
        NODE_INACTIVE_MINIMISE_DAYS: int({ default: 1095, min: 0 }),
        NODE_EMAIL_VERIFY_TTL_MS: int({ default: DAY_MS, min: 1 }),
        NODE_UNVERIFIED_REMINDER_DAYS: ints({ default: [3, 6] }),
        NODE_UNVERIFIED_DELETE_DAYS: int({ default: 7, min: 0 }),
        NODE_UNVERIFIED_ERASE_DAYS: int({ default: 30, min: 0 }),
        NODE_ACCOUNT_EXPORT_TTL_DAYS: int({ default: 7, min: 1 }),
        /**
         * Ceiling in code, not in the contract: nothing on the wire is bounded by it. 31 is the
         * longest month; `purgeAt` is also capped at one calendar month (GDPR Art. 12(3)).
         * Below 7, a thief's deletion can erase the account before the owner's email undo link ends.
         */
        NODE_ACCOUNT_DELETION_GRACE_DAYS: int({ default: 30, min: 1, max: 31 }),
        // 220 days: the default backup keep (6 monthly snapshots, up to ~7 months back) plus a margin.
        NODE_ERASURE_LEDGER_RETENTION_DAYS: int({ default: 220, min: 1 }),
        NODE_TERMS_VERSION: text({ default: '1' })
    },
    check: ({ NODE_UNVERIFIED_REMINDER_DAYS: reminders, NODE_UNVERIFIED_DELETE_DAYS: lockDay }) =>
        lockDay === 0
            ? []
            : reminders
                  .filter((day) => day >= lockDay)
                  .map(
                      (day) =>
                          `NODE_UNVERIFIED_REMINDER_DAYS has ${String(day)}, which is not below NODE_UNVERIFIED_DELETE_DAYS (${String(lockDay)})`
                  )
});

/** The private store a built personal-data export is kept in until it is downloaded or expires. */
export const exportStoreConfig = defineConfig({
    name: 'exportStore',
    shape: {
        NODE_ACCOUNT_EXPORT_STORE_PATH: text({ default: path.join('tmp', 'storage', 'exports') })
    }
});

/** The breached-password ladder: a bundled list, then optionally Have I Been Pwned. */
export const breachedPasswordsConfig = defineConfig({
    name: 'breached-passwords',
    shape: {
        NODE_PASSWORD_BREACH_LIST: flag({ default: true }),
        NODE_PASSWORD_BREACH_HIBP: flag({ default: false }),
        NODE_PASSWORD_BREACH_HIBP_TIMEOUT_MS: int({ default: 1500, min: 1 })
    }
});

/** Each kind's variable — `.env-example` documents the default it falls back to. */
const LINK_ENV_VAR = {
    verify: 'NODE_FRONTEND_LINK_VERIFY',
    reset: 'NODE_FRONTEND_LINK_RESET',
    setup: 'NODE_FRONTEND_LINK_SETUP',
    restore: 'NODE_FRONTEND_LINK_RESTORE',
    'email-change': 'NODE_FRONTEND_LINK_EMAIL_CHANGE',
    'email-undo': 'NODE_FRONTEND_LINK_EMAIL_UNDO'
} as const satisfies Record<AccountLinkKind, string>;

/**
 * A link into the paired frontend for one of the six token-bearing kinds — signup, reset,
 * setup, restore, email-change, email-undo.
 *
 * @param kind - which link — picks both the env var and the default template
 * @param parameters - `locale` the email is written in; `token` the link must carry
 */
export const accountFrontendLink = (
    kind: AccountLinkKind,
    parameters: { locale: string; token: string }
): string =>
    frontendLink(accountConfig()[LINK_ENV_VAR[kind]], parameters.locale, {
        token: parameters.token
    });

/**
 * The link in the "your data export is ready" mail: the frontend page that downloads it. Not one
 * of {@link AccountLinkKind}: it carries no token, and the page needs a signed-in
 * session anyway (the download route asks for a fresh one).
 *
 * @param locale - the mail's own locale
 */
export const accountExportLink = (locale: string): string =>
    frontendLink(accountConfig().NODE_FRONTEND_LINK_EXPORT, locale);

/**
 * A link into the paired frontend's Terms of Service page, for the mail that is a person's first
 * contact from us (the setup mail).
 *
 * @param locale - the mail's own locale
 */
export const accountTermsLink = (locale: string): string =>
    frontendLink(accountConfig().NODE_FRONTEND_LINK_TERMS, locale);

/**
 * When an account whose owner asked to delete it at `requestedAt` is erased: the configured grace,
 * but never later than one calendar month after the request. Both bounds, because 30-31 days
 * overruns one month whenever February is in the window (31 Jan + 30 days = 2 Mar), and Art. 12(3)
 * GDPR asks for the erasure within one month.
 *
 * @param requestedAt - when the owner asked
 * @returns the earlier of `requestedAt + grace` and the same date next month at 00:00 UTC
 */
export const deletionPurgeAt = (requestedAt: Date): Date =>
    new Date(
        Math.min(
            requestedAt.getTime() + accountConfig().NODE_ACCOUNT_DELETION_GRACE_DAYS * DAY_MS,
            oneCalendarMonthLaterUtc(requestedAt).getTime()
        )
    );

/** The two dates an unconfirmed account carries: its next step, and the reminders still to send. */
export interface UnverifiedClock {
    unverifiedDueAt?: Date;
    unverifiedRemindersDue?: Date[];
}

/**
 * The clock of an account whose address nobody has confirmed, started at `from`: the lock date and
 * the reminder dates. Empty with `NODE_UNVERIFIED_DELETE_DAYS` at 0, which switches it off.
 *
 * @param from - the start: the sign-up, or the first run that found the account
 */
export const unverifiedClock = (from: Date): UnverifiedClock => {
    const { NODE_UNVERIFIED_DELETE_DAYS: lockDay, NODE_UNVERIFIED_REMINDER_DAYS: reminderDays } =
        accountConfig();
    if (lockDay === 0) return {};
    const after = (days: number): Date => new Date(from.getTime() + days * DAY_MS);
    return {
        unverifiedDueAt: after(lockDay),
        unverifiedRemindersDue: reminderDays.map((days) => after(days))
    };
};

/**
 * When a locked, unconfirmed account is erased.
 *
 * @param lockAt - when it was, or will be, locked
 */
export const unverifiedEraseAt = (lockAt: Date): Date =>
    new Date(lockAt.getTime() + accountConfig().NODE_UNVERIFIED_ERASE_DAYS * DAY_MS);

/**
 * How long the link of an unconfirmed account works: 7 days past the planned erasure, to cover a
 * job that stood still. The erasure removes the link itself.
 *
 * @param lockAt - when the account was, or will be, locked
 */
export const unverifiedLinkEndsAt = (lockAt: Date): Date =>
    new Date(unverifiedEraseAt(lockAt).getTime() + 7 * DAY_MS);

/**
 * How long a built export is kept, in milliseconds. Read at use, so changing it applies to the
 * next export built and to the next reaper run.
 */
export const exportRetentionMs = (): number =>
    accountConfig().NODE_ACCOUNT_EXPORT_TTL_DAYS * DAY_MS;

/**
 * How long an erasure-ledger row is kept, in milliseconds. It must outlast the oldest backup, or a
 * restore of that snapshot brings back an account the ledger has already forgotten.
 */
export const erasureLedgerRetentionMs = (): number =>
    accountConfig().NODE_ERASURE_LEDGER_RETENTION_DAYS * DAY_MS;
