/**
 * The subscription cap's second check: `services/subscriptions.ts`'s `create` counts the tenant's
 * rows before inserting, then re-checks by insertion rank after. Claims the late arrival only (a
 * create that passed the count and inserts after another took the last place), not that the cap
 * holds under every interleaving.
 */

import type { CreateWebhookSubscriptionRequest } from '@types';
import { setupTestDb } from '@tests/setup-test-db';
import { create } from '@modules/webhooks/services/subscriptions';
import { webhookSubscriptionRepository } from '@modules/webhooks/repository';
import { callerAs, TEST_TENANT_ID } from '@tests/callers';
import { createUser } from '@modules/users/tests/factories';
import { setEnvironment } from '@tests/environment';
import { gated } from '@tests/gate';

setupTestDb();

/** A manager caller, without analytics consent. */
const context = { caller: callerAs('manager'), analyticsConsent: false };

/** A valid create body for the given url that subscribes to every event. */
const subscriptionBody = (url: string): CreateWebhookSubscriptionRequest => ({
    url,
    eventTypes: ['*']
});

describe('create — the subscription cap boundary', () => {
    beforeEach(() => {
        setEnvironment({ NODE_WEBHOOK_SUBSCRIPTION_CAP: '1' });
    });

    it('refuses a create that lands after another took the last place', async () => {
        const hold = gated();
        const insert = webhookSubscriptionRepository.create.bind(webhookSubscriptionRepository);
        jest.spyOn(webhookSubscriptionRepository, 'create').mockImplementationOnce(
            hold.before(insert)
        );

        // Held before its insert, so its `_id` is minted after the winner's.
        const arriving = create(subscriptionBody('https://example.com/hook-late'), context);
        await hold.reached;
        const winner = await create(subscriptionBody('https://example.com/hook-first'), context);
        hold.release();
        const late = await arriving;

        expect(winner).toMatchObject({ success: true, status: 201 });
        if (late.success) throw new Error('the late create must be refused');
        expect(late.status).toBe(409);
        expect(late.errors[0]).toMatchObject({
            code: 'WEBHOOK_SUBSCRIPTION_LIMIT_REACHED',
            message: 'This organisation has reached its webhook subscription limit.'
        });

        // The loser's row does not linger — the rollback that closes the race actually deletes it.
        const stored = await webhookSubscriptionRepository.search(
            {},
            { tenant: TEST_TENANT_ID },
            {
                createdAt: -1,
                _id: -1
            }
        );
        expect(stored.items).toHaveLength(1);
    });
});

describe('create — captures the owner id', () => {
    it("stores the creating caller's id, off the wire", async () => {
        const user = await createUser({ email: 'creator@example.com' });
        const asUser = { caller: callerAs('manager', String(user._id)), analyticsConsent: false };

        const result = await create(subscriptionBody('https://example.com/owner-hook'), asUser);

        expect(result.success).toBe(true);
        if (!result.success || !result.data) throw new Error('unreachable — asserted above');
        // Never on the wire — `applyWebhookSubscriptionTransform` omits it (see `../../model.ts`).
        expect(
            (result.data.subscription.toJSON() as { ownerUserId?: string }).ownerUserId
        ).toBeUndefined();

        const stored = await webhookSubscriptionRepository.findById(
            String(result.data.subscription._id)
        );
        expect(stored?.ownerUserId).toBe(String(user._id));
    });

    it('stores whatever id the caller carries, unresolved — no lookup happens at creation', async () => {
        /**
         * `callerAs('manager')`'s default id ('test-user') is not a real ObjectId — the shape a
         * stub/anonymous caller would have, never a real authenticated one in production. Under the
         * pointer design this is harmless either way: creation never resolves it, and
         * nothing else does.
         */
        const asStubCaller = { caller: callerAs('manager'), analyticsConsent: false };

        const result = await create(
            subscriptionBody('https://example.com/no-owner-hook'),
            asStubCaller
        );

        expect(result.success).toBe(true);
        if (!result.success || !result.data) throw new Error('unreachable — asserted above');
        const stored = await webhookSubscriptionRepository.findById(
            String(result.data.subscription._id)
        );
        expect(stored?.ownerUserId).toBe('test-user');
    });
});
