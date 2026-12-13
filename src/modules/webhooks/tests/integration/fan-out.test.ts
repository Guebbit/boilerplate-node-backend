/**
 * @module
 * Fan-out of one public event to the subscriptions that should hear it: only an ENABLED, MATCHING
 * subscription gets a delivery row, and every row of one event carries the same `eventId`
 * (`webhook-id`, what a consumer dedupes on). A disabled subscriber is a third party the owner has
 * cut off, so sending it data anyway would be a leak.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { emitDomainEvent, resetDomainEvents } from '@kernel/events';
import { subscribeToWebhookEvents } from '@modules/webhooks/services/publish';
import {
    webhookSubscriptionRepository,
    webhookDeliveryRepository
} from '@modules/webhooks/repository';
import { mintRingSecret } from '@modules/webhooks/secrets';
import { TEST_TENANT_ID } from '@tests/callers';
import { logger } from '@infrastructure/adapters/logger';

jest.mock('@infrastructure/adapters/queue', () => ({
    publishToQueue: () => Promise.resolve(true)
}));

setupTestDb();

afterEach(() => resetDomainEvents());

/** One subscription, saved for real. */
const subscribe = (eventTypes: string[], enabled: boolean) =>
    webhookSubscriptionRepository.create({
        tenant: TEST_TENANT_ID,
        url: 'https://example.invalid/hook',
        eventTypes,
        ...(enabled ? {} : { disabledAt: new Date() }),
        consecutiveFailures: 0,
        secrets: [mintRingSecret().entry]
    });

/**
 * Wire the fan-out for `user.setup_requested`, then announce one account's setup. `meta` is what
 * the outbox relay hands over; a plain in-process emit has none.
 */
const announceSetup = (meta?: { eventId: string; aggregateId: string }) => {
    subscribeToWebhookEvents({
        'user.setup_requested': {
            toPublicEvent: ({ userId }: { userId: string }) => ({
                eventType: 'user.setup_requested',
                data: { userId }
            })
        }
    });
    return emitDomainEvent('user.setup_requested', { userId: 'user_1' }, meta);
};

describe('webhook fan-out', () => {
    it('delivers only to the enabled subscription whose filter matches', async () => {
        const matching = await subscribe(['user.setup_requested'], true);
        await subscribe(['user.setup_requested'], false);
        await subscribe(['payment.succeeded'], true);

        await announceSetup();

        const rows = await webhookDeliveryRepository.findDue(10);
        expect(rows.map((row) => String(row.subscriptionId))).toEqual([String(matching._id)]);
    });

    it('gives every subscription the same eventId for one event', async () => {
        await subscribe(['user.setup_requested'], true);
        await subscribe(['*'], true);

        await announceSetup();

        const rows = await webhookDeliveryRepository.findDue(10);
        expect(rows).toHaveLength(2);
        expect(new Set(rows.map((row) => row.eventId)).size).toBe(1);
    });

    it("stores the outbox row's aggregate as the subject of every row", async () => {
        await subscribe(['user.setup_requested'], true);
        await subscribe(['*'], true);

        await announceSetup({ eventId: 'evt-1', aggregateId: 'order_7' });

        const rows = await webhookDeliveryRepository.findDue(10);
        expect(rows).toHaveLength(2);
        expect(rows.map((row) => row.subjectId)).toEqual(['order_7', 'order_7']);
    });

    it('leaves the subject out for a plain emit, which has no aggregate', async () => {
        await subscribe(['user.setup_requested'], true);

        await announceSetup();

        const [row] = await webhookDeliveryRepository.findDue(10);
        expect(row.toObject()).not.toHaveProperty('subjectId');
    });

    it('logs each failed subscription with its reason, and still writes the others', async () => {
        const failing = await subscribe(['user.setup_requested'], true);
        const healthy = await subscribe(['user.setup_requested'], true);
        const thatError = new Error('disk full');
        const create = webhookDeliveryRepository.create.bind(webhookDeliveryRepository);
        jest.spyOn(webhookDeliveryRepository, 'create').mockImplementation((data) =>
            String(data.subscriptionId) === String(failing._id)
                ? Promise.reject(thatError)
                : create(data)
        );
        const logged = jest.spyOn(logger, 'error').mockImplementation(() => logger);

        await expect(announceSetup()).resolves.toBe(false);

        expect(logged).toHaveBeenCalledWith(
            expect.objectContaining({ subscriptionId: String(failing._id), error: thatError })
        );
        const rows = await webhookDeliveryRepository.findDue(10);
        expect(rows.map((row) => String(row.subscriptionId))).toEqual([String(healthy._id)]);
    });
});
