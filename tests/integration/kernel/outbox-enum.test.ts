// requires-module: account
import { setupTestDb } from '@tests/setup-test-db';
import { withEnvironmentOverrides } from '@tests/environment';
import { markDomainEventsWired, onDomainEvent, resetDomainEvents } from '@kernel/events';
import { outboxEventModel, relayOutbox } from '@kernel/outbox';

/**
 * A payload with a value outside its enum is refused by the relay like any malformed row.
 *
 * Split from `outbox.test.ts`: notes' events carry no enum, so this case needs an `account` event.
 *
 * @see docs/understand/outbox.md#what-it-guarantees
 */

setupTestDb();

beforeEach(() => {
    resetDomainEvents();
    markDomainEventsWired();
});

afterAll(() => {
    resetDomainEvents();
});

describe('relayOutbox on a payload outside its enum', () => {
    it('retries it, then parks it dead, and no consumer runs', async () => {
        await withEnvironmentOverrides({ NODE_OUTBOX_MAX_ATTEMPTS: '2' }, async () => {
            const seen: unknown[] = [];
            onDomainEvent('account.sessions_revoked', (fact) => {
                seen.push(fact);
            });
            await outboxEventModel.create({
                name: 'account.sessions_revoked',
                payload: { userId: '1', reason: 'because', endedAt: new Date().toISOString() },
                aggregateId: 'agg-1',
                nextAttemptAt: new Date(0)
            });

            expect(await relayOutbox()).toMatchObject({ retried: 1, dead: 0 });
            await outboxEventModel.updateMany(
                { status: 'pending' },
                { $set: { nextAttemptAt: new Date(0) }, $unset: { lockedUntil: 1 } }
            );
            expect(await relayOutbox()).toMatchObject({ retried: 0, dead: 1 });

            expect(await outboxEventModel.findOne().lean()).toMatchObject({
                status: 'dead',
                attempts: 2
            });
            expect(seen).toEqual([]);
        });
    });
});
