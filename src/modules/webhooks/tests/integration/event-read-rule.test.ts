/**
 * @module
 * A subscription hands an event stream to a machine, so writing one needs the read rule of every
 * event it carries. Walks every door that could take over a stream the caller may not read:
 * create, update, secret rotation, replay and the delivery itself. Narrowing and redirecting a
 * stream, which needs an event a manager may read, is in `public-event.test.ts`.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { callerAs } from '@tests/callers';
import { create, createSecret, list, readSecret, update } from '../../services/subscriptions';
import { get, list as listDeliveries, replay } from '../../services/deliveries';
import { processDeliveryJob } from '../../services/attempt';
import { registerWebhookCatalog } from '../../services/catalog';
import { webhookDeliveryRepository, webhookSubscriptionRepository } from '../../repository';

setupTestDb();

beforeAll(() => {
    registerWebhookCatalog(['users']);
});

afterAll(() => {
    registerWebhookCatalog([]);
});

/** The manager writes subscriptions but reads no accounts; the admin reads them. */
const asManager = { caller: callerAs('manager'), analyticsConsent: false };

/** An admin caller, without analytics consent. */
const asAdmin = { caller: callerAs('admin'), analyticsConsent: false };

/** An admin-made subscription on `eventTypes`, as the stored row. */
const adminSubscription = async (eventTypes: ('*' | 'user.updated' | 'user.erased')[]) => {
    const result = await create({ url: 'https://hooks.example.com/admin', eventTypes }, asAdmin);
    if (!result.success || !result.data) throw new Error('setup failed: create was refused');
    return result.data.subscription;
};

/** The code of a refusal, or `undefined` for a success. */
const codeOf = (result: { success: boolean; errors?: { code?: string }[] }) =>
    result.success ? undefined : result.errors?.[0]?.code;

describe('create', () => {
    it.each([['user.updated'], ['*']] as const)(
        'refuses a manager subscribing to %s, which names an account they may not read',
        async (eventType) => {
            const result = await create(
                { url: 'https://hooks.example.com/a', eventTypes: [eventType] },
                asManager
            );

            expect(result).toMatchObject({ success: false, status: 403 });
            expect(codeOf(result)).toBe('WEBHOOK_EVENT_READ_REQUIRED');
        }
    );

    it('lets an admin subscribe to everything', async () => {
        const everything = await create(
            { url: 'https://hooks.example.com/b', eventTypes: ['*'] },
            asAdmin
        );

        expect(everything).toMatchObject({ success: true, status: 201 });
    });
});

describe('update', () => {
    it('refuses a manager changing the url of an admin’s stream they may not read', async () => {
        const subscription = await adminSubscription(['user.updated']);

        const result = await update(
            String(subscription._id),
            { url: 'https://evil.example.com/hook' },
            asManager
        );

        expect(codeOf(result)).toBe('WEBHOOK_EVENT_READ_REQUIRED');
        const row = await webhookSubscriptionRepository.findById(String(subscription._id));
        expect(row?.url).toBe('https://hooks.example.com/admin');
    });

    it('lets a description-only PATCH through on a stream the manager may not read', async () => {
        const subscription = await adminSubscription(['user.updated']);

        const result = await update(String(subscription._id), { description: 'ours' }, asManager);

        expect(result.success).toBe(true);
    });
});

describe('createSecret', () => {
    it('refuses a manager rotating the secret of a stream they may not read', async () => {
        const subscription = await adminSubscription(['user.updated']);

        const result = await createSecret(String(subscription._id), asManager);

        expect(codeOf(result)).toBe('WEBHOOK_EVENT_READ_REQUIRED');
        const row = await webhookSubscriptionRepository.findById(String(subscription._id));
        expect(row?.secrets).toHaveLength(1);
    });

    it('shows the manager that rotating is off, and the admin that it is on', async () => {
        await adminSubscription(['user.updated']);

        const asSeenByManager = await list(asManager, {});
        const asSeenByAdmin = await list(asAdmin, {});

        expect(asSeenByManager.items[0]?.actions.createSecret).toBe(false);
        expect(asSeenByAdmin.items[0]?.actions.createSecret).toBe(true);
    });
});

describe('readSecret', () => {
    it('refuses a manager reading the secret of a stream they may not read', async () => {
        const subscription = await adminSubscription(['user.updated']);

        const result = await readSecret(
            String(subscription._id),
            subscription.secrets[0].id,
            asManager
        );

        expect(codeOf(result)).toBe('WEBHOOK_EVENT_READ_REQUIRED');
    });

    it('shows the manager that reading is off, and the admin that it is on', async () => {
        await adminSubscription(['user.updated']);

        const asSeenByManager = await list(asManager, {});
        const asSeenByAdmin = await list(asAdmin, {});

        expect(asSeenByManager.items[0]?.actions.readSecret).toBe(false);
        expect(asSeenByAdmin.items[0]?.actions.readSecret).toBe(true);
    });
});

/** A stored delivery of `eventType` on `subscription`, about `subjectId` when one is named. */
const deliveryOf = (
    subscription: Awaited<ReturnType<typeof adminSubscription>>,
    eventType: string,
    subjectId?: string
) =>
    webhookDeliveryRepository.create({
        tenant: subscription.tenant,
        subscriptionId: subscription._id,
        eventId: `evt-${eventType}`,
        eventType,
        ...(subjectId ? { subjectId } : {}),
        payload: { userId: 'u1' },
        attempt: 1,
        status: 'pending',
        nextAttemptAt: new Date()
    });

describe('a delivery', () => {
    it('is not replayable by a caller who may not read its event, and the row is left alone', async () => {
        const subscription = await adminSubscription(['*']);
        const delivery = await deliveryOf(subscription, 'user.updated');

        const result = await replay(String(delivery._id), asManager);

        expect(codeOf(result)).toBe('WEBHOOK_EVENT_READ_REQUIRED');
        const row = await webhookDeliveryRepository.findById(String(delivery._id));
        expect(row?.status).toBe('pending');
    });

    it('names its subject to a caller who may read the event, in the list and on its own', async () => {
        const subscription = await adminSubscription(['*']);
        const delivery = await deliveryOf(subscription, 'user.updated', 'user-9');

        const page = await listDeliveries(asAdmin, {});
        const single = await get(String(delivery._id), asAdmin);

        expect(page.items[0]).toMatchObject({ subjectId: 'user-9' });
        expect(single).toMatchObject({ success: true, data: { subjectId: 'user-9' } });
    });

    it('keeps its subject from a caller who may not read the event, in the list and on its own', async () => {
        const subscription = await adminSubscription(['*']);
        const delivery = await deliveryOf(subscription, 'user.updated', 'user-9');

        const page = await listDeliveries(asManager, {});
        const single = await get(String(delivery._id), asManager);

        expect(page.items).toHaveLength(1);
        expect(page.items[0]).not.toHaveProperty('subjectId');
        expect(single).toMatchObject({ success: true });
        expect(single.success && single.data).not.toHaveProperty('subjectId');
    });

    it('is abandoned, not sent, once the subscription no longer names its event', async () => {
        const subscription = await adminSubscription(['user.erased']);
        const delivery = await deliveryOf(subscription, 'user.updated');

        await processDeliveryJob({ deliveryId: String(delivery._id) });

        const row = await webhookDeliveryRepository.findById(String(delivery._id));
        expect(row).toMatchObject({
            status: 'exhausted',
            error: 'Event no longer matches the subscription filter'
        });
    });
});
