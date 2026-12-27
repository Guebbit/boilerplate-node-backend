/**
 * @module
 * The data export as a job: asking records a row and queues a build, the worker writes the file
 * and mails a link, a download streams it to its owner, and erasure and the reaper take row and
 * file away together. Real Mongo, a real temporary export directory, and the real services; the
 * only fakes are the mail queue (captured) and the audit port (captured).
 *
 * No broker in a test run, so every build runs inline after the request resolves, and
 * `settleInlineExports` is the "wait for the worker" step. The HTTP side of the same flow is
 * `contract/api.contract.test.ts`'s.
 */

import { mkdtemp, readdir, readFile, rm, utimes, writeFile } from 'node:fs/promises';
import { text } from 'node:stream/consumers';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Types } from 'mongoose';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment, withEnvironmentOverrides } from '@tests/environment';
import { asReject } from '@tests/response';
import { testCallerContext } from '@tests/callers';
import { createUser, eraseAsScheduled, userRepository } from '@modules/users/tests/factories';
import { accountUserService } from '@modules/users/friends/account';
import type { PersonalDataSection } from '@kernel/registry';
import { logger } from '@infrastructure/adapters/logger';
import { outboxEventModel } from '@kernel/outbox';
import { accountExportRepository } from '@modules/account/repository';
import { accountExportModel } from '@modules/account/model';
import { accountExportFailedTotal } from '@modules/account/metrics';
import {
    personalDataSections,
    setPersonalDataSections
} from '@modules/account/services/personal-data-registry';
import {
    openOwnExport,
    readOwnExport,
    requestExport,
    settleInlineExports
} from '@modules/account/services/export';
import { runExportJob } from '@modules/account/services/export-job';
import { reapExpiredExports } from '@modules/account/services/export-rows';
/**
 * Importing the HTTP harness builds the app, which runs every module's `onRegistered` and so
 * installs the real section list and the real erasers.
 */
import '@tests/http';

/** Every mail the app queued, newest last. `mock*` so the hoisted `jest.mock` may close over it. */
const mockOutbox: {
    to: string;
    template: string;
    data: Record<string, unknown>;
    urgent: boolean;
}[] = [];

jest.mock('@infrastructure/adapters/mailer', () => ({
    ...jest.requireActual<typeof import('@infrastructure/adapters/mailer')>(
        '@infrastructure/adapters/mailer'
    ),
    enqueueEmail: jest.fn(
        (
            envelope: { to: string },
            template: string,
            data: Record<string, unknown>,
            options?: { urgent?: boolean }
        ) => {
            mockOutbox.push({ to: envelope.to, template, data, urgent: options?.urgent === true });
            return Promise.resolve();
        }
    )
}));

/** Every audit event recorded, newest last. */
const mockAudit: { action: string; targetId?: string; metadata?: Record<string, unknown> }[] = [];

jest.mock('@infrastructure/observability/audit', () => {
    const actual = jest.requireActual<typeof import('@infrastructure/observability/audit')>(
        '@infrastructure/observability/audit'
    );
    return {
        __esModule: true,
        ...actual,
        recordAudit: (
            context: Parameters<typeof actual.recordAudit>[0],
            fields: Parameters<typeof actual.recordAudit>[1]
        ) => {
            if (context) mockAudit.push(fields);
        }
    };
});

setupTestDb();

/** The registered sections, put back after a case installs its own. */
let originalSections: readonly PersonalDataSection[];

/** The export directory of the current case. */
let root: string;

beforeAll(() => {
    originalSections = personalDataSections();
});

beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'account-export-'));
    setEnvironment({ NODE_ACCOUNT_EXPORT_STORE_PATH: root });
    mockOutbox.length = 0;
    mockAudit.length = 0;
});

afterEach(async () => {
    await settleInlineExports();
    setPersonalDataSections(originalSections);
    jest.restoreAllMocks();
    await rm(root, { recursive: true, force: true });
});

/** A section that answers with a fixed value. */
const section = (name: string, value: unknown): PersonalDataSection => ({
    section: name,
    collect: () => Promise.resolve(value)
});

/** The sections a minimal valid export needs: a profile and one more. */
const basicSections = (): PersonalDataSection[] => [
    section('profile', { email: 'ada@example.com' }),
    section('cart', [{ productId: 'p1' }])
];

/**
 * Ask for an export as a fresh verified account, unwrapping the success.
 *
 * @param overrides - fields for the account
 */
const requestFor = async (overrides: Parameters<typeof createUser>[0] = {}) => {
    const user = await createUser({
        email: 'ada@example.com',
        verifiedAt: new Date(),
        ...overrides
    });
    const result = await requestExport(user.id, testCallerContext);
    if (!result.success) throw new Error('the request was refused');
    return { user, result };
};

/** The finished export's text. */
const fileOf = (name: string): Promise<string> => readFile(path.join(root, name), 'utf8');

/** What a download of this export streams, or `undefined` when there is nothing to send. */
const downloadOf = (userId: string): Promise<string | undefined> =>
    openOwnExport(userId, testCallerContext).then((opened) =>
        opened ? text(opened.stream) : undefined
    );

/** A section that holds the build until the case lets it go. */
const gate = () => {
    // Assigned by the executor, which runs synchronously: `release` is set before it is returned.
    let release!: () => void;
    const open = new Promise<undefined>((resolve) => {
        release = () => resolve(undefined);
    });
    const held: PersonalDataSection = { section: 'profile', collect: () => open.then(() => ({})) };
    return { held, release };
};

/**
 * Make a ready export and move its deadline.
 *
 * @param email - the account's address
 * @param millis - when the export falls due, from now (negative: already due)
 */
const exportDueIn = async (email: string, millis: number) => {
    setPersonalDataSections(basicSections());
    const user = await createUser({ email });
    const result = await requestExport(user.id, testCallerContext);
    await settleInlineExports();
    await accountExportModel.updateOne(
        { userId: user.id },
        { $set: { expiresAt: new Date(Date.now() + millis) } }
    );
    return { user, id: String(result.data?.id) };
};

describe('what the export holds of the users module', () => {
    it('lists the providers linked and the factors armed, with no secret among them', async () => {
        const user = await createUser({
            email: 'ada@example.com',
            verifiedAt: new Date(),
            twoFactorMethods: [
                {
                    method: 'totp',
                    enrolledAt: new Date('2026-04-02T09:30:00.000Z'),
                    secret: 'hidden'
                }
            ]
        });
        await userRepository.linkOAuthAccount(user.id, {
            provider: 'github',
            providerId: '4242',
            connectedAt: new Date('2026-03-01T10:00:00.000Z')
        });

        const result = await requestExport(user.id, testCallerContext);
        await settleInlineExports();

        if (!result.success) throw new Error('the request was refused');
        const file = await fileOf(`${result.data.id}.json`);
        expect(JSON.parse(file)).toMatchObject({
            signInMethods: {
                providers: [
                    {
                        provider: 'github',
                        providerId: '4242',
                        connectedAt: '2026-03-01T10:00:00.000Z'
                    }
                ],
                twoFactor: [{ method: 'totp', enrolledAt: '2026-04-02T09:30:00.000Z' }]
            }
        });
        expect(file).not.toContain('hidden');
    });
});

describe('the profile section of the export', () => {
    it('carries none of the fields the schema keeps out of plain reads, the previous address apart', async () => {
        const user = await createUser({ email: 'ada@example.com', verifiedAt: new Date() });
        // One distinctive value in every `select: false` field the wire strips.
        await userRepository.updateMany(
            { _id: user.id },
            {
                $set: {
                    pendingImageKey: 'marker-pending-image',
                    deletedBy: 'marker-deleted-by',
                    twoFactorBackupCodes: ['marker-backup-code'],
                    twoFactorBackupCodeSalt: 'marker-backup-salt',
                    reauthCode: { codeHash: 'marker-reauth', codeAttempts: 0 },
                    oauthAccounts: [
                        { provider: 'github', providerId: 'marker-oauth', connectedAt: new Date() }
                    ],
                    mfaFailures: 7,
                    mfaLockedUntil: new Date('2031-01-01T00:00:00.000Z'),
                    tokensValidAfter: new Date('2032-02-02T00:00:00.000Z'),
                    emailUndoUntil: new Date('2033-03-03T00:00:00.000Z'),
                    emailChangeRequestedAt: new Date('2034-04-04T00:00:00.000Z')
                }
            }
        );

        const result = await requestExport(user.id, testCallerContext);
        await settleInlineExports();

        if (!result.success) throw new Error('the request was refused');
        const { profile } = JSON.parse(await fileOf(`${result.data.id}.json`)) as {
            profile: Record<string, unknown>;
        };

        expect(Object.keys(profile)).not.toEqual(
            expect.arrayContaining(['password', 'twoFactorBackupCodes', 'reauthCode'])
        );
        // The values, wherever they would have landed in the file.
        expect(JSON.stringify(profile)).not.toMatch(
            /marker-|2031-01-01|2032-02-02|2033-03-03|2034-04-04|"mfaFailures"|"tokensValidAfter"|"password"/
        );
    });

    it.each([
        ['while its undo link lives', new Date(Date.now() + 86_400_000)],
        ['after its undo link ended', new Date(Date.now() - 86_400_000)]
    ])('shows the previous address %s', async (_title, emailUndoUntil) => {
        const user = await createUser({ email: 'ada@example.com' });
        await userRepository.updateMany(
            { _id: user.id },
            { $set: { previousEmail: 'ada.old@example.com', emailUndoUntil } }
        );

        const result = await requestExport(user.id, testCallerContext);
        await settleInlineExports();

        if (!result.success) throw new Error('the request was refused');
        const { profile } = JSON.parse(await fileOf(`${result.data.id}.json`)) as {
            profile: Record<string, unknown>;
        };
        expect(profile.previousEmail).toBe('ada.old@example.com');
    });

    it('has no previous address when none is stored', async () => {
        const user = await createUser({ email: 'ada@example.com' });

        const result = await requestExport(user.id, testCallerContext);
        await settleInlineExports();

        if (!result.success) throw new Error('the request was refused');
        const { profile } = JSON.parse(await fileOf(`${result.data.id}.json`)) as {
            profile: Record<string, unknown>;
        };
        expect(profile).not.toHaveProperty('previousEmail');
    });

    it('shows the phone readable, as the account page does, and when a scheduled deletion falls due', async () => {
        const user = await createUser({ email: 'ada@example.com' });
        const purgeAt = new Date('2031-03-03T00:00:00.000Z');
        await userRepository.updateMany({ _id: user.id }, { $set: { purgeAt } });
        await accountUserService.updateOwnProfile(
            await userRepository.findById(user.id).then((found) => found!),
            { phone: '+39 333 1234567' }
        );

        const result = await requestExport(user.id, testCallerContext);
        await settleInlineExports();

        if (!result.success) throw new Error('the request was refused');
        const { profile } = JSON.parse(await fileOf(`${result.data.id}.json`)) as {
            profile: Record<string, unknown>;
        };
        expect(profile).toMatchObject({
            phone: '+39 333 1234567',
            purgeAt: purgeAt.toISOString()
        });
    });

    it('fails the export, and tells staff, when the stored phone cannot be read', async () => {
        jest.spyOn(logger, 'error').mockReturnValue(undefined);
        const user = await createUser({ email: 'ada@example.com' });
        const other = await createUser({ email: 'other@example.com', username: 'other' });
        await accountUserService.updateOwnProfile(
            await userRepository.findById(other.id).then((found) => found!),
            { phone: '+39 333 7654321' }
        );
        // Another account's ciphertext: the id bound into it does not match this row's.
        const copied = await userRepository.findById(other.id).then((found) => found!.phone);
        await userRepository.updateMany({ _id: user.id }, { $set: { phone: copied } });
        const before = await failedCount();

        const result = await requestExport(user.id, testCallerContext);
        await settleInlineExports();

        if (!result.success) throw new Error('the request was refused');
        expect(await accountExportRepository.findByUserId(user.id)).toMatchObject({
            status: 'failed'
        });
        expect(await readdir(root)).toEqual([]);
        expect(await outboxEventModel.countDocuments({ name: 'account.export_failed' })).toBe(1);
        expect(await failedCount()).toBe(before + 1);
    });
});

describe('requestExport', () => {
    it('answers 202 with a building row, and the worker then makes it ready', async () => {
        setPersonalDataSections(basicSections());

        const { user, result } = await requestFor();

        expect(result.status).toBe(202);
        expect(result.data.status).toBe('building');
        await settleInlineExports();
        const row = await accountExportRepository.findByUserId(user.id);
        expect(row?.status).toBe('ready');
        expect(String(row?._id)).toBe(result.data.id);
        // Announced with the move, for the work an earlier failure may have opened.
        const [announced] = await outboxEventModel
            .find({ name: 'account.export_ready' })
            .lean()
            .exec();
        expect(announced.payload).toEqual({ userId: user.id, exportId: result.data.id });
    });

    it('writes one JSON object: every section that answered, then exportedAt', async () => {
        setPersonalDataSections([
            ...basicSections(),
            section('tasks', undefined),
            section('orders', [])
        ]);

        const { result } = await requestFor();
        await settleInlineExports();

        const document = JSON.parse(await fileOf(`${result.data.id}.json`)) as Record<
            string,
            unknown
        >;
        // `tasks` resolved `undefined`: omitted, not null.
        expect(Object.keys(document)).toEqual(['profile', 'cart', 'orders', 'exportedAt']);
        expect(document.profile).toEqual({ email: 'ada@example.com' });
        expect(new Date(document.exportedAt as string).toISOString()).toBe(document.exportedAt);
    });

    it('hands every section the subject the request saw, verified flag included', async () => {
        const seen: unknown[] = [];
        setPersonalDataSections([
            section('profile', {}),
            {
                section: 'tasks',
                collect: (subject) => {
                    seen.push(subject);
                    return Promise.resolve([]);
                }
            }
        ]);

        const { user } = await requestFor({ verifiedAt: undefined });
        await settleInlineExports();

        expect(seen).toEqual([
            { userId: user.id, email: user.email, emailVerified: false, active: true }
        ]);
    });

    it('mails a link to the account and never the data', async () => {
        setPersonalDataSections(basicSections());

        const { user } = await requestFor();
        await settleInlineExports();

        expect(mockOutbox).toHaveLength(1);
        const [mail] = mockOutbox;
        expect(mail.to).toBe(user.email);
        expect(mail.template).toBe('account.export-ready');
        // The requester is waiting on this link, so it rides the urgent queue.
        expect(mail.urgent).toBe(true);
        expect(String(mail.data.linkUrl)).toContain('/account-export');
        // The mail names the link and the retention, and carries nothing of the export.
        expect(JSON.stringify(mail.data)).not.toContain('productId');
    });

    it('records the request in the audit trail, against the export', async () => {
        setPersonalDataSections(basicSections());

        const { result } = await requestFor();
        // The build writes under this case's store path; let it land before the case ends.
        await settleInlineExports();

        expect(mockAudit).toContainEqual(
            expect.objectContaining({
                action: 'auth.data_export.requested',
                targetId: result.data.id
            })
        );
    });

    it('answers 401 for an account that is gone: a valid token for nobody is unauthenticated', async () => {
        const result = await requestExport('0'.repeat(24), testCallerContext);

        expect(result.success).toBe(false);
        expect(result.status).toBe(401);
    });
});

describe('one live export per account', () => {
    it('returns the building export again, and starts no second build', async () => {
        const { held, release } = gate();
        const collect = jest.spyOn(held, 'collect');
        setPersonalDataSections([held]);
        const user = await createUser({ email: 'ada@example.com' });

        const first = await requestExport(user.id, testCallerContext);
        const second = await requestExport(user.id, testCallerContext);

        expect(first.success && second.success).toBe(true);
        expect(second.data?.id).toBe(first.data?.id);
        expect(second.data?.status).toBe('building');
        release();
        await settleInlineExports();
        expect(collect).toHaveBeenCalledTimes(1);
        expect(mockOutbox).toHaveLength(1);
        expect(mockAudit.at(-1)?.metadata).toEqual({ reused: true });
    });

    it('replaces a ready export: the old file and row are gone, the new one has its own id', async () => {
        setPersonalDataSections(basicSections());
        const { user, result: first } = await requestFor();
        await settleInlineExports();

        const second = await requestExport(user.id, testCallerContext);
        await settleInlineExports();

        expect(second.data?.id).not.toBe(first.data.id);
        // Asking again mails again: one link for the first export, one for the second.
        expect(mockOutbox.map(({ template }) => template)).toEqual([
            'account.export-ready',
            'account.export-ready'
        ]);
        expect(await readdir(root)).toEqual([`${String(second.data?.id)}.json`]);
        await expect(accountExportRepository.findById(first.data.id)).resolves.toBeNull();
    });

    it('replaces a building export older than 30 minutes', async () => {
        const { held, release } = gate();
        setPersonalDataSections([held]);
        const user = await createUser({ email: 'ada@example.com' });
        const first = await requestExport(user.id, testCallerContext);
        // Age the row past the limit, as a build lost with its process would be.
        await accountExportModel.updateOne(
            { userId: user.id },
            { $set: { createdAt: new Date(Date.now() - 31 * 60 * 1000) } }
        );

        const second = await requestExport(user.id, testCallerContext);

        expect(second.data?.id).not.toBe(first.data?.id);
        release();
        await settleInlineExports();
    });

    it('counts the retention from the moment the export is ready, not from the request', async () => {
        const { held, release } = gate();
        setPersonalDataSections([held]);
        const user = await createUser({ email: 'ada@example.com' });
        await requestExport(user.id, testCallerContext);
        // A slow build: the request went in three days ago, so its first expiry is four days off.
        const threeDays = 3 * 24 * 60 * 60 * 1000;
        await accountExportModel.updateOne(
            { userId: user.id },
            { $set: { expiresAt: new Date(Date.now() - threeDays + 7 * 24 * 60 * 60 * 1000) } }
        );

        release();
        await settleInlineExports();

        const row = await accountExportModel.findOne({ userId: user.id });
        const sevenDays = 7 * 24 * 60 * 60 * 1000;
        expect(Math.abs(row!.expiresAt.getTime() - (Date.now() + sevenDays))).toBeLessThan(60_000);
    });

    it('keeps a building export younger than 30 minutes', async () => {
        const { held, release } = gate();
        setPersonalDataSections([held]);
        const user = await createUser({ email: 'ada@example.com' });
        const first = await requestExport(user.id, testCallerContext);
        await accountExportModel.updateOne(
            { userId: user.id },
            { $set: { createdAt: new Date(Date.now() - 29 * 60 * 1000) } }
        );

        const second = await requestExport(user.id, testCallerContext);

        expect(second.data?.id).toBe(first.data?.id);
        release();
        await settleInlineExports();
    });

    it('lets only one of two simultaneous requests create the row', async () => {
        setPersonalDataSections(basicSections());
        const user = await createUser({ email: 'ada@example.com' });

        const [one, two] = await Promise.all([
            requestExport(user.id, testCallerContext),
            requestExport(user.id, testCallerContext)
        ]);

        expect(one.data?.id).toBe(two.data?.id);
        await settleInlineExports();
        await expect(accountExportModel.countDocuments({ userId: user.id })).resolves.toBe(1);
    });
});

/** Run `body` with a mailbox budget of `limit` mails a day. */
const withBudget = (limit: number, body: () => Promise<void>) =>
    withEnvironmentOverrides({ NODE_MAIL_RECIPIENT_RATE_LIMIT_MAX: String(limit) }, body);

describe('the mailbox budget', () => {
    it('answers 429 once the mailbox is spent, and the ready export stays downloadable', () =>
        withBudget(1, async () => {
            setPersonalDataSections(basicSections());
            const { user } = await requestFor({ email: 'budget@example.com' });
            await settleInlineExports();

            const refused = await requestExport(user.id, testCallerContext);

            expect(asReject(refused).status).toBe(429);
            expect(asReject(refused).errors[0].code).toBe('RATE_LIMITED');
            expect(await downloadOf(user.id)).toContain('exportedAt');
        }));

    it('does not charge a request that finds an export still building', () =>
        withBudget(1, async () => {
            const { held, release } = gate();
            setPersonalDataSections([held]);
            const user = await createUser({ email: 'building@example.com' });

            const first = await requestExport(user.id, testCallerContext);
            const second = await requestExport(user.id, testCallerContext);

            expect(first.success && second.success).toBe(true);
            expect(second.status).toBe(202);
            expect(second.data?.id).toBe(first.data?.id);
            release();
            await settleInlineExports();
        }));
});

/** How many failed builds the counter has seen so far. */
const failedCount = (): Promise<number> =>
    accountExportFailedTotal.get().then(({ values }) => values[0]?.value ?? 0);

describe('a build that fails', () => {
    it('marks the row failed, logs it, leaves no file and mails the failure notice', async () => {
        const error = jest.spyOn(logger, 'error').mockReturnValue(undefined);
        setPersonalDataSections([
            section('profile', {}),
            { section: 'orders', collect: () => Promise.reject(new Error('mongo went away')) }
        ]);

        const { user, result } = await requestFor();
        await settleInlineExports();

        const row = await accountExportRepository.findByUserId(user.id);
        expect(row?.status).toBe('failed');
        // Announced with the move, so a person is asked to look: the file is still owed.
        const failures = await outboxEventModel
            .find({ name: 'account.export_failed' })
            .lean()
            .exec();
        expect(failures.map(({ payload }) => payload)).toEqual([
            { userId: user.id, exportId: result.data.id }
        ]);
        expect(await readdir(root)).toEqual([]);
        // A failure notice is not something the requester is waiting on: the ordinary queue.
        expect(mockOutbox).toEqual([
            expect.objectContaining({
                to: user.email,
                template: 'account.export-failed',
                urgent: false
            })
        ]);
        expect(error).toHaveBeenCalledWith(
            expect.objectContaining({ exportId: result.data.id, message: 'account export failed' })
        );
    });

    it('counts the failure, and mails nothing when the account is no longer there', async () => {
        jest.spyOn(logger, 'error').mockReturnValue(undefined);
        const before = await failedCount();
        setPersonalDataSections([
            section('profile', {}),
            { section: 'orders', collect: () => Promise.reject(new Error('mongo went away')) }
        ]);

        await requestFor();
        /**
         * The account vanishes between the failed build and the notice: nobody is left to tell.
         * Set after the request, which reads the user itself. The job's first read (to build)
         * is the real one; the second (to mail the notice) finds nobody.
         */
        const readUser = accountUserService.getById;
        jest.spyOn(accountUserService, 'getById')
            .mockImplementationOnce(readUser)
            .mockResolvedValueOnce(undefined);
        await settleInlineExports();

        expect(await failedCount()).toBe(before + 1);
        expect(mockOutbox).toEqual([]);
    });

    it('logs a failure notice that cannot be queued, and the row stays failed', async () => {
        const error = jest.spyOn(logger, 'error').mockReturnValue(undefined);
        setPersonalDataSections([
            section('profile', {}),
            { section: 'orders', collect: () => Promise.reject(new Error('mongo went away')) }
        ]);

        const { user } = await requestFor();
        /**
         * Set after the request, which reads the user itself. The job reads the account twice: once
         * to build (this must work) and once to mail the notice (this one fails).
         */
        const readUser = accountUserService.getById;
        jest.spyOn(accountUserService, 'getById')
            .mockImplementationOnce(readUser)
            .mockRejectedValueOnce(new Error('mongo still away'));
        await settleInlineExports();

        await expect(accountExportRepository.findByUserId(user.id)).resolves.toMatchObject({
            status: 'failed'
        });
        expect(error).toHaveBeenCalledWith(
            expect.objectContaining({ message: 'account export failure mail not queued' })
        );
    });

    it('fails an export with no profile section: that is not an answer to anyone', async () => {
        jest.spyOn(logger, 'error').mockReturnValue(undefined);
        setPersonalDataSections([section('cart', [])]);

        const { user } = await requestFor();
        await settleInlineExports();

        await expect(accountExportRepository.findByUserId(user.id)).resolves.toMatchObject({
            status: 'failed'
        });
    });

    it('is replaced by asking again', async () => {
        jest.spyOn(logger, 'error').mockReturnValue(undefined);
        setPersonalDataSections([section('cart', [])]);
        const { user, result: failed } = await requestFor();
        await settleInlineExports();
        setPersonalDataSections(basicSections());

        const retry = await requestExport(user.id, testCallerContext);
        await settleInlineExports();

        expect(retry.data?.id).not.toBe(failed.data.id);
        await expect(accountExportRepository.findByUserId(user.id)).resolves.toMatchObject({
            status: 'ready'
        });
    });
});

describe('a job for an account that is gone', () => {
    it('fails the row and mails nobody: the message names no address to fall back on', async () => {
        jest.spyOn(logger, 'error').mockReturnValue(undefined);
        setPersonalDataSections(basicSections());
        const user = await createUser({ email: 'ada@example.com', verifiedAt: new Date() });
        const rowId = new Types.ObjectId();
        await accountExportRepository.insert({
            _id: rowId,
            userId: user._id,
            status: 'building',
            file: `${String(rowId)}.json`,
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + 60_000)
        });
        // The account vanishes between the request and the run.
        jest.spyOn(accountUserService, 'getById').mockResolvedValue(undefined);

        await expect(
            runExportJob({ exportId: String(rowId), userId: user.id, locale: 'en' })
        ).resolves.toBe(true);

        await expect(accountExportRepository.findById(String(rowId))).resolves.toMatchObject({
            status: 'failed'
        });
        expect(mockOutbox).toEqual([]);
    });
});

describe('running a job twice', () => {
    it('builds and mails once: only the run that settles the row announces it', async () => {
        const { held, release } = gate();
        setPersonalDataSections([held]);
        const user = await createUser({ email: 'ada@example.com' });
        const requested = await requestExport(user.id, testCallerContext);
        const job = {
            exportId: String(requested.data?.id),
            userId: user.id,
            locale: 'en'
        };

        // The inline run is already waiting on the gate; a redelivered copy joins it.
        const redelivered = runExportJob(job);
        release();
        await Promise.all([redelivered, settleInlineExports()]);

        expect(mockOutbox).toHaveLength(1);
        expect(await readdir(root)).toEqual([`${job.exportId}.json`]);
    });

    it('does nothing for a row that is gone or already settled', async () => {
        setPersonalDataSections(basicSections());
        const { user, result } = await requestFor();
        await settleInlineExports();
        mockOutbox.length = 0;
        const job = {
            exportId: result.data.id,
            userId: user.id,
            locale: 'en'
        };

        await expect(runExportJob(job)).resolves.toBe(true);
        await expect(runExportJob({ ...job, exportId: '0'.repeat(24) })).resolves.toBe(true);

        expect(mockOutbox).toEqual([]);
    });

    it('deletes its own file when the row was replaced while it ran', async () => {
        const { held, release } = gate();
        setPersonalDataSections([held]);
        const user = await createUser({ email: 'ada@example.com' });
        const first = await requestExport(user.id, testCallerContext);
        // The row goes away mid-build, as an erasure (or a replacement) would do it.
        await accountExportModel.deleteOne({ userId: user.id });

        release();
        await settleInlineExports();

        expect(await readdir(root)).toEqual([]);
        expect(mockOutbox).toEqual([]);
        expect(first.success).toBe(true);
    });
});

describe('openOwnExport', () => {
    it('streams a ready export to its owner and records the download', async () => {
        setPersonalDataSections(basicSections());
        const { user, result } = await requestFor();
        await settleInlineExports();

        const body = await downloadOf(user.id);

        expect(JSON.parse(body ?? '')).toHaveProperty('profile');
        expect(mockAudit).toContainEqual(
            expect.objectContaining({
                action: 'auth.data_export.downloaded',
                targetId: result.data.id
            })
        );
    });

    it('answers nothing to an account that never asked, whoever else did', async () => {
        setPersonalDataSections(basicSections());
        await requestFor();
        await settleInlineExports();
        const stranger = await createUser({ email: 'stranger@example.com' });

        await expect(downloadOf(stranger.id)).resolves.toBeUndefined();
    });

    it('answers nothing for an export still building', async () => {
        const { held, release } = gate();
        setPersonalDataSections([held]);
        const user = await createUser({ email: 'ada@example.com' });
        await requestExport(user.id, testCallerContext);

        await expect(downloadOf(user.id)).resolves.toBeUndefined();

        release();
        await settleInlineExports();
    });

    it('answers nothing for a failed one, one past its retention, or one whose file is gone', async () => {
        setPersonalDataSections(basicSections());
        const { user, result } = await requestFor();
        await settleInlineExports();

        await accountExportModel.updateOne({ userId: user.id }, { $set: { status: 'failed' } });
        await expect(downloadOf(user.id)).resolves.toBeUndefined();

        await accountExportModel.updateOne(
            { userId: user.id },
            { $set: { status: 'ready', expiresAt: new Date(Date.now() - 1000) } }
        );
        await expect(downloadOf(user.id)).resolves.toBeUndefined();

        await accountExportModel.updateOne(
            { userId: user.id },
            { $set: { expiresAt: new Date(Date.now() + 60_000) } }
        );
        await rm(path.join(root, `${result.data.id}.json`));
        await expect(downloadOf(user.id)).resolves.toBeUndefined();
    });
});

describe('erasing the account', () => {
    it('takes the export row and the file with it', async () => {
        setPersonalDataSections(basicSections());
        const { user, result } = await requestFor();
        await settleInlineExports();
        // The real section list again: erasure resolves its hooks from the registered modules.
        setPersonalDataSections(originalSections);
        const stored = await accountUserService.getById(user.id);

        const removed = await eraseAsScheduled(stored!);

        expect(removed).toBe(true);
        await expect(accountExportRepository.findById(result.data.id)).resolves.toBeNull();
        expect(await readdir(root)).toEqual([]);
    });
});

describe('reapExpiredExports', () => {
    it('deletes the file and the row of an export past its deadline, and keeps the rest', async () => {
        const due = await exportDueIn('due@example.com', -1000);
        const live = await exportDueIn('live@example.com', 60_000);

        const reaped = await reapExpiredExports();

        expect(reaped.rows).toBe(1);
        await expect(accountExportRepository.findById(due.id)).resolves.toBeNull();
        await expect(accountExportRepository.findById(live.id)).resolves.not.toBeNull();
        expect(await readdir(root)).toEqual([`${live.id}.json`]);
    });

    it('also removes a file no row points at once it is older than the retention', async () => {
        const stray = path.join(root, 'orphan.json');
        await writeFile(stray, '{}');
        const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
        await utimes(stray, eightDaysAgo, eightDaysAgo);
        await writeFile(path.join(root, 'fresh.json'), '{}');

        const reaped = await reapExpiredExports();

        expect(reaped.files).toBe(1);
        expect(await readdir(root)).toEqual(['fresh.json']);
    });

    it('does nothing when nothing is due', async () => {
        await expect(reapExpiredExports()).resolves.toEqual({ rows: 0, files: 0 });
    });
});

describe('readOwnExport', () => {
    it('answers none for an account that never asked', async () => {
        const user = await createUser({ email: 'ada@example.com' });

        await expect(readOwnExport(user.id)).resolves.toBeUndefined();
    });

    it('answers building, with no expiry, while the job runs', async () => {
        const { held, release } = gate();
        setPersonalDataSections([held]);
        const user = await createUser({ email: 'ada@example.com' });
        await requestExport(user.id, testCallerContext);

        const status = await readOwnExport(user.id);

        expect(status).toMatchObject({ status: 'building' });
        expect(status).not.toHaveProperty('expiresAt');
        release();
        await settleInlineExports();
    });

    it('answers ready with the date the file goes', async () => {
        const { user } = await exportDueIn('ada@example.com', 60_000);

        const status = await readOwnExport(user.id);

        expect(status?.status).toBe('ready');
        expect(status?.expiresAt).toEqual(expect.any(String));
    });

    it('reads a building export older than 30 minutes as failed', async () => {
        const { held, release } = gate();
        setPersonalDataSections([held]);
        const user = await createUser({ email: 'ada@example.com' });
        await requestExport(user.id, testCallerContext);
        await accountExportModel.updateOne(
            { userId: user.id },
            { $set: { createdAt: new Date(Date.now() - 31 * 60 * 1000) } }
        );

        await expect(readOwnExport(user.id)).resolves.toMatchObject({ status: 'failed' });
        release();
        await settleInlineExports();
    });

    it('answers failed once the job gave up', async () => {
        jest.spyOn(logger, 'error').mockReturnValue(undefined);
        setPersonalDataSections([
            section('profile', {}),
            { section: 'orders', collect: () => Promise.reject(new Error('mongo went away')) }
        ]);
        const { user } = await requestFor();
        await settleInlineExports();

        await expect(readOwnExport(user.id)).resolves.toMatchObject({ status: 'failed' });
    });

    it('counts an export past its retention, not yet swept, as none', async () => {
        const { user } = await exportDueIn('ada@example.com', -60_000);

        await expect(readOwnExport(user.id)).resolves.toBeUndefined();
    });
});
