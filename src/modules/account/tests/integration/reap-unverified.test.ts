/**
 * @module
 * `reap:unverified-accounts`, run by name: the reminders, the lock and the erasure of an account
 * whose address nobody confirmed, what each run leaves alone, and what a confirmation opens again.
 * The clock is the app's, moved day by day; days are counted from the run that first saw the
 * account.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { registerModules } from '@kernel/registry';
import accountModule from '@modules/account/module';
import usersModule from '@modules/users/module';
import { resetDomainEvents } from '@kernel/events';
import { setEnvironment } from '@tests/environment';
import { advanceDate, freezeDate } from '@tests/clock';
import { sessionCallerContext, testCallerContext } from '@tests/callers';
import { DAY_MS, HOUR_MS, MINUTE_MS } from '@domain-primitives/time';
import {
    createUser,
    PLAIN_PASSWORD,
    REPLACEMENT_PASSWORD,
    userRepository,
    type UserOverrides
} from '@modules/users/tests/factories';
import { api } from '@tests/http';
import { seedMembership } from '@modules/access/tests/factories';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { accountUserService } from '@modules/users/friends/account';
import { accountService } from '@modules/account/services';
import * as mailerPort from '@infrastructure/adapters/mailer';
import { accountJobs } from '../../jobs';
import { mailRecipientRefusal } from '../../mail-budget';

// The queue, not the copy: the reminders are read back from here.
jest.mock('@infrastructure/adapters/mailer', () => ({
    __esModule: true,
    ...jest.requireActual('@infrastructure/adapters/mailer'),
    enqueueEmail: jest.fn(() => Promise.resolve())
}));

setupTestDb();

/** The first run of every case. Far ahead, so no link is already past the database's TTL index. */
const START = new Date('2030-01-01T09:00:00Z');

// The real erasure cascade needs every module's hooks registered, the way a boot does it.
beforeEach(() => {
    registerModules([accountModule, usersModule]);
    freezeDate(START);
    (mailerPort.enqueueEmail as jest.Mock).mockClear();
});

afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    resetDomainEvents();
});

/** The moment `days` days after the first run. */
const day = (days: number): Date => new Date(START.getTime() + days * DAY_MS);

/** What one run answers. */
const counts = (done: Record<string, number> = {}) => ({
    started: 0,
    reminded: 0,
    skipped: 0,
    locked: 0,
    erased: 0,
    failed: 0,
    ...done
});

/**
 * Runs the declared job.
 * @throws {Error} when it is not declared
 */
const run = (): Promise<unknown> => {
    const job = accountJobs.find(({ name }) => name === 'reap:unverified-accounts');
    if (!job) throw new Error('reap:unverified-accounts is not declared');
    return job.run();
};

/** Moves the clock to `at`, then runs. */
const runAt = (at: Date): Promise<unknown> => {
    advanceDate(at.getTime() - Date.now());
    return run();
};

/** An account whose address nobody confirmed, with no clock yet. */
const unconfirmed = (name: string, overrides: UserOverrides = {}, role?: string) =>
    createUser({ email: `${name}@reap.test`, username: name, ...overrides }, role);

/** The stored account, or `null` once erased. */
const stored = (id: string) => userRepository.findById(id);

/** One field of the stored account. */
const field = <TKey extends keyof NonNullable<Awaited<ReturnType<typeof stored>>>>(
    id: string,
    key: TKey
) => stored(id).then((user) => user?.[key]);

/**
 * Bans or unbans a stored account.
 * @throws {Error} when the account is gone
 */
const setActive = async (id: string, active: boolean): Promise<void> => {
    const user = await stored(id);
    if (!user) throw new Error(`no account ${id}`);
    user.active = active;
    await userRepository.save(user);
};

/** Every mail queued: who it went to, its template and the token in its link. */
const mails = () =>
    (
        (mailerPort.enqueueEmail as jest.Mock).mock.calls as [
            { to: string },
            string,
            { linkUrl?: string; intro?: string }
        ][]
    ).map(([envelope, template, data]) => ({
        to: envelope.to,
        template,
        url: data.linkUrl ?? '',
        intro: data.intro ?? '',
        token: data.linkUrl?.split('#token=', 2)[1] ?? ''
    }));

/** The reminders among them. */
const reminders = () =>
    mails().filter(({ template }) => template === 'account.unverified-reminder');

/** Whether a confirmation link still works. */
const confirm = (token: string) =>
    accountService
        .confirmEmailVerification(token, testCallerContext)
        .then(({ success }) => success);

describe('reap:unverified-accounts — the life of an account nobody confirms', () => {
    it('gives an old account its dates, mails it on days 3 and 6, locks it on 7, erases it on 37', async () => {
        const user = await unconfirmed('old');

        await expect(run()).resolves.toEqual(counts({ started: 1 }));
        expect(mails()).toEqual([]);

        await expect(runAt(day(3))).resolves.toEqual(counts({ reminded: 1 }));
        await expect(runAt(day(6))).resolves.toEqual(counts({ reminded: 1 }));
        await expect(runAt(day(7))).resolves.toEqual(counts({ locked: 1 }));
        await expect(field(user.id, 'deletedBy')).resolves.toBe('unverified');

        await expect(runAt(new Date(day(37).getTime() - MINUTE_MS))).resolves.toEqual(counts());
        await expect(runAt(day(37))).resolves.toEqual(counts({ erased: 1 }));
        expect(await stored(user.id)).toBeNull();
        expect(reminders().map(({ to }) => to)).toEqual(['old@reap.test', 'old@reap.test']);
        expect(reminders()[0].intro).toContain('in 4 days');
        expect(reminders()[1].intro).toContain('in 1 day');
    });

    it('changes nothing when a stage runs a second time in the same hour', async () => {
        await unconfirmed('twice');

        for (const at of [START, day(3), day(6), day(7), day(37)]) {
            await runAt(at);
            await expect(runAt(new Date(at.getTime() + MINUTE_MS))).resolves.toEqual(counts());
        }
        expect(reminders()).toHaveLength(2);
    });

    it('sends one mail for the reminders a stopped job missed, and locks a day later', async () => {
        const user = await unconfirmed('late');
        await run();

        await expect(runAt(day(9))).resolves.toEqual(counts({ reminded: 1 }));
        await expect(field(user.id, 'deletedAt')).resolves.toBeUndefined();

        await expect(runAt(day(10))).resolves.toEqual(counts({ locked: 1 }));
        expect(reminders()).toHaveLength(1);
    });

    it.each([
        ['the lock', day(7), []],
        ['the erasure', day(37), [day(7)]]
    ])('leaves an account confirmed one minute before %s', async (_stage, at, earlierRuns) => {
        const user = await unconfirmed('justintime');
        await run();
        for (const earlier of earlierRuns) await runAt(earlier);
        advanceDate(at.getTime() - MINUTE_MS - Date.now());
        const holder = await userRepository.findById(user.id);
        await accountService.sendVerificationEmail(holder!, testCallerContext);
        expect(await confirm(mails().at(-1)!.token)).toBe(true);

        await runAt(at);

        const after = await stored(user.id);
        expect(after).not.toBeNull();
        expect(after?.deletedAt).toBeUndefined();
    });

    it('never touches a confirmed, banned or staff account, or somebody else’s lock', async () => {
        const gone = day(-90).toISOString();
        const kept = await Promise.all([
            unconfirmed('confirmed', { verifiedAt: gone }),
            unconfirmed('employee', {}, 'manager'),
            unconfirmed('banned', { active: false }),
            // Staff-made and provider-made accounts are confirmed when they are made.
            unconfirmed('staffmade', { verifiedAt: gone }),
            unconfirmed('providermade', { verifiedAt: gone }),
            unconfirmed('stafflock', { deletedAt: gone }),
            unconfirmed('ownerlock', {
                deletedAt: gone,
                deletedBy: 'owner',
                purgeAt: day(400)
            }),
            unconfirmed('reaperlock', { deletedAt: gone, deletedBy: 'reaper' })
        ]);

        for (const at of [START, day(7), day(37), day(70)])
            await expect(runAt(at)).resolves.toEqual(counts());

        for (const { id } of kept) {
            const after = await stored(id);
            expect(after).not.toBeNull();
            expect(after?.unverifiedDueAt).toBeUndefined();
        }
        expect(mails()).toEqual([]);
    });

    it('does not lock an account that got a staff role after the list was read', async () => {
        const user = await unconfirmed('promoted');
        await run();
        await runAt(day(6));
        const read = accountUserService.findUnverifiedToLock;
        jest.spyOn(accountUserService, 'findUnverifiedToLock').mockImplementation((now) =>
            read(now).then((found) =>
                seedMembership(user.id, DEPLOYMENT_TENANT_ID, 'tenant', 'manager').then(() => found)
            )
        );

        await expect(runAt(day(7))).resolves.toEqual(counts({ skipped: 1 }));

        const after = await stored(user.id);
        expect(after?.deletedAt).toBeUndefined();
        expect(after?.unverifiedDueAt).toBeUndefined();
    });

    it('skips a staff account whose clock has come, and takes it off the clock', async () => {
        const staff = await unconfirmed('boss', { unverifiedDueAt: START }, 'manager');

        await expect(run()).resolves.toEqual(counts({ skipped: 1 }));

        const after = await stored(staff.id);
        expect(after?.deletedAt).toBeUndefined();
        expect(after?.unverifiedDueAt).toBeUndefined();
    });

    it('hands its lock to staff on a ban, and does not erase the account once unbanned', async () => {
        const user = await unconfirmed('lockedthenbanned');
        await run();
        await runAt(day(6));
        await runAt(day(7));
        await setActive(user.id, false);
        await runAt(day(8));
        await expect(field(user.id, 'deletedBy')).resolves.toBeUndefined();
        await expect(field(user.id, 'unverifiedDueAt')).resolves.toBeUndefined();
        await setActive(user.id, true);

        await expect(runAt(day(100))).resolves.toEqual(counts());

        const after = await stored(user.id);
        expect(after?.deletedAt).toBeDefined();
        expect(after?.deletedBy).toBeUndefined();
    });

    it('gives a fresh week to an account banned and unbanned before its lock', async () => {
        const user = await unconfirmed('bannedopen');
        await run();
        await setActive(user.id, false);
        await runAt(day(8));
        await expect(field(user.id, 'unverifiedDueAt')).resolves.toBeUndefined();
        await setActive(user.id, true);

        await expect(runAt(day(9))).resolves.toEqual(counts({ started: 1 }));

        await expect(field(user.id, 'unverifiedDueAt')).resolves.toEqual(day(16));
    });

    it('counts an account that throws and does the others', async () => {
        const broken = await unconfirmed('broken');
        const fine = await unconfirmed('fine');
        await run();
        await runAt(day(6));
        const lock = accountUserService.lockUnverified;
        jest.spyOn(accountUserService, 'lockUnverified').mockImplementation((user, ...rest) =>
            user.id === broken.id ? Promise.reject(new Error('boom')) : lock(user, ...rest)
        );

        await expect(runAt(day(7))).resolves.toMatchObject({ locked: 1, failed: 1 });

        await expect(field(fine.id, 'deletedBy')).resolves.toBe('unverified');
        await expect(field(broken.id, 'deletedAt')).resolves.toBeUndefined();
    });

    it('forgets the dates and mails nobody with delete days 0', async () => {
        const user = await unconfirmed('off');
        await run();
        setEnvironment({ NODE_UNVERIFIED_DELETE_DAYS: '0' });

        await expect(runAt(day(7))).resolves.toEqual(counts());

        await expect(field(user.id, 'unverifiedDueAt')).resolves.toBeUndefined();
        expect(mails()).toEqual([]);
    });

    it('locks and erases in one run with erase days 0', async () => {
        setEnvironment({ NODE_UNVERIFIED_ERASE_DAYS: '0' });
        const user = await unconfirmed('atonce', {
            unverifiedDueAt: START,
            unverifiedRemindersDue: []
        });

        await expect(run()).resolves.toEqual(counts({ locked: 1, erased: 1 }));

        expect(await stored(user.id)).toBeNull();
    });
});

describe('reap:unverified-accounts — the reminder mail', () => {
    it('ends the link of day 3 when it mails the link of day 6', async () => {
        await unconfirmed('links');
        await run();
        await runAt(day(3));
        await runAt(day(6));
        const [first, second] = reminders();

        expect(await confirm(first.token)).toBe(false);
        expect(await confirm(second.token)).toBe(true);
    });

    it('goes to the new address an account is waiting for, with that address’s link', async () => {
        const user = await unconfirmed('typo');
        await run();
        await runAt(day(3));
        await userRepository.updateMany(
            { _id: user.id },
            { $set: { pendingEmail: 'corrected@reap.test' } }
        );

        await runAt(day(6));

        const last = reminders().at(-1)!;
        expect(last.to).toBe('corrected@reap.test');
        expect(last.url).toContain('email-change');
        await expect(
            accountService.confirmEmailChange(last.token, testCallerContext)
        ).resolves.toMatchObject({ success: true });
        await expect(field(user.id, 'email')).resolves.toBe('corrected@reap.test');
    });

    it('sends nothing to a mailbox that has had its day’s mail, and sends it on a later run', async () => {
        setEnvironment({ NODE_MAIL_RECIPIENT_RATE_LIMIT_MAX: '1' });
        await unconfirmed('flooded');
        await run();
        advanceDate(day(3).getTime() - Date.now());
        await mailRecipientRefusal('flooded@reap.test', testCallerContext);

        await expect(run()).resolves.toEqual(counts({ skipped: 1 }));
        expect(reminders()).toEqual([]);

        // A day later the mailbox has room again, and the reminder is still due.
        await expect(runAt(new Date(day(4).getTime() + MINUTE_MS))).resolves.toEqual(
            counts({ reminded: 1 })
        );
        expect(reminders()).toHaveLength(1);
    });
});

/** What `POST /account/login` answers this address and password. */
const signInStatus = (email: string, password: string = PLAIN_PASSWORD) =>
    api()
        .post('/account/login')
        .send({ email, password })
        .then(({ status }) => status);

/** The token in the last mail of this template. */
const tokenOf = (template: string): string =>
    mails().findLast((mail) => mail.template === template)?.token ?? '';

/** One way of proving the address, prepared before day 7 and used after it. */
interface Door {
    /** Run before the day-6 reminder. */
    before?: (id: string) => Promise<unknown>;
    /** Proves the address; answers what to sign in with. */
    open: (email: string) => Promise<[email: string, password: string]>;
}

/** The three ways to prove the address. */
const DOORS: [name: string, door: Door][] = [
    [
        'the confirm link',
        {
            open: async (email) => {
                expect(await confirm(tokenOf('account.unverified-reminder'))).toBe(true);
                return [email, PLAIN_PASSWORD];
            }
        }
    ],
    [
        'a corrected address',
        {
            before: (id) =>
                userRepository.updateMany(
                    { _id: id },
                    { $set: { pendingEmail: 'corrected@reap.test' } }
                ),
            open: async () => {
                await expect(
                    accountService.confirmEmailChange(
                        tokenOf('account.unverified-reminder'),
                        testCallerContext
                    )
                ).resolves.toMatchObject({ success: true });
                return ['corrected@reap.test', PLAIN_PASSWORD];
            }
        }
    ],
    [
        'a finished "Forgot password"',
        {
            open: async (email) => {
                await accountService.requestPasswordReset(email, testCallerContext);
                await expect(
                    accountService.completePasswordReset(
                        tokenOf('account.reset-request'),
                        REPLACEMENT_PASSWORD,
                        REPLACEMENT_PASSWORD,
                        testCallerContext,
                        // The factory's account holds no Terms record, so the page asks.
                        true
                    )
                ).resolves.toMatchObject({ success: true });
                return [email, REPLACEMENT_PASSWORD];
            }
        }
    ]
];

describe('reap:unverified-accounts — proving the address opens the account again', () => {
    it.each(DOORS)('%s, on day 20: sign-in works and it stays', async (_name, door) => {
        const user = await unconfirmed('door');
        await run();
        await door.before?.(user.id);
        await runAt(day(6));
        await runAt(day(7));
        expect(await signInStatus(user.email)).toBe(401);

        advanceDate(day(20).getTime() - Date.now());
        const [email, password] = await door.open(user.email);

        expect(await signInStatus(email, password)).toBe(200);
        await runAt(day(40));
        const after = await stored(user.id);
        expect(after?.verifiedAt).toBeTruthy();
        expect(after?.deletedAt).toBeUndefined();
        expect(after?.unverifiedDueAt).toBeUndefined();
    });

    it.each(DOORS)('%s leaves an account staff locked, locked', async (_name, door) => {
        const user = await unconfirmed('stafflocked');
        await run();
        await door.before?.(user.id);
        await runAt(day(6));
        await userRepository.updateMany({ _id: user.id }, { $set: { deletedAt: day(6) } });

        await door.open(user.email);

        const after = await stored(user.id);
        expect(after?.verifiedAt).toBeTruthy();
        expect(after?.deletedAt).toEqual(day(6));
        expect(after?.unverifiedDueAt).toBeUndefined();
    });
});

describe('reap:unverified-accounts — a new address just before the lock', () => {
    it('keeps the account open 23 hours later and locks it after 25, with a link that works', async () => {
        const user = await unconfirmed('moving');
        await run();
        await runAt(day(6));
        const asked = new Date(day(7).getTime() - HOUR_MS);
        advanceDate(asked.getTime() - Date.now());

        await expect(
            accountService.requestEmailChange(user.id, 'moved@reap.test', sessionCallerContext)
        ).resolves.toMatchObject({ success: true });
        const mail = mails().findLast(({ to }) => to === 'moved@reap.test');

        await expect(runAt(new Date(asked.getTime() + 23 * HOUR_MS))).resolves.toEqual(counts());
        await expect(runAt(new Date(asked.getTime() + 25 * HOUR_MS))).resolves.toEqual(
            counts({ locked: 1 })
        );
        // Told the moved date, a day from the request, not the old one an hour from it.
        expect(mail?.intro).toContain('January 9, 2030');
        await expect(
            accountService.confirmEmailChange(mail?.token ?? '', testCallerContext)
        ).resolves.toMatchObject({ success: true });
    });
});
