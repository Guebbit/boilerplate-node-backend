/**
 * @module
 * The writes and reads behind `reap:unverified-accounts`: each condition with an account just
 * inside and just outside it. Only the job's own lock is ever opened or erased, and a date it
 * wrote is never moved earlier.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { outboxEventModel } from '@kernel/outbox';
import { systemCallerContext } from '@kernel/permissions';
import * as auditPort from '@infrastructure/observability/audit';
import { withTransaction } from '@infrastructure/runtime/database';
import { observePort } from '@tests/ports';
import { createUser } from '@modules/users/tests/factories';
import type { UserOverrides } from '@modules/users/factories';
import { accountUserService } from '../../friends/account';
import { userModel } from '../../model';
import { usersAuditActions } from '../../audit';

// `tests/support/ports.ts`: `observePort` needs a plain `jest.fn()` to hand out.
jest.mock('@infrastructure/observability/audit', () =>
    jest.requireActual<typeof import('@tests/ports')>('@tests/ports').auditPortMock()
);

setupTestDb();

/** The moment every read and write of this file is asked about. */
const NOW = new Date('2026-03-10T12:00:00Z');

/** A day before it. */
const BEFORE = new Date('2026-03-09T12:00:00Z');

/** Two days after it. */
const AFTER = new Date('2026-03-12T12:00:00Z');

/** The erasure date a lock made now is given. */
const ERASE_AT = new Date('2026-04-09T12:00:00Z');

/** Just outside every "has it come" condition. */
const A_MOMENT_LATER = new Date(NOW.getTime() + 1);

/** Where a reminder moves a lock that is too close. */
const A_DAY_LATER = new Date('2026-03-11T12:00:00Z');

/** An account with a clock, open and unconfirmed unless the overrides say otherwise. */
const account = (name: string, overrides: UserOverrides = {}, role?: string) =>
    createUser(
        {
            email: `${name}@unverified.test`,
            username: name,
            unverifiedDueAt: AFTER,
            ...overrides
        },
        role
    );

/** An account this job locked: deleted by `unverified`, its date the erasure. */
const lockedByUs = (name: string, overrides: UserOverrides = {}) =>
    account(name, {
        deletedAt: BEFORE.toISOString(),
        deletedBy: 'unverified',
        ...overrides
    });

/** What is stored, `+pendingEmail` aside. */
const stored = (id: string) => userModel.findById(id).orFail().exec();

/** One field of what is stored. */
const field = <TKey extends keyof Awaited<ReturnType<typeof stored>>>(id: string, key: TKey) =>
    stored(id).then((user) => user[key]);

/** The names of the accounts a read lists. */
const namesOf = (accounts: { username: string }[]) =>
    accounts.map(({ username }) => username).toSorted();

/** Every `user.removed` row written. */
const removedRows = () => outboxEventModel.countDocuments({ name: 'user.removed' }).exec();

/** The job's own caller. */
const context = systemCallerContext('User');

/** An account with no clock yet. */
const without = (name: string, overrides: UserOverrides = {}, role?: string) =>
    account(name, { unverifiedDueAt: undefined, ...overrides }, role);

/** Claims the reminder due now, as the job does. */
const claim = (id: string) =>
    withTransaction((session) => accountUserService.claimUnverifiedReminder(id, NOW, session));

/** Moves the lock date, as a corrected address does. */
const postpone = (id: string, until: Date) =>
    withTransaction((session) => accountUserService.postponeUnverified(id, until, session));

/** Runs what a proof of the address runs, on a freshly loaded account. */
const end = (id: string) =>
    stored(id).then((user) =>
        withTransaction((session) => accountUserService.endUnverifiedClock(user, session))
    );

describe('forgetUnverifiedClocks(false) — whose clock is let go', () => {
    it('keeps an open account and our own lock', async () => {
        const open = await account('open');
        const ours = await lockedByUs('ours');

        await accountUserService.forgetUnverifiedClocks(false);

        await expect(field(open.id, 'unverifiedDueAt')).resolves.toEqual(AFTER);
        await expect(field(ours.id, 'unverifiedDueAt')).resolves.toEqual(AFTER);
    });

    it('lets go of a banned account and of every lock that is not ours', async () => {
        const banned = await account('banned', { active: false });
        const staff = await account('staff', { deletedAt: BEFORE.toISOString() });
        const reaper = await account('reaper', {
            deletedAt: BEFORE.toISOString(),
            deletedBy: 'reaper'
        });
        const owner = await account('owner', {
            deletedAt: BEFORE.toISOString(),
            deletedBy: 'owner',
            purgeAt: AFTER
        });

        await accountUserService.forgetUnverifiedClocks(false);

        for (const { id } of [banned, staff, reaper, owner])
            await expect(field(id, 'unverifiedDueAt')).resolves.toBeUndefined();
        // Their locks are not ours to open.
        await expect(field(reaper.id, 'deletedBy')).resolves.toBe('reaper');
        await expect(field(owner.id, 'deletedBy')).resolves.toBe('owner');
    });

    it('hands our lock to staff once the account is banned: still locked, no longer ours', async () => {
        const banned = await lockedByUs('banned', { active: false });

        await accountUserService.forgetUnverifiedClocks(false);

        const after = await stored(banned.id);
        expect(after.deletedAt).toEqual(BEFORE);
        expect(after.deletedBy).toBeUndefined();
        expect(after.unverifiedDueAt).toBeUndefined();
    });
});

describe('forgetUnverifiedClocks(true) — switched off', () => {
    it('forgets every open account, banned included, and leaves the locked ones', async () => {
        const open = await account('open', { unverifiedRemindersDue: [BEFORE] });
        const banned = await account('banned', { active: false });
        const ours = await lockedByUs('ours');

        await accountUserService.forgetUnverifiedClocks(true);

        const afterOpen = await stored(open.id);
        expect(afterOpen.unverifiedDueAt).toBeUndefined();
        expect(afterOpen.unverifiedRemindersDue).toBeUndefined();
        await expect(field(banned.id, 'unverifiedDueAt')).resolves.toBeUndefined();
        await expect(field(ours.id, 'unverifiedDueAt')).resolves.toEqual(AFTER);
        await expect(field(ours.id, 'deletedBy')).resolves.toBe('unverified');
    });
});

describe('starting a clock', () => {
    it('lists only an open, unconfirmed customer with no date yet', async () => {
        await without('plain');
        await without('confirmed', { verifiedAt: BEFORE.toISOString() });
        await without('banned', { active: false });
        await without('deleted', { deletedAt: BEFORE.toISOString() });
        await without('employee', {}, 'manager');
        await account('counting');

        expect(namesOf(await accountUserService.findUnverifiedWithoutClock())).toEqual(['plain']);
    });

    it('stores both dates, and never over a clock already running or a confirmed account', async () => {
        const plain = await without('plain');
        const running = await account('running');
        const confirmed = await without('confirmed', { verifiedAt: BEFORE.toISOString() });
        const dates = { unverifiedDueAt: NOW, unverifiedRemindersDue: [BEFORE] };

        for (const { id } of [plain, running, confirmed])
            await accountUserService.startUnverifiedClock(id, dates);

        await expect(field(plain.id, 'unverifiedDueAt')).resolves.toEqual(NOW);
        await expect(field(plain.id, 'unverifiedRemindersDue')).resolves.toEqual([BEFORE]);
        await expect(field(running.id, 'unverifiedDueAt')).resolves.toEqual(AFTER);
        await expect(field(confirmed.id, 'unverifiedDueAt')).resolves.toBeUndefined();
    });
});

describe('a reminder', () => {
    it('is due from its own moment, not before, and only for an open, unconfirmed customer', async () => {
        const due = { unverifiedRemindersDue: [NOW] };
        await account('due', due);
        await account('early', { unverifiedRemindersDue: [A_MOMENT_LATER] });
        await account('banned', { ...due, active: false });
        await account('confirmed', { ...due, verifiedAt: BEFORE.toISOString() });
        await account('employee', due, 'manager');
        await lockedByUs('locked', due);

        expect(namesOf(await accountUserService.findUnverifiedReminderDue(NOW))).toEqual(['due']);
    });

    it('takes every passed reminder at once, keeps the later ones and hands back the new address', async () => {
        const user = await account('two', {
            unverifiedRemindersDue: [BEFORE, NOW, AFTER],
            pendingEmail: 'new@unverified.test'
        });

        const claimed = await claim(user.id);

        expect(claimed?.pendingEmail).toBe('new@unverified.test');
        await expect(field(user.id, 'unverifiedRemindersDue')).resolves.toEqual([AFTER]);
    });

    it('moves a lock that is closer than a day to a day from now, and no other', async () => {
        const close = await account('close', {
            unverifiedDueAt: NOW,
            unverifiedRemindersDue: [BEFORE]
        });
        const far = await account('far', { unverifiedRemindersDue: [BEFORE] });

        await expect(claim(close.id).then((user) => user?.unverifiedDueAt)).resolves.toEqual(
            A_DAY_LATER
        );
        await expect(claim(far.id).then((user) => user?.unverifiedDueAt)).resolves.toEqual(AFTER);
    });

    it('is claimed once', async () => {
        const user = await account('once', { unverifiedRemindersDue: [BEFORE] });

        expect(await claim(user.id)).not.toBeNull();
        expect(await claim(user.id)).toBeNull();
    });
});

describe('the lock', () => {
    it('is due from its own moment, and only for an open, unconfirmed customer', async () => {
        const due = { unverifiedDueAt: NOW };
        await account('due', due);
        await account('early', { unverifiedDueAt: A_MOMENT_LATER });
        await account('banned', { ...due, active: false });
        await account('confirmed', { ...due, verifiedAt: BEFORE.toISOString() });
        await account('employee', due, 'manager');
        await lockedByUs('locked', due);

        // Staff are listed too: the lock itself takes them off the clock.
        expect(namesOf(await accountUserService.findUnverifiedToLock(NOW))).toEqual([
            'due',
            'employee'
        ]);
    });

    it('locks as `unverified`, ends the sessions and announces the removal once', async () => {
        const auditSpy = observePort(auditPort.emitAuditEvent);
        const user = await account('lockme', {
            unverifiedDueAt: NOW,
            unverifiedRemindersDue: [BEFORE]
        });
        const lock = () => accountUserService.lockUnverified(user, ERASE_AT, context, NOW);

        expect(await lock()).toBe(true);
        expect(await lock()).toBe(false);

        const after = await stored(user.id);
        expect(after.deletedAt).toEqual(NOW);
        expect(after.deletedBy).toBe('unverified');
        expect(after.unverifiedDueAt).toEqual(ERASE_AT);
        expect(after.unverifiedRemindersDue).toBeUndefined();
        expect(after.tokensValidAfter?.getTime()).toBeGreaterThanOrEqual(NOW.getTime());
        expect(await removedRows()).toBe(1);
        // How staff tell this lock from the others.
        expect(auditSpy).toHaveBeenCalledTimes(1);
        expect(auditSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                action: usersAuditActions.SYSTEM_USER_SOFT_DELETED,
                outcome: 'success',
                targetType: 'user',
                targetId: user.id,
                metadata: expect.objectContaining({ reason: 'unverified' })
            })
        );
    });

    it('leaves an account that got a staff role after it was listed, and drops its date', async () => {
        const user = await account('promoted', { unverifiedDueAt: NOW }, 'manager');

        expect(await accountUserService.lockUnverified(user, ERASE_AT, context, NOW)).toBe(false);

        const after = await stored(user.id);
        expect(after.deletedAt).toBeUndefined();
        expect(after.unverifiedDueAt).toBeUndefined();
        expect(await removedRows()).toBe(0);
    });

    it('does not lock an account confirmed after it was listed', async () => {
        const user = await account('late', { unverifiedDueAt: NOW });
        await userModel.updateOne({ _id: user.id }, { $set: { verifiedAt: NOW } }).exec();

        expect(await accountUserService.lockUnverified(user, ERASE_AT, context, NOW)).toBe(false);
        await expect(field(user.id, 'deletedAt')).resolves.toBeUndefined();
    });
});

describe('the erasure', () => {
    const due = { unverifiedDueAt: NOW };

    it('lists only our own lock whose date has passed', async () => {
        await lockedByUs('due', due);
        await lockedByUs('early', { unverifiedDueAt: A_MOMENT_LATER });
        await lockedByUs('banned', { ...due, active: false });
        await lockedByUs('confirmed', { ...due, verifiedAt: BEFORE.toISOString() });
        await account('stafflock', { ...due, deletedAt: BEFORE.toISOString() });
        await account('open', due);

        expect(namesOf(await accountUserService.findUnverifiedToErase(NOW))).toEqual(['due']);
    });

    it('erases once, also when the date is this very moment', async () => {
        const user = await lockedByUs('gone', due);
        const erase = () => accountUserService.eraseUnverified(user, context, NOW);

        expect(await erase()).toBe(true);
        expect(await userModel.countDocuments({ _id: user.id }).exec()).toBe(0);
        expect(await erase()).toBe(false);
    });

    it('does not erase an account opened after it was listed', async () => {
        const user = await lockedByUs('opened', due);
        await withTransaction((session) => accountUserService.endUnverifiedClock(user, session));

        expect(await accountUserService.eraseUnverified(user, context, NOW)).toBe(false);
        expect(await userModel.countDocuments({ _id: user.id }).exec()).toBe(1);
    });
});

describe('postponeUnverified', () => {
    it('moves the date later, never earlier, and answers the stored date', async () => {
        const user = await account('later', { unverifiedDueAt: NOW });

        expect(await postpone(user.id, AFTER)).toEqual(AFTER);
        expect(await postpone(user.id, BEFORE)).toEqual(AFTER);
    });

    it('gives an account without a clock none', async () => {
        const user = await account('none', { unverifiedDueAt: undefined });

        expect(await postpone(user.id, AFTER)).toBeUndefined();
        await expect(field(user.id, 'unverifiedDueAt')).resolves.toBeUndefined();
    });
});

describe('endUnverifiedClock', () => {
    it('opens our own lock and drops both dates', async () => {
        const user = await lockedByUs('ours', { unverifiedRemindersDue: [AFTER] });

        await end(user.id);

        const after = await stored(user.id);
        expect(after.deletedAt).toBeUndefined();
        expect(after.deletedBy).toBeUndefined();
        expect(after.unverifiedDueAt).toBeUndefined();
        expect(after.unverifiedRemindersDue).toBeUndefined();
    });

    it.each([
        ['staff', {}],
        ['reaper', { deletedBy: 'reaper' as const }],
        ['owner', { deletedBy: 'owner' as const, purgeAt: AFTER }]
    ])('keeps the lock %s made, and only drops the dates', async (name, lock) => {
        const user = await account(name, { deletedAt: BEFORE.toISOString(), ...lock });

        await end(user.id);

        const after = await stored(user.id);
        expect(after.deletedAt).toEqual(BEFORE);
        expect(after.unverifiedDueAt).toBeUndefined();
    });
});
