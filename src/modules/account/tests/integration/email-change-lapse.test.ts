/**
 * @module
 * The end of the `changed` state: the nightly sweep forgets the previous email once the account's
 * undo window has ended, a change still waiting from that window with it.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { accountService } from '@modules/account/services';
import { createUser, openUndoWindow, userRepository } from '@modules/users/tests/factories';

setupTestDb();

/** A window that ran out a second ago. */
const lapsed = () => new Date(Date.now() - 1000);

/** A window with an hour left. */
const live = () => new Date(Date.now() + 3_600_000);

/** An account that changed its address; `until` ends its undo window, none when absent. */
const changedAccount = async (username: string, until?: Date) => {
    const user = await createUser({ username, email: `${username}@example.com` });
    const previousEmail = `${username}-old@example.com`;
    if (until) await openUndoWindow(user.id, { previousEmail, until });
    else await userRepository.updateMany({ _id: user.id }, { $set: { previousEmail } });
    return user;
};

/** The account as stored, the fields the sweep touches included. */
const storedOf = (id: string) => userRepository.findByIdWithCredentials(id);

describe('reapLapsedPreviousEmails', () => {
    it('forgets the previous email and both dates once the window has ended', async () => {
        const user = await changedAccount('lapsed', lapsed());

        await expect(accountService.reapLapsedPreviousEmails()).resolves.toBe(1);

        const stored = await storedOf(user.id);
        expect(stored?.previousEmail).toBeUndefined();
        expect(stored?.emailUndoUntil).toBeUndefined();
        expect(stored?.emailChangeRequestedAt).toBeUndefined();
    });

    it('keeps them while the window is still open', async () => {
        const user = await changedAccount('live', live());

        await expect(accountService.reapLapsedPreviousEmails()).resolves.toBe(0);

        const stored = await storedOf(user.id);
        expect(stored?.previousEmail).toBe('live-old@example.com');
        expect(stored?.emailUndoUntil).toBeInstanceOf(Date);
        expect(stored?.emailChangeRequestedAt).toBeInstanceOf(Date);
    });

    it('forgets an old address that has no date: nothing reserves it', async () => {
        const user = await changedAccount('undated');

        await expect(accountService.reapLapsedPreviousEmails()).resolves.toBe(1);

        await expect(storedOf(user.id)).resolves.not.toHaveProperty(
            'previousEmail',
            expect.anything()
        );
    });

    it('drops a change still waiting when its window ended, and keeps one with no date', async () => {
        const ended = await createUser({ username: 'ended', email: 'ended@example.com' });
        await openUndoWindow(ended.id, { until: lapsed() });
        const unproved = await createUser({ username: 'unproved', email: 'unproved@example.com' });
        for (const id of [ended.id, unproved.id])
            await userRepository.updateMany(
                { _id: id },
                { $set: { pendingEmail: `${id}-next@example.com` } }
            );

        await expect(accountService.reapLapsedPreviousEmails()).resolves.toBe(1);

        const gone = await storedOf(ended.id);
        expect(gone?.pendingEmail).toBeUndefined();
        expect(gone?.email).toBe('ended@example.com');
        const kept = await storedOf(unproved.id);
        expect(kept?.pendingEmail).toBe(`${unproved.id}-next@example.com`);
    });

    it('leaves a change waiting inside its window alone', async () => {
        const user = await createUser({ username: 'waiting', email: 'waiting@example.com' });
        await openUndoWindow(user.id, { until: live() });
        await userRepository.updateMany(
            { _id: user.id },
            { $set: { pendingEmail: 'waiting-next@example.com' } }
        );

        await expect(accountService.reapLapsedPreviousEmails()).resolves.toBe(0);

        const stored = await storedOf(user.id);
        expect(stored?.pendingEmail).toBe('waiting-next@example.com');
    });
});
