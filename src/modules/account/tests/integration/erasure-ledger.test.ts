/**
 * @module
 * The erasure ledger: written inside the erasure transaction (and absent after a rollback), noted
 * on a schedule or a cancel, and replayed by `reapplyErasures` on a restored database — the latest
 * event per account wins, erased beats everything, and a second run changes nothing.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { logger } from '@infrastructure/adapters/logger';
import { registerModules } from '@kernel/registry';
import accountModule from '@modules/account/module';
import usersModule from '@modules/users/module';
import { sessionCallerContext, testCallerContext } from '@tests/callers';
import { observePort } from '@tests/ports';
import { markDomainEventsWired, onDomainEvent, resetDomainEvents } from '@kernel/events';
import { createUser, eraseAsScheduled, userRepository } from '@modules/users/tests/factories';
import { accountUserService } from '@modules/users/friends/account';
import { userService } from '@modules/users';
import * as auditPort from '@infrastructure/observability/audit';
import { accountService } from '../../services';
import { countsOf, reapplyErasures, recordSchedule } from '../../services/erasure-ledger';
import { handleRestoredByStaff, restoreAccountByLink } from '../../services/account-deletion';
import { erasureLedgerRepository } from '../../repository';
import { systemCallerContext } from '@kernel/permissions';
import { erasureLedgerModel } from '../../model';
import { accountAuditActions } from '../../audit';
import { plantToken, tokenRowsOf } from '../factories';
import { holdJob, jobModel } from '@infrastructure/persistence/job-store';

jest.mock('@infrastructure/observability/audit', () =>
    jest.requireActual<typeof import('@tests/ports')>('@tests/ports').auditPortMock()
);

jest.mock('@infrastructure/adapters/mailer', () => ({
    __esModule: true,
    ...jest.requireActual('@infrastructure/adapters/mailer'),
    enqueueEmail: jest.fn().mockResolvedValue(undefined)
}));

setupTestDb();

beforeEach(() => {
    registerModules([accountModule, usersModule]);
});

afterEach(() => {
    jest.restoreAllMocks();
    resetDomainEvents();
});

/** One day, in milliseconds. */
const DAY = 24 * 60 * 60 * 1000;

/** Every ledger row, plain, oldest first. */
const ledger = () => erasureLedgerModel.find().sort({ at: 1 }).lean().exec();

/** The ledger rows of one account. */
const rowsOf = (userId: string) => erasureLedgerModel.find({ userId }).lean().exec();

/** Put a ledger row's date back in time, as a row written before a snapshot would carry. */
const backdate = (userId: string, kind: 'erased' | 'canceled', at: Date) =>
    erasureLedgerModel.updateOne({ userId, kind }, { $set: { at } }).exec();

/**
 * Bring an erased account back as a restore of an older snapshot would: same id, same address.
 *
 * @param id - the erased account's id
 * @param email - its address
 */
const restoreFromSnapshot = (id: string, email: string) => createUser({ id, email });

describe('the ledger is written with the erasure', () => {
    it('adds one row — id, kind, date, expiry and nothing personal — when an account is erased', async () => {
        const user = await createUser({ email: 'gone@example.com' });
        const before = Date.now();

        await eraseAsScheduled(user);

        const rows = await rowsOf(user.id);
        expect(rows).toHaveLength(1);
        expect(rows[0]).toEqual(
            expect.objectContaining({ userId: user._id, kind: 'erased', at: expect.any(Date) })
        );
        expect(rows[0].at.getTime()).toBeGreaterThanOrEqual(before);
        // 220 days by default: past the oldest backup.
        expect(rows[0].expiresAt.getTime() - rows[0].at.getTime()).toBe(220 * DAY);
        // Nothing but these fields: no address, ip or agent.
        expect(Object.keys(rows[0]).toSorted()).toEqual([
            '_id',
            'at',
            'expiresAt',
            'kind',
            'userId'
        ]);
    });

    it('writes none when the erasure fails and rolls back, and the account stays', async () => {
        const user = await createUser({ email: 'stays@example.com' });
        // The user document's delete is the LAST write of the cascade, after the ledger's.
        jest.spyOn(userRepository, 'deleteOne').mockRejectedValueOnce(new Error('simulated'));

        await expect(eraseAsScheduled(user)).rejects.toThrow('simulated');

        expect(await rowsOf(user.id)).toEqual([]);
        expect(await userRepository.findById(user.id)).not.toBeNull();
    });

    it('writes one for an admin hard delete as well', async () => {
        const user = await createUser({ email: 'admin-deleted@example.com' });

        await userService.removeById(user.id, true, testCallerContext);

        const rows = await rowsOf(user.id);
        expect(rows.map((row) => row.kind)).toEqual(['erased']);
    });

    it('notes a canceled deletion, once, however often it is canceled', async () => {
        const user = await createUser({
            email: 'changed-mind@example.com',
            verifiedAt: new Date(),
            deletedAt: new Date(Date.now() - DAY),
            deletedBy: 'owner',
            purgeAt: new Date(Date.now() + 5 * DAY)
        });
        await plantToken(user.id, 'account-restore', 'restore-link');

        const restored = await accountService.restoreAccountByLink(
            'restore-link',
            testCallerContext
        );

        expect(restored.success).toBe(true);
        const rows = await rowsOf(user.id);
        expect(rows.map((row) => row.kind)).toEqual(['canceled']);
    });
});

describe('reapplyErasures', () => {
    it('erases again exactly the erased rows since the snapshot, and leaves an unlocked account as it is', async () => {
        const since = new Date(Date.now() - 10 * DAY);
        const recent = await createUser({ email: 'recent@example.com' });
        const old = await createUser({ email: 'old@example.com' });
        const canceled = await createUser({ email: 'canceled@example.com' });
        await eraseAsScheduled(recent);
        await eraseAsScheduled(old);
        // Erased before the snapshot: the snapshot already lacks it, so it is not replayed.
        await backdate(old.id, 'erased', new Date(Date.now() - 20 * DAY));
        await erasureLedgerModel.create({
            userId: canceled._id,
            kind: 'canceled',
            at: new Date(),
            expiresAt: new Date(Date.now() + DAY)
        });
        // The restore brings all three back.
        await restoreFromSnapshot(recent.id, 'recent@example.com');
        await restoreFromSnapshot(old.id, 'old@example.com');

        const report = await reapplyErasures({ since });

        expect(report.erased).toEqual([recent.id]);
        expect(report.unchanged).toEqual([canceled.id]);
        expect(countsOf(report)).toEqual(
            expect.objectContaining({ alreadyGone: 0, rescheduled: 0, unscheduled: 0, failed: 0 })
        );
        expect(await userRepository.findById(recent.id)).toBeNull();
        expect(await userRepository.findById(old.id)).not.toBeNull();
        expect(await userRepository.findById(canceled.id)).not.toBeNull();
    });

    it('keeps the original date and adds no second row', async () => {
        const user = await createUser({ email: 'dated@example.com' });
        await eraseAsScheduled(user);
        const original = new Date(Date.now() - 3 * DAY);
        await backdate(user.id, 'erased', original);
        await restoreFromSnapshot(user.id, 'dated@example.com');

        await reapplyErasures({ since: new Date(Date.now() - 5 * DAY) });

        const rows = await rowsOf(user.id);
        expect(rows).toHaveLength(1);
        expect(rows[0].at).toEqual(original);
    });

    it('dates the row, and its expiry, by the original erasure when the row is written afresh', async () => {
        const user = await createUser({ email: 'fresh-row@example.com' });
        const original = new Date(Date.now() - 3 * DAY);

        await accountUserService.eraseAgain(user.id, original, systemCallerContext('User'));

        const rows = await rowsOf(user.id);
        expect(rows).toHaveLength(1);
        expect(rows[0].at).toEqual(original);
        expect(rows[0].expiresAt.getTime() - original.getTime()).toBe(220 * DAY);
    });

    it('counts an account the restored database never held, and a second run changes nothing', async () => {
        const user = await createUser({ email: 'never-restored@example.com' });
        await eraseAsScheduled(user);
        const since = new Date(Date.now() - DAY);

        const first = await reapplyErasures({ since });
        const second = await reapplyErasures({ since });

        expect(first.alreadyGone).toEqual([user.id]);
        expect(countsOf(first)).toEqual(
            expect.objectContaining({ erased: 0, rescheduled: 0, unscheduled: 0, failed: 0 })
        );
        expect(second).toEqual(first);
    });

    it('counts a failed erasure, leaves the account for the next run, and then finishes it', async () => {
        const user = await createUser({ email: 'stubborn@example.com' });
        await eraseAsScheduled(user);
        await restoreFromSnapshot(user.id, 'stubborn@example.com');
        const since = new Date(Date.now() - DAY);
        const failure = new Error('simulated');
        jest.spyOn(accountUserService, 'eraseAgain').mockRejectedValueOnce(failure);
        const errors = jest.spyOn(logger, 'error').mockImplementation(() => logger);

        const failed = await reapplyErasures({ since });
        expect(failed.failed).toEqual([user.id]);
        // The error itself, never its text: only then can the logger clean what it quotes.
        expect(errors).toHaveBeenCalledWith(expect.objectContaining({ error: failure }));
        errors.mockRestore();
        expect(await userRepository.findById(user.id)).not.toBeNull();

        const retried = await reapplyErasures({ since });
        expect(retried.erased).toEqual([user.id]);
        expect(await userRepository.findById(user.id)).toBeNull();
    });

    it('writes the restoration log: who restored, which snapshot, how many', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const user = await createUser({ email: 'logged@example.com' });
        await eraseAsScheduled(user);
        await restoreFromSnapshot(user.id, 'logged@example.com');
        auditSpy.mockClear();

        await reapplyErasures({
            since: new Date(Date.now() - DAY),
            by: 'andrea',
            snapshot: 'abc123'
        });

        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accountAuditActions.AUTH_ERASURES_REAPPLIED,
                outcome: 'success',
                metadata: expect.objectContaining({
                    by: 'andrea',
                    snapshot: 'abc123',
                    erased: [user.id],
                    failed: []
                })
            })
        );
    });

    it('leaves the ledger itself as it found it', async () => {
        const user = await createUser({ email: 'ledger-intact@example.com' });
        await eraseAsScheduled(user);
        await restoreFromSnapshot(user.id, 'ledger-intact@example.com');
        const before = await ledger();

        await reapplyErasures({ since: new Date(Date.now() - DAY) });

        expect(await ledger()).toEqual(before);
    });
});

/** A ledger row as `recordSchedule` / `recordCancellation` write it. */
const plantRow = (userId: string, kind: 'scheduled' | 'canceled', at: Date, purgeAt?: Date) =>
    erasureLedgerModel.create({
        userId,
        kind,
        at,
        ...(purgeAt ? { purgeAt } : {}),
        expiresAt: new Date(at.getTime() + 220 * DAY)
    });

/** What the restored snapshot shows: the account locked by its owner. */
const lockedInSnapshot = (email: string, purgeAt: Date) =>
    createUser({
        email,
        deletedAt: new Date(Date.now() - 40 * DAY),
        deletedBy: 'owner',
        purgeAt
    });

/** A snapshot instant ten days back, older than any lock these cases create. */
const since = () => new Date(Date.now() - 10 * DAY);

describe('reapplyErasures — deletion locks', () => {
    it('clears a lock the owner canceled after the snapshot, even when its purgeAt has passed', async () => {
        const user = await lockedInSnapshot(
            'canceled-late@example.com',
            new Date(Date.now() - DAY)
        );
        await plantRow(user.id, 'canceled', new Date(Date.now() - 2 * DAY));

        const report = await reapplyErasures({ since: since() });

        expect(report.unscheduled).toEqual([user.id]);
        const reloaded = await userRepository.findById(user.id);
        expect(reloaded!.purgeAt).toBeUndefined();
        expect(reloaded!.deletedBy).toBeUndefined();
        expect(reloaded!.deletedAt).toBeUndefined();
    });

    it('locks an account the owner scheduled after the snapshot, at the stored purgeAt', async () => {
        const user = await createUser({ email: 'asked-late@example.com' });
        const requestedAt = new Date(Date.now() - 3 * DAY);
        const stored = new Date(Date.now() + 5 * DAY);
        await plantRow(user.id, 'scheduled', requestedAt, stored);

        const report = await reapplyErasures({ since: since() });

        expect(report.rescheduled).toEqual([user.id]);
        const reloaded = await userRepository.findById(user.id);
        expect(reloaded!.purgeAt).toEqual(stored);
        expect(reloaded!.deletedBy).toBe('owner');
        expect(reloaded!.deletedAt).toEqual(requestedAt);
        // The request ended every session, so a restore must not bring old tokens back.
        expect(reloaded!.tokensValidAfter).toEqual(requestedAt);
    });

    it('keeps an account scheduled when the owner canceled and then asked again', async () => {
        const user = await createUser({ email: 'asked-twice@example.com' });
        const stored = new Date(Date.now() + 9 * DAY);
        await plantRow(user.id, 'canceled', new Date(Date.now() - 5 * DAY));
        await plantRow(user.id, 'scheduled', new Date(Date.now() - 1 * DAY), stored);

        await reapplyErasures({ since: since() });

        const reloaded = await userRepository.findById(user.id);
        expect(reloaded!.deletedBy).toBe('owner');
        expect(reloaded!.purgeAt).toEqual(stored);
    });

    it('lets erased win over a later cancel or schedule', async () => {
        const user = await createUser({ email: 'erased-wins@example.com' });
        await eraseAsScheduled(user);
        await restoreFromSnapshot(user.id, 'erased-wins@example.com');
        await plantRow(user.id, 'canceled', new Date(Date.now() + 1000));
        await plantRow(
            user.id,
            'scheduled',
            new Date(Date.now() + 2000),
            new Date(Date.now() + DAY)
        );

        const report = await reapplyErasures({ since: since() });

        expect(report.erased).toEqual([user.id]);
        expect(await userRepository.findById(user.id)).toBeNull();
    });

    it('does not lock an account the owner scheduled and canceled after the snapshot', async () => {
        const user = await createUser({ email: 'both-late@example.com' });
        await plantRow(
            user.id,
            'scheduled',
            new Date(Date.now() - 4 * DAY),
            new Date(Date.now() + DAY)
        );
        await plantRow(user.id, 'canceled', new Date(Date.now() - 2 * DAY));

        const report = await reapplyErasures({ since: since() });

        expect(report.unchanged).toEqual([user.id]);
        expect((await userRepository.findById(user.id))!.purgeAt).toBeUndefined();
    });

    it('leaves a staff or reaper soft delete alone when clearing a lock', async () => {
        const staff = await createUser({
            email: 'staff-deleted@example.com',
            deletedAt: new Date(Date.now() - 3 * DAY)
        });
        const reaper = await createUser({
            email: 'reaper-deleted@example.com',
            deletedAt: new Date(Date.now() - 3 * DAY),
            deletedBy: 'reaper'
        });
        await plantRow(staff.id, 'canceled', new Date(Date.now() - DAY));
        await plantRow(reaper.id, 'canceled', new Date(Date.now() - DAY));

        const report = await reapplyErasures({ since: since() });

        expect(report.unchanged.toSorted()).toEqual([staff.id, reaper.id].toSorted());
        expect((await userRepository.findById(staff.id))!.deletedAt).toBeInstanceOf(Date);
        const reaped = await userRepository.findById(reaper.id);
        expect(reaped!.deletedAt).toBeInstanceOf(Date);
        expect(reaped!.deletedBy).toBe('reaper');
    });

    it('does nothing on a second run', async () => {
        const late = await createUser({ email: 'second-run-a@example.com' });
        await plantRow(
            late.id,
            'scheduled',
            new Date(Date.now() - DAY),
            new Date(Date.now() + DAY)
        );
        const kept = await lockedInSnapshot('second-run-b@example.com', new Date(Date.now() - DAY));
        await plantRow(kept.id, 'canceled', new Date(Date.now() - 2 * DAY));
        await reapplyErasures({ since: since() });

        const again = await reapplyErasures({ since: since() });

        expect(countsOf(again)).toEqual(
            expect.objectContaining({ rescheduled: 0, unscheduled: 0, failed: 0, unchanged: 2 })
        );
    });

    it('stores the promised purgeAt when the owner schedules, and an older event never overwrites a newer one', async () => {
        const user = await createUser({ email: 'promised@example.com', verifiedAt: new Date() });

        const schedule = await accountService.scheduleAccountDeletion(user, sessionCallerContext);
        // A stale write (an older request arriving late) must not move the stored date.
        await recordSchedule(user.id, new Date(schedule.requestedAt.getTime() - DAY), new Date(0));

        const rows = await rowsOf(user.id);
        expect(rows).toHaveLength(1);
        expect(rows[0]).toEqual(
            expect.objectContaining({
                kind: 'scheduled',
                at: schedule.requestedAt,
                purgeAt: schedule.purgeAt
            })
        );
    });
});

describe('the lock and its ledger row commit together', () => {
    it('writes no lock when the ledger row fails (scheduling)', async () => {
        const user = await createUser({
            email: 'sched-rollback@example.com',
            verifiedAt: new Date()
        });
        jest.spyOn(erasureLedgerRepository, 'upsert').mockRejectedValueOnce(new Error('simulated'));

        await expect(
            accountService.scheduleAccountDeletion(user, sessionCallerContext)
        ).rejects.toThrow('simulated');

        const reloaded = await userRepository.findById(user.id);
        expect(reloaded!.purgeAt).toBeUndefined();
        expect(reloaded!.deletedBy).toBeUndefined();
        expect(await rowsOf(user.id)).toEqual([]);
    });

    it('keeps the lock when the ledger row fails (owner cancel, by link)', async () => {
        const user = await lockedInSnapshot(
            'cancel-rollback@example.com',
            new Date(Date.now() + 5 * DAY)
        );
        await plantToken(user.id, 'account-restore', 'restore-link', { ttlMs: 5 * DAY });
        jest.spyOn(erasureLedgerRepository, 'upsert').mockRejectedValueOnce(new Error('simulated'));

        await expect(restoreAccountByLink('restore-link', testCallerContext)).rejects.toThrow(
            'simulated'
        );

        const reloaded = await userRepository.findById(user.id);
        expect(reloaded!.deletedBy).toBe('owner');
        expect(await rowsOf(user.id)).toEqual([]);
        // The link was spent in the same transaction, so it is still good for a retry.
        expect(await tokenRowsOf(user.id)).toHaveLength(1);
    });

    it('dates a staff cancel by the event, so a late retry does not re-date it', async () => {
        const user = await createUser({
            email: 'staff-cancel@example.com',
            verifiedAt: new Date()
        });
        const canceledAt = new Date(Date.now() - 2 * DAY);

        await handleRestoredByStaff(user.id, canceledAt);

        const rows = await rowsOf(user.id);
        expect(rows.map((row) => [row.kind, row.at])).toEqual([['canceled', canceledAt]]);
    });
});

describe('restore doors take only the system caller', () => {
    it('refuses restoreDeletionState and eraseAgain for any other caller', async () => {
        const user = await createUser({ email: 'not-system@example.com' });

        expect(() =>
            accountUserService.restoreDeletionState(user.id, null, testCallerContext)
        ).toThrow('system caller');
        expect(() => accountUserService.eraseAgain(user.id, new Date(), testCallerContext)).toThrow(
            'system caller'
        );
        expect(await userRepository.findById(user.id)).not.toBeNull();
    });

    it('audits a lock it changes, and only a change', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const user = await lockedInSnapshot('audited@example.com', new Date(Date.now() + DAY));
        const system = systemCallerContext('User');

        await accountUserService.restoreDeletionState(user.id, null, system);
        await accountUserService.restoreDeletionState(user.id, null, system);

        const actions = auditSpy.mock.calls.map(([event]) => (event as { action: string }).action);
        expect(actions.filter((a) => a === 'system.user.deletion_lock_restored')).toHaveLength(1);
    });
});

/** A held mail job addressed to `to`. */
const mailTo = (to: string) => holdJob('worker.email.send', { request: { to }, templateName: 'x' });

describe('the final pass over held jobs', () => {
    it('removes a job that step 4 itself let into the queue, and logs its id, never the address', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const user = await createUser({ email: 'late@example.com' });
        await eraseAsScheduled(user);
        await restoreFromSnapshot(user.id, 'late@example.com');
        // A restored pending outbox row is re-sent by step 4; its handler holds a mail for the address.
        markDomainEventsWired();
        onDomainEvent('user.erased', () => mailTo('late@example.com'));
        auditSpy.mockClear();

        const report = await reapplyErasures({ since: new Date(Date.now() - DAY) });

        expect(await jobModel.countDocuments().exec()).toBe(0);
        expect(report.heldJobsRemoved).toHaveLength(1);
        const logged = JSON.stringify(
            auditSpy.mock.calls
                .map(([event]) => event)
                .find(({ action }) => action === accountAuditActions.AUTH_ERASURES_REAPPLIED)
        );
        expect(logged).toContain(report.heldJobsRemoved[0]);
        expect(logged).not.toContain('late@example.com');
    });

    it('leaves another person’s job alone', async () => {
        const user = await createUser({ email: 'late@example.com' });
        await eraseAsScheduled(user);
        await restoreFromSnapshot(user.id, 'late@example.com');
        markDomainEventsWired();
        onDomainEvent('user.erased', () => mailTo('late@example.com'));
        await mailTo('bystander@example.com');

        await reapplyErasures({ since: new Date(Date.now() - DAY) });

        expect(await jobModel.find().lean().exec()).toMatchObject([
            { payload: { request: { to: 'bystander@example.com' } } }
        ]);
    });

    it('still writes the restoration-log row, as a failure, when a sweep throws', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const user = await createUser({ email: 'sweep-fails@example.com' });
        await eraseAsScheduled(user);
        await restoreFromSnapshot(user.id, 'sweep-fails@example.com');
        const failure = new Error('simulated');
        jest.spyOn(accountUserService, 'purgeHeldJobsOf').mockRejectedValueOnce(failure);
        const errors = jest.spyOn(logger, 'error').mockImplementation(() => logger);
        auditSpy.mockClear();

        const report = await reapplyErasures({ since: new Date(Date.now() - DAY) });

        expect(report.failed).toEqual([user.id]);
        expect(errors).toHaveBeenCalledWith(expect.objectContaining({ error: failure }));
        errors.mockRestore();
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: accountAuditActions.AUTH_ERASURES_REAPPLIED,
                outcome: 'failure'
            })
        );
    });

    it('finds nothing to remove when no account was erased again', async () => {
        await mailTo('bystander@example.com');

        const report = await reapplyErasures({ since: new Date(Date.now() - DAY) });

        expect(report.heldJobsRemoved).toEqual([]);
        expect(await jobModel.countDocuments().exec()).toBe(1);
    });
});
