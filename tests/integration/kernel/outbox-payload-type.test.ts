import { setupTestDb } from '@tests/setup-test-db';
import { withEnvironmentOverrides } from '@tests/environment';
import { markDomainEventsWired, onDomainEvent, resetDomainEvents } from '@kernel/events';
import { outboxEventModel, relayOutbox } from '@kernel/outbox';

/**
 * A payload whose value has the wrong type for its field is refused by the relay like any
 * malformed row.
 *
 * Split from `outbox.test.ts`, which covers a missing field: this is the second way the contract's
 * schema refuses a payload, a field that is there but of another type.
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

describe('relayOutbox on a payload of the wrong type', () => {
    it('retries it, then parks it dead, and no consumer runs', async () => {
        await withEnvironmentOverrides({ NODE_OUTBOX_MAX_ATTEMPTS: '2' }, async () => {
            const seen: unknown[] = [];
            onDomainEvent('note.published', (fact) => {
                seen.push(fact);
            });
            await outboxEventModel.create({
                name: 'note.published',
                payload: { noteId: 'n-1', userId: '1', title: 42 },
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
