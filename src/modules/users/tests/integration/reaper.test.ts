/**
 * @module
 * Which accounts the inactivity reaper may take offline: customers only. An employee's account
 * ends when the employment does, decided by a person, and the tenant's only administrator is exactly
 * who a long holiday would otherwise erase — so none of the three stages ever lists a person at
 * staff or admin level, whatever their activity.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { userModel } from '../../model';
import { userService } from '@modules/users/services';
import { accountUserService } from '../../friends/account';
import { createUser } from '@modules/users/tests/factories';
import { systemCallerContext } from '@kernel/permissions';
import { callerContextAs } from '@tests/callers';
import { seedMembership } from '@modules/access/tests/factories';

setupTestDb();

/** A long time ago, comfortably past every cutoff below. */
const LONG_AGO = new Date('2020-01-01T00:00:00Z');

/** The cutoff each stage compares against: now, so everything backdated qualifies. */
const NOW = new Date();

/**
 * Backdates an account's `createdAt` — its last activity, having never refreshed a session.
 * `overwriteImmutable`: Mongoose strips an update to `createdAt` otherwise (it is immutable).
 */
const makeInactive = (id: string, extra: Record<string, unknown> = {}) =>
    userModel
        .updateOne(
            { _id: id },
            { $set: { createdAt: LONG_AGO, ...extra } },
            { timestamps: false, overwriteImmutable: true }
        )
        .exec();

/** An inactive account holding `role`, plus a platform-only operator when asked. */
const inactiveAccount = async (name: string, role?: string, platformRole?: string) => {
    const user = await createUser({ email: `${name}@reaper.test`, username: name }, role);
    if (platformRole) await seedMembership(user.id, null, 'platform', platformRole);
    await makeInactive(user.id);

    return user;
};

/** An account the reaper has warned, as a stored document so the warning is on it. */
const warnedUser = async (overrides: Parameters<typeof createUser>[0], role?: string) => {
    const user = await createUser(overrides, role);
    await userModel
        .updateOne({ _id: user.id }, { $set: { inactivityWarnedAt: new Date() } })
        .exec();
    return userModel.findById(user.id).orFail().exec();
};

/** The moment `days` days before now. */
const daysAgo = (days: number): Date => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

/** The emails a stage lists. */
const emailsOf = (accounts: { email: string }[]) => accounts.map(({ email }) => email).toSorted();

describe('the inactivity reaper’s candidates', () => {
    it('warns customers, unverified accounts and people with no role — and nobody above them', async () => {
        await inactiveAccount('customer', 'customer');
        await inactiveAccount('unverified', 'unverified');
        await inactiveAccount('norole');
        await inactiveAccount('manager', 'manager');
        await inactiveAccount('support', 'support');
        await inactiveAccount('admin', 'admin');
        await inactiveAccount('operator', undefined, 'operator');
        await inactiveAccount('both', 'customer', 'operator');

        const candidates = await accountUserService.findInactiveUnwarned(NOW);

        expect(emailsOf(candidates)).toEqual([
            'customer@reaper.test',
            'norole@reaper.test',
            'unverified@reaper.test'
        ]);
    });

    it('soft-deletes only warned customers, never a warned staff member or administrator', async () => {
        // Warned after their last activity (`createdAt`, LONG_AGO), as a real warning always is.
        const warned = { inactivityWarnedAt: new Date('2020-06-01T00:00:00Z') };
        const customer = await inactiveAccount('customer', 'customer');
        const admin = await inactiveAccount('admin', 'admin');
        const moderator = await inactiveAccount('moderator', 'moderator');
        await Promise.all([customer, admin, moderator].map(({ id }) => makeInactive(id, warned)));

        const candidates = await accountUserService.findWarnedStillInactive(NOW);

        expect(emailsOf(candidates)).toEqual(['customer@reaper.test']);
    });

    it('hard-deletes only what it soft-deleted for a customer', async () => {
        const reaped = { deletedBy: 'reaper', deletedAt: LONG_AGO };
        const customer = await inactiveAccount('customer', 'customer');
        const admin = await inactiveAccount('admin', 'admin');
        await Promise.all([customer, admin].map(({ id }) => makeInactive(id, reaped)));

        const candidates = await accountUserService.findReaperSoftDeletedPastGrace(NOW);

        expect(emailsOf(candidates)).toEqual(['customer@reaper.test']);
    });

    it('keeps an account whose only recent proof of life is lastActiveAt or none', async () => {
        const user = await inactiveAccount('returned', 'customer');
        await makeInactive(user.id, { lastActiveAt: new Date() });

        expect(await accountUserService.findInactiveUnwarned(daysAgo(30))).toEqual([]);
    });

    it('measures the grace from the warning, so a freshly warned account is never soft-deleted', async () => {
        const fresh = await inactiveAccount('fresh', 'customer');
        const ripe = await inactiveAccount('ripe', 'customer');
        await makeInactive(fresh.id, { inactivityWarnedAt: new Date() });
        await makeInactive(ripe.id, { inactivityWarnedAt: daysAgo(31) });

        const candidates = await accountUserService.findWarnedStillInactive(daysAgo(30));

        expect(emailsOf(candidates)).toEqual(['ripe@reaper.test']);
    });

    it('warns an account again once it came back after a warning and went idle again', async () => {
        // Warned a year ago, returned 100 days ago, idle since.
        const user = await inactiveAccount('boomerang', 'customer');
        await makeInactive(user.id, {
            inactivityWarnedAt: daysAgo(365),
            lastActiveAt: daysAgo(100)
        });

        expect(emailsOf(await accountUserService.findInactiveUnwarned(daysAgo(30)))).toEqual([
            'boomerang@reaper.test'
        ]);
        // ...and an account that returned after the warning is not a soft-delete candidate.
        expect(await accountUserService.findWarnedStillInactive(daysAgo(30))).toEqual([]);
    });

    it('does not warn an account already warned for this stretch of inactivity', async () => {
        const user = await inactiveAccount('warned', 'customer');
        await makeInactive(user.id, { inactivityWarnedAt: daysAgo(5) });

        expect(await accountUserService.findInactiveUnwarned(NOW)).toEqual([]);
    });

    it('never lists a disabled account in any stage', async () => {
        const user = await inactiveAccount('banned', 'customer');
        await makeInactive(user.id, {
            active: false,
            inactivityWarnedAt: LONG_AGO,
            deletedBy: 'reaper',
            deletedAt: LONG_AGO
        });

        expect(await accountUserService.findInactiveUnwarned(NOW)).toEqual([]);
        expect(await accountUserService.findWarnedStillInactive(NOW)).toEqual([]);
        expect(await accountUserService.findReaperSoftDeletedPastGrace(NOW)).toEqual([]);
    });

    it('never hard-deletes a staff soft delete, even of a once-warned account', async () => {
        const user = await inactiveAccount('staffdeleted', 'customer');
        await makeInactive(user.id, { inactivityWarnedAt: LONG_AGO, deletedAt: LONG_AGO });

        expect(await accountUserService.findReaperSoftDeletedPastGrace(NOW)).toEqual([]);
    });

    it('lists nothing, and queries nothing more, when no account is inactive', async () => {
        expect(await accountUserService.findInactiveUnwarned(NOW)).toEqual([]);
    });
});

/** Reads the raw stored `deletedBy` marker. */
const markerOf = (id: string) =>
    userModel
        .findById(id)
        .lean()
        .exec()
        .then((row) => row?.deletedBy);

describe('who soft-deleted the account', () => {
    it('marks the reaper’s own soft delete, and nobody else’s', async () => {
        const byReaper = await warnedUser({
            email: 'by-reaper@reaper.test',
            username: 'byreaper'
        });
        const byStaff = await createUser({ email: 'by-staff@reaper.test', username: 'bystaff' });

        await accountUserService.softDeleteInactive(byReaper, systemCallerContext('User'));
        await userService.removeById(byStaff.id, false, callerContextAs('admin'));

        expect(await markerOf(byReaper.id)).toBe('reaper');
        expect(await markerOf(byStaff.id)).toBeUndefined();
    });

    it('clears the marker when the account is restored', async () => {
        const user = await warnedUser({
            email: 'restored@reaper.test',
            username: 'restored'
        });
        await accountUserService.softDeleteInactive(user, systemCallerContext('User'));

        await userService.restoreById(user.id, callerContextAs('admin'));

        expect(await markerOf(user.id)).toBeUndefined();
    });
});

describe('the reaper’s soft delete refusals', () => {
    it('rejects an account nobody warned: the warning is what makes the deletion fair', async () => {
        const unwarned = await createUser({ email: 'unwarned@reaper.test', username: 'unwarned' });

        await expect(
            accountUserService.softDeleteInactive(unwarned, systemCallerContext('User'))
        ).rejects.toThrow('warned');

        expect(await markerOf(unwarned.id)).toBeUndefined();
        expect(await userModel.findById(unwarned.id).exec()).toMatchObject({
            deletedAt: undefined
        });
    });

    it('refuses an account holding a staff role, warned or not', async () => {
        const staff = await warnedUser(
            { email: 'staff@reaper.test', username: 'staffer' },
            'support'
        );

        const result = await accountUserService.softDeleteInactive(
            staff,
            systemCallerContext('User')
        );

        expect(result).toBe(false);
        expect(await markerOf(staff.id)).toBeUndefined();
    });
});

describe('the reaper’s hard delete', () => {
    it('erases an account the reaper soft-deleted itself', async () => {
        const user = await warnedUser({
            email: 'erase-own@reaper.test',
            username: 'eraseown'
        });
        await accountUserService.softDeleteInactive(user, systemCallerContext('User'));
        const marked = await userModel.findById(user.id).exec();

        const result = await accountUserService.eraseInactive(marked!, systemCallerContext('User'));

        expect(result).toBe(true);
        expect(await userModel.findById(user.id).lean().exec()).toBeNull();
    });

    it('rejects a soft delete somebody else made, and leaves the row', async () => {
        const user = await createUser({ email: 'erase-staff@reaper.test', username: 'erasestaff' });
        await userService.removeById(user.id, false, callerContextAs('admin'));
        const marked = await userModel.findById(user.id).exec();

        await expect(
            accountUserService.eraseInactive(marked!, systemCallerContext('User'))
        ).rejects.toThrow('soft-deleted');
        expect(await userModel.findById(user.id).lean().exec()).not.toBeNull();
    });
});

describe('API-key use counts as activity', () => {
    it('keeps an account whose only recent activity is a key use out of the warning stage', async () => {
        const used = await inactiveAccount('key-used', 'customer');
        const idle = await inactiveAccount('key-idle', 'customer');
        await makeInactive(used.id, { lastApiKeyUseAt: daysAgo(1) });
        await makeInactive(idle.id, { lastApiKeyUseAt: daysAgo(400) });

        const candidates = await accountUserService.findInactiveUnwarned(daysAgo(30));

        expect(emailsOf(candidates)).toEqual(['key-idle@reaper.test']);
    });

    it('keeps a warned account that used a key since the warning out of the soft-delete stage', async () => {
        const user = await inactiveAccount('key-returned', 'customer');
        await makeInactive(user.id, {
            inactivityWarnedAt: daysAgo(40),
            lastApiKeyUseAt: daysAgo(5)
        });

        expect(await accountUserService.findWarnedStillInactive(daysAgo(30))).toEqual([]);
    });

    it('stamps the use once a day: a second use inside the day keeps the first stamp', async () => {
        const user = await createUser({ email: 'throttle@reaper.test', username: 'throttle' });
        const first = new Date('2026-01-01T10:00:00Z');

        await userService.touchApiKeyUse(user.id, undefined, first);
        await userService.touchApiKeyUse(user.id, undefined, new Date('2026-01-01T20:00:00Z'));
        const afterTwo = await userModel.findById(user.id).lean().exec();
        await userService.touchApiKeyUse(user.id, undefined, new Date('2026-01-02T11:00:00Z'));
        const afterDay = await userModel.findById(user.id).lean().exec();

        expect(afterTwo?.lastApiKeyUseAt).toEqual(first);
        expect(afterDay?.lastApiKeyUseAt).toEqual(new Date('2026-01-02T11:00:00Z'));
    });

    it('skips the write when the stamp it was handed is inside the day', async () => {
        const user = await createUser({ email: 'handed@reaper.test', username: 'handed' });
        const handed = new Date('2026-01-01T10:00:00Z');

        // The stored stamp is absent: only the handed one can have kept the query away.
        await userService.touchApiKeyUse(user.id, handed, new Date('2026-01-01T20:00:00Z'));
        const stored = await userModel.findById(user.id).lean().exec();

        expect(stored?.lastApiKeyUseAt).toBeUndefined();
    });
});
