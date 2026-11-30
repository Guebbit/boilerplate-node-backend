/**
 * @module
 * The one total `users` adds to the observability overview: live accounts, meaning not soft-deleted.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { resolveFigures } from '@kernel/registry';
import usersModule from '../../module';
import { createUser } from '../factories';

setupTestDb();

describe('users figures', () => {
    it('declares exactly users.total', () => {
        expect(Object.keys(resolveFigures([usersModule]))).toEqual(['users.total']);
    });

    it('counts live accounts, disabled and unverified included, and not a soft-deleted one', async () => {
        const total = resolveFigures([usersModule])['users.total'];
        await expect(total()).resolves.toBe(0);

        await createUser({ email: 'live@example.com', verifiedAt: new Date() });
        await createUser({ email: 'disabled@example.com', active: false });
        await createUser({ email: 'unverified@example.com', verifiedAt: undefined });
        await createUser({
            email: 'reaped@example.com',
            deletedAt: new Date(),
            deletedBy: 'reaper'
        });
        // An owner-scheduled deletion stamps `deletedAt` too, so it is not live either.
        await createUser({
            email: 'owner-scheduled@example.com',
            deletedAt: new Date(),
            deletedBy: 'owner',
            purgeAt: new Date(Date.now() + 86_400_000)
        });

        await expect(total()).resolves.toBe(3);
    });
});
