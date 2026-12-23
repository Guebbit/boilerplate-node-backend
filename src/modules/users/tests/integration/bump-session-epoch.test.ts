/**
 * @module
 * `bumpSessionEpoch`, the one function that moves an account's session epoch: it stores
 * `max(at, stored + 1 ms)` in one atomic update and answers the value stored, so the epoch never
 * goes down and two moves are always two epochs. Every writer that ends sessions goes through it,
 * in the transaction of its own change, so a copy of the account loaded earlier cannot lower it.
 */

import { Error as MongooseError } from 'mongoose';
import { setupTestDb } from '@tests/setup-test-db';
import { systemCallerContext } from '@kernel/permissions';
import { withTransaction } from '@infrastructure/runtime/database';
import { accountUserService } from '../../friends/account';
import { userModel } from '../../model';
import { createUser, userRepository } from '../factories';
import { callerContextAs } from '@tests/callers';
import { userService } from '../../services';

setupTestDb();

/** The epoch an account stores, as a number of milliseconds. */
const storedEpoch = (id: string): Promise<number | undefined> =>
    userModel
        .findById(id)
        .orFail()
        .exec()
        .then((user) => user.tokensValidAfter?.getTime());

describe('bumpSessionEpoch', () => {
    it('sets the epoch on an account that has none, to the moment asked', async () => {
        const user = await createUser();
        const at = new Date('2026-01-02T00:00:00Z');

        const stored = await accountUserService.bumpSessionEpoch(user.id, at);

        expect(stored).toEqual(at);
        expect(await storedEpoch(user.id)).toBe(at.getTime());
    });

    it('moves an older epoch forward', async () => {
        const user = await createUser();
        await accountUserService.bumpSessionEpoch(user.id, new Date('2026-01-01T00:00:00Z'));
        const at = new Date('2026-01-02T00:00:00Z');

        const stored = await accountUserService.bumpSessionEpoch(user.id, at);

        expect(stored).toEqual(at);
    });

    it('never lowers a later epoch: a move from a clock set back lands a millisecond after it', async () => {
        const user = await createUser();
        const later = new Date('2026-01-03T00:00:00Z');
        await accountUserService.bumpSessionEpoch(user.id, later);

        const stored = await accountUserService.bumpSessionEpoch(
            user.id,
            new Date('2026-01-02T00:00:00Z')
        );

        expect(stored.getTime()).toBe(later.getTime() + 1);
        expect(await storedEpoch(user.id)).toBe(later.getTime() + 1);
    });

    it('makes two moves in the same millisecond two different epochs', async () => {
        const user = await createUser();
        const at = new Date('2026-01-02T00:00:00Z');

        const first = await accountUserService.bumpSessionEpoch(user.id, at);
        const second = await accountUserService.bumpSessionEpoch(user.id, at);

        expect(second.getTime()).toBe(first.getTime() + 1);
    });

    it('rejects for an account that is gone, the error a lost race is recognised by', async () => {
        const user = await createUser();
        await userRepository.deleteOne(user);

        await expect(accountUserService.bumpSessionEpoch(user.id)).rejects.toBeInstanceOf(
            MongooseError.DocumentNotFoundError
        );
    });
});

/**
 * Each writer that ends sessions, run from a copy of the account loaded BEFORE another move stored
 * `ahead`. It answers the account's id once the writer has finished.
 */
const WRITERS: [string, (ahead: Date) => Promise<string>][] = [
    [
        'an email change',
        async (ahead) => {
            const user = await createUser({ pendingEmail: 'new@example.com' });
            const copy = await accountUserService.findByIdWithCredentials(user.id);
            await accountUserService.bumpSessionEpoch(user.id, ahead);
            await withTransaction((session) =>
                accountUserService.applyEmailChange(copy!, 'new@example.com', session)
            );
            return user.id;
        }
    ],
    [
        'an owner-scheduled deletion',
        async (ahead) => {
            const user = await createUser();
            const copy = await accountUserService.findByIdWithCredentials(user.id);
            await accountUserService.bumpSessionEpoch(user.id, ahead);
            await accountUserService.scheduleOwnDeletion(
                new Date(),
                new Date(Date.now() + 86_400_000),
                () => Promise.resolve(copy!)
            );
            return user.id;
        }
    ],
    [
        'a deactivation',
        async (ahead) => {
            const user = await createUser();
            // The service loads the account itself: the other move lands between that load and its own.
            const realBump = userRepository.bumpSessionEpoch.bind(userRepository);
            jest.spyOn(userRepository, 'bumpSessionEpoch').mockImplementationOnce((...args) =>
                realBump(user.id, ahead).then(() => realBump(...args))
            );
            await userService.deactivate(user.id, callerContextAs('admin'));
            return user.id;
        }
    ]
];

describe.each(WRITERS)('%s holding an old copy of the account', (_name, run) => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('cannot lower the epoch another move stored meanwhile, so a token made in between dies at the next logout everywhere', async () => {
        const ahead = new Date(Date.now() + 3_600_000);

        const id = await run(ahead);

        expect(await storedEpoch(id)).toBeGreaterThan(ahead.getTime());
        // A credential made in between holds the epoch `ahead`: the next end must be later than that.
        const endedAt = await accountUserService.bumpSessionEpoch(id, new Date());
        expect(endedAt.getTime()).toBeGreaterThan(ahead.getTime());
    });
});

describe('restoring an owner-deletion lock on a restored database', () => {
    it('reports no change for a repeat, and leaves the epoch where the first one put it', async () => {
        const user = await createUser();
        const requestedAt = new Date('2026-01-02T00:00:00Z');
        const schedule = { requestedAt, purgeAt: new Date('2026-02-01T00:00:00Z') };
        const context = systemCallerContext('User');

        const first = await accountUserService.restoreDeletionState(user.id, schedule, context);
        const second = await accountUserService.restoreDeletionState(user.id, schedule, context);

        expect(first).toBe(true);
        expect(second).toBe(false);
        expect(await storedEpoch(user.id)).toBe(requestedAt.getTime());
    });
});
