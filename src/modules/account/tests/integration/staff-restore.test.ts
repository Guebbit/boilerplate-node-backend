/**
 * @module
 * Staff restoring an account, `POST /users/{id}/restore`. A deletion its owner asked for: `users`
 * clears the schedule and announces it, `account` drops the restore link and tells the owner; over
 * HTTP, with the outbox relayed, since the event is what joins the two modules. An account locked
 * for never confirming its address: it gets a fresh week.
 */

import { api, authenticateAs, authenticateAsRole } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { registerModules } from '@kernel/registry';
import accountModule from '@modules/account/module';
import usersModule from '@modules/users/module';
import { resetDomainEvents } from '@kernel/events';
import { settleOutboxNudges } from '@kernel/outbox';
import { createUser, userRepository } from '@modules/users/tests/factories';
import { plantToken, tokenTypesOf } from '../factories';
import { freezeDate } from '@tests/clock';
import { accountJobs } from '../../jobs';

/** Every mail the app queued, newest last. */
const mockOutbox: { to?: string; template: string; data: Record<string, unknown> }[] = [];

jest.mock('@infrastructure/adapters/mailer', () => ({
    ...jest.requireActual<typeof import('@infrastructure/adapters/mailer')>(
        '@infrastructure/adapters/mailer'
    ),
    enqueueEmail: jest.fn(
        (envelope: { to?: string }, template: string, data: Record<string, unknown>) => {
            mockOutbox.push({ to: envelope.to, template, data });
            return Promise.resolve();
        }
    )
}));

setupTestDb();

beforeEach(() => {
    registerModules([accountModule, usersModule]);
    mockOutbox.length = 0;
});

afterEach(() => {
    jest.useRealTimers();
    resetDomainEvents();
});

/** An account its owner scheduled for erasure, with a live restore link. */
const scheduled = async (purgeAt: Date, email = 'tess@example.com') => {
    const user = await createUser({
        email,
        verifiedAt: new Date(),
        deletedAt: new Date(Date.now() - 86_400_000),
        deletedBy: 'owner',
        purgeAt
    });
    await plantToken(user.id, 'account-restore', `restore-${email}`);
    return user;
};

describe('POST /users/{id}/restore on an owner-scheduled account', () => {
    it('restores it, drops the restore link and tells the owner staff did it', async () => {
        const { bearer } = await authenticateAs('admin');
        const user = await scheduled(new Date(Date.now() + 5 * 86_400_000));

        const response = await api().post(`/users/${user.id}/restore`).set('Authorization', bearer);
        await settleOutboxNudges();

        expect(response.status).toBe(200);
        const stored = await userRepository.findById(user.id);
        expect(stored?.deletedAt).toBeUndefined();
        expect(stored?.purgeAt).toBeUndefined();
        expect(await tokenTypesOf(user.id)).toEqual([]);
        const mail = mockOutbox.find(({ template }) => template === 'account.restored');
        expect(mail?.to).toBe('tess@example.com');
        expect(mail?.data.staffNote).not.toBe('');
    });

    it('shows the schedule to staff, and offers restore only inside the grace', async () => {
        const { bearer } = await authenticateAs('admin');
        const inside = await scheduled(new Date(Date.now() + 5 * 86_400_000), 'inside@example.com');
        const past = await scheduled(new Date(Date.now() - 1000), 'past@example.com');

        const rows = await api()
            .get('/users?pageSize=50&deleted=include')
            .set('Authorization', bearer);

        const { items } = rows.body as {
            items: { email: string; purgeAt?: string; actions: { restore: boolean } }[];
        };
        const byEmail = new Map(items.map((row) => [row.email, row]));
        expect(byEmail.get(inside.email)?.purgeAt).toBe(inside.purgeAt?.toISOString());
        expect(byEmail.get(inside.email)?.actions.restore).toBe(true);
        expect(byEmail.get(past.email)?.actions.restore).toBe(false);
    });

    it('answers 403 to a caller without delete:User, leaving the schedule alone', async () => {
        const { bearer } = await authenticateAsRole('support');
        const user = await scheduled(new Date(Date.now() + 5 * 86_400_000));

        const response = await api().post(`/users/${user.id}/restore`).set('Authorization', bearer);

        expect(response.status).toBe(403);
        const stored = await userRepository.findById(user.id);
        expect(stored?.deletedBy).toBe('owner');
    });
});

describe('POST /users/{id}/restore on an account nobody confirmed', () => {
    it('starts a fresh week: open now, both reminders ahead, locked seven days on', async () => {
        freezeDate(new Date('2030-01-11T00:00:00Z'));
        const { bearer } = await authenticateAs('admin');
        const user = await createUser({
            email: 'locked@example.com',
            deletedAt: new Date('2030-01-08T00:00:00Z'),
            deletedBy: 'unverified',
            unverifiedDueAt: new Date('2030-02-07T00:00:00Z')
        });

        const response = await api().post(`/users/${user.id}/restore`).set('Authorization', bearer);
        await accountJobs.find(({ name }) => name === 'reap:unverified-accounts')?.run();

        expect(response.status).toBe(200);
        const stored = await userRepository.findById(user.id);
        expect(stored?.deletedAt).toBeUndefined();
        expect(stored?.unverifiedDueAt).toEqual(new Date('2030-01-18T00:00:00Z'));
        expect(stored?.unverifiedRemindersDue).toEqual([
            new Date('2030-01-14T00:00:00Z'),
            new Date('2030-01-17T00:00:00Z')
        ]);
    });
});
