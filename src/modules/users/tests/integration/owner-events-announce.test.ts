/**
 * @module
 * `user.role_changed`, `user.deletion_scheduled` and `user.removed`: each is written in the same
 * commit as the change it announces, once per change, by every door that makes it. A refused
 * change writes nothing.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { callerContextAs } from '@tests/callers';
import { outboxEventModel } from '@kernel/outbox';
import { systemCallerContext } from '@kernel/permissions';
import { createUser } from '@modules/users/tests/factories';
import { userService } from '@modules/users/services';
import { accountUserService } from '../../friends/account';
import { userModel } from '../../model';

setupTestDb();

/** The outbox rows of one event name, as `[aggregateId, payload]`. */
const rowsOf = (name: string) =>
    outboxEventModel
        .find({ name })
        .lean()
        .exec()
        .then((rows) => rows.map((row) => [row.aggregateId, row.payload]));

describe('user.role_changed', () => {
    it('is written by granting a role and again by taking it away', async () => {
        const user = await createUser({ email: 'role@example.com', username: 'roleuser' });
        const admin = callerContextAs('admin');

        await userService.assignUserRole(user.id, 'manager', admin);
        expect(await rowsOf('user.role_changed')).toEqual([[user.id, { userId: user.id }]]);

        await userService.revokeUserRole(user.id, admin);
        expect(await rowsOf('user.role_changed')).toHaveLength(2);
    });

    it('is not written when the role is refused as already held', async () => {
        const user = await createUser(
            { email: 'held@example.com', username: 'helduser' },
            'manager'
        );

        const result = await userService.assignUserRole(
            user.id,
            'manager',
            callerContextAs('admin')
        );

        expect(result.success).toBe(false);
        expect(await rowsOf('user.role_changed')).toEqual([]);
    });
});

describe('user.deletion_scheduled', () => {
    it("is written with the owner's own deletion request", async () => {
        const user = await createUser({ email: 'leaving@example.com', username: 'leaving' });

        await accountUserService.scheduleOwnDeletion(
            new Date(),
            new Date(Date.now() + 86_400_000),
            () => Promise.resolve(user)
        );

        expect(await rowsOf('user.deletion_scheduled')).toEqual([[user.id, { userId: user.id }]]);
    });
});

describe('user.removed', () => {
    it('is written by a staff soft delete', async () => {
        const user = await createUser({ email: 'removed@example.com', username: 'removed' });

        await userService.removeById(user.id, false, callerContextAs('admin'));

        expect(await rowsOf('user.removed')).toEqual([[user.id, { userId: user.id }]]);
    });

    it("is written by the inactivity reaper's soft delete", async () => {
        const created = await createUser({ email: 'inactive@example.com', username: 'inactive' });
        // The warning is what makes the reaper's deletion fair: it refuses an account never warned.
        await userModel.updateOne(
            { _id: created.id },
            { $set: { inactivityWarnedAt: new Date() } }
        );
        const user = await userModel.findById(created.id).orFail().exec();

        await accountUserService.softDeleteInactive(user, systemCallerContext('User'));

        expect(await rowsOf('user.removed')).toEqual([[user.id, { userId: user.id }]]);
    });

    it('is not written again for an account that is already soft-deleted', async () => {
        const user = await createUser({ email: 'twice@example.com', username: 'twice' });
        const admin = callerContextAs('admin');
        await userService.removeById(user.id, false, admin);

        await userService.removeById(user.id, false, admin);

        expect(await rowsOf('user.removed')).toHaveLength(1);
    });
});
