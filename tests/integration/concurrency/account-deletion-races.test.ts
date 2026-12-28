/**
 * Concurrency: a scheduled self-deletion at the edge of its grace, and a confirmation link used in
 * the same moment the job locks or erases the account.
 *
 * The purge claims a row with `purgeAt <= now` as the first write of its erase transaction; a
 * restore matches only `purgeAt > now`. With one clock the two can never both match. The worst
 * case is two app nodes whose clocks disagree: the restore's node still sees the grace running
 * while the purge's node sees it over. The row must then go to exactly one of them: erased and
 * not restored, or restored and not erased, never both and never an error.
 */
import { setupTestDb } from '@tests/setup-test-db';
import { registerModules } from '@kernel/registry';
import accountModule from '@modules/account/module';
import usersModule from '@modules/users/module';
import { resetDomainEvents } from '@kernel/events';
import { systemCallerContext } from '@kernel/permissions';
import { createUser, userRepository } from '@modules/users/tests/factories';
import { accountUserService } from '@modules/users/friends/account';
import { accountService, EMAIL_VERIFY_TOKEN_TYPE } from '@modules/account/services';
import { plantToken } from '@modules/account/tests/factories';
import { testCallerContext } from '@tests/callers';
import { RACE_SIZE } from '@tests/race';
import { withTransaction } from '@infrastructure/runtime/database';

setupTestDb();

beforeEach(() => {
    registerModules([accountModule, usersModule]);
});

afterEach(() => resetDomainEvents());

/** One account whose `purgeAt` sits between the two nodes' clocks. */
const onTheEdge = (index: number) => {
    const purgeAt = new Date(Date.now() - 1000);
    return createUser({
        email: `edge-${String(index)}@example.com`,
        deletedAt: new Date(Date.now() - 86_400_000),
        deletedBy: 'owner',
        purgeAt
    }).then((user) => ({ user, purgeAt }));
};

describe('restore against the purge at the boundary', () => {
    it('gives each account to exactly one of them', async () => {
        const rounds = await Promise.all(
            Array.from({ length: RACE_SIZE }, (_, index) => onTheEdge(index))
        );

        const outcomes = await Promise.all(
            rounds.map(({ user, purgeAt }) =>
                Promise.allSettled([
                    accountUserService.eraseScheduledDeletion(
                        user,
                        systemCallerContext('User'),
                        new Date()
                    ),
                    // A node whose clock is a second behind still sees the grace running.
                    withTransaction((session) =>
                        accountUserService.restoreOwnAccount(
                            user,
                            new Date(purgeAt.getTime() - 1),
                            session
                        )
                    )
                ])
            )
        );

        for (const [index, [erased, restored]] of outcomes.entries()) {
            expect(erased.status).toBe('fulfilled');
            expect(restored.status).toBe('fulfilled');
            const erasedOk = erased.status === 'fulfilled' && erased.value;
            const restoredOk = restored.status === 'fulfilled' && restored.value;
            const stored = await userRepository.findById(rounds[index].user.id);

            expect(erasedOk !== restoredOk).toBe(true);
            expect(stored === null).toBe(erasedOk);
        }
    });
});

/** An unconfirmed account whose date has come, holding a live confirmation link. */
const dueWithLink = (index: number, stored: Parameters<typeof createUser>[0] = {}) =>
    createUser({
        email: `unproven-${String(index)}@example.com`,
        unverifiedDueAt: new Date(Date.now() - 1000),
        ...stored
    }).then((user) =>
        plantToken(user.id, EMAIL_VERIFY_TOKEN_TYPE, `link-${String(index)}`, {
            ttlMs: 60_000
        }).then(() => user)
    );

/** Every account of the round, raced against its own confirmation link. */
const raceConfirmation = async (
    stored: Parameters<typeof createUser>[0],
    job: (user: Awaited<ReturnType<typeof createUser>>) => Promise<boolean>
) => {
    const users = await Promise.all(
        Array.from({ length: RACE_SIZE }, (_, index) => dueWithLink(index, stored))
    );
    const outcomes = await Promise.all(
        users.map((user, index) =>
            Promise.allSettled([
                job(user),
                accountService.confirmEmailVerification(`link-${String(index)}`, testCallerContext)
            ])
        )
    );
    return Promise.all(
        outcomes.map(async ([done, confirmed], index) => ({
            done,
            confirmed,
            stored: await userRepository.findById(users[index].id)
        }))
    );
};

describe('a confirmation against the job that ends an unconfirmed account', () => {
    it('leaves every account confirmed and open, whether the lock or the link came first', async () => {
        const rounds = await raceConfirmation({}, (user) =>
            accountUserService.lockUnverified(
                user,
                new Date(Date.now() + 86_400_000),
                systemCallerContext('User'),
                new Date()
            )
        );

        for (const { done, confirmed, stored } of rounds) {
            expect(done.status).toBe('fulfilled');
            expect(confirmed.status).toBe('fulfilled');
            expect(stored?.verifiedAt).toBeTruthy();
            expect(stored?.deletedAt).toBeUndefined();
        }
    });

    it('erases an account or opens it, never leaves it confirmed and locked', async () => {
        const rounds = await raceConfirmation(
            { deletedAt: new Date(Date.now() - 86_400_000), deletedBy: 'unverified' },
            (user) =>
                accountUserService.eraseUnverified(user, systemCallerContext('User'), new Date())
        );

        for (const { done, confirmed, stored } of rounds) {
            expect(done.status).toBe('fulfilled');
            expect(confirmed.status).toBe('fulfilled');
            const erased = done.status === 'fulfilled' && done.value;
            expect(stored === null).toBe(erased);
            if (!stored) {
                continue;
            }

            expect(stored.verifiedAt).toBeTruthy();
            expect(stored.deletedAt).toBeUndefined();
        }
    });
});
