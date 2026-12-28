/**
 * @module
 * The inactivity reaper's stage order, through the real services and a real database: minimise
 * whatever each dial asks for, warn once, soft delete only after the grace that follows the
 * warning, hard delete only after the grace that follows the soft delete — and never two steps in
 * one run. The candidates each stage lists are `users/tests/integration/reaper.test.ts`'s.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { callerContextAs } from '@tests/callers';
import { accessService } from '@modules/access';
import { userService } from '@modules/users';
import { createUser } from '@modules/users/tests/factories';
import mongoose, { Types } from 'mongoose';
import { reapInactiveAccounts } from '../../services/reap-inactive';

setupTestDb();

/** The moment `days` days before now. */
const daysAgo = (days: number): Date => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

/** The accounts collection, through the raw driver: this suite reads what the reaper wrote, deleted or not. */
const users = () => mongoose.connection.collection('users');

/** Backdates an account, with whatever the case needs on top. */
const backdate = (id: string, fields: Record<string, unknown> = {}) =>
    users().updateOne(
        { _id: new Types.ObjectId(id) },
        { $set: { createdAt: daysAgo(400), ...fields } }
    );

/** What the reaper has written on an account, or `null` once it is gone. */
const stateOf = (id: string) =>
    users().findOne<{
        inactivityWarnedAt?: Date;
        inactivityMinimisedAt?: Date;
        deletedAt?: Date;
        deletedBy?: string;
    }>({ _id: new Types.ObjectId(id) });

beforeEach(() => {
    setEnvironment({ NODE_MAIL_TRANSPORT: 'outbox' });
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('reapInactiveAccounts', () => {
    it('warns an inactive customer once, and neither deletes them in the same run', async () => {
        const user = await createUser({ email: 'quiet@reaper.test' }, 'customer');
        await backdate(user.id);

        const firstRun = await reapInactiveAccounts({ inactiveDays: 365, minimiseDays: 0 });
        const afterFirst = await stateOf(user.id);
        const secondRun = await reapInactiveAccounts({ inactiveDays: 365, minimiseDays: 0 });
        const afterSecond = await stateOf(user.id);

        expect(firstRun).toEqual({ minimised: 0, warned: 1, softDeleted: 0, hardDeleted: 0 });
        expect(secondRun.warned).toBe(0);
        expect(afterFirst?.inactivityWarnedAt).toBeDefined();
        expect(afterFirst?.deletedAt).toBeUndefined();
        // The grace runs from the warning, so a second run straight after changes nothing.
        expect(afterSecond?.deletedAt).toBeUndefined();
        expect(afterSecond?.inactivityWarnedAt).toEqual(afterFirst?.inactivityWarnedAt);
    });

    it('soft deletes an account still quiet a grace after its warning, marking it the reaper’s', async () => {
        const user = await createUser({ email: 'warned@reaper.test' }, 'customer');
        await backdate(user.id, { inactivityWarnedAt: daysAgo(31) });

        const counts = await reapInactiveAccounts({ inactiveDays: 365, minimiseDays: 0 });

        expect(counts.softDeleted).toBe(1);
        const state = await stateOf(user.id);
        expect(state?.deletedAt).toBeDefined();
        expect(state?.deletedBy).toBe('reaper');
    });

    it('does not lock a restored account again, neither that night nor after the warning grace', async () => {
        const user = await createUser({ email: 'restored@reaper.test' }, 'customer');
        await backdate(user.id, { inactivityWarnedAt: daysAgo(31) });
        const dials = { inactiveDays: 365, minimiseDays: 0 };
        await reapInactiveAccounts(dials);
        await userService.restoreById(user.id, callerContextAs('admin'));

        const thatNight = await reapInactiveAccounts(dials);
        // Past the grace a warning would give: a warning repeated that night would lock it now.
        const later = Date.now() + 31 * 24 * 60 * 60 * 1000;
        jest.spyOn(Date, 'now').mockReturnValue(later);
        const afterGrace = await reapInactiveAccounts(dials);

        expect(thatNight).toEqual({ minimised: 0, warned: 0, softDeleted: 0, hardDeleted: 0 });
        expect(afterGrace).toEqual({ minimised: 0, warned: 0, softDeleted: 0, hardDeleted: 0 });
        const state = await stateOf(user.id);
        expect(state?.deletedAt).toBeUndefined();
    });

    it('leaves out of its count an account that gained a staff role after the read', async () => {
        const raced = await createUser({ email: 'raced@reaper.test' }, 'customer');
        const plain = await createUser({ email: 'plain@reaper.test' }, 'customer');
        await backdate(raced.id, { inactivityWarnedAt: daysAgo(31) });
        await backdate(plain.id, { inactivityWarnedAt: daysAgo(31) });
        // The role lands between the reaper's customers-only read and the delete door's own check.
        jest.spyOn(accessService, 'holdsStaffRole').mockImplementation((id) =>
            Promise.resolve(id === raced.id)
        );

        const counts = await reapInactiveAccounts({ inactiveDays: 365, minimiseDays: 0 });

        expect(counts.softDeleted).toBe(1);
        const [racedState, plainState] = await Promise.all([stateOf(raced.id), stateOf(plain.id)]);
        expect(racedState?.deletedAt).toBeUndefined();
        expect(plainState?.deletedAt).toBeDefined();
    });

    it('hard deletes a reaper soft delete a grace later', async () => {
        const user = await createUser({ email: 'gone@reaper.test' }, 'customer');
        await backdate(user.id, { deletedBy: 'reaper', deletedAt: daysAgo(31) });

        const counts = await reapInactiveAccounts({ inactiveDays: 365, minimiseDays: 0 });

        expect(counts.hardDeleted).toBe(1);
        expect(await stateOf(user.id)).toBeNull();
    });

    it('minimises on its own dial, and deletes nothing while the deletion dial is off', async () => {
        const user = await createUser({ email: 'minimal@reaper.test' }, 'customer');
        await backdate(user.id, { inactivityWarnedAt: daysAgo(100) });

        const counts = await reapInactiveAccounts({ inactiveDays: 0, minimiseDays: 30 });

        expect(counts).toEqual({ minimised: 1, warned: 0, softDeleted: 0, hardDeleted: 0 });
        const state = await stateOf(user.id);
        expect(state?.inactivityMinimisedAt).toBeDefined();
        expect(state?.deletedAt).toBeUndefined();
    });

    it('does nothing while both dials are off', async () => {
        const user = await createUser({ email: 'off@reaper.test' }, 'customer');
        await backdate(user.id);

        await reapInactiveAccounts({ inactiveDays: 0, minimiseDays: 0 });

        const state = await stateOf(user.id);
        expect(state?.inactivityWarnedAt).toBeUndefined();
        expect(state?.inactivityMinimisedAt).toBeUndefined();
    });
});
