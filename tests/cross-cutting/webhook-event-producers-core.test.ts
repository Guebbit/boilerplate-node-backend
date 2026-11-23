/**
 * @module
 * Both directions of one rule on the core's webhook events — the twin of
 * `tests/cross-cutting/webhook-event-producers.test.ts`, which holds the shop's (orders, payments,
 * returns). Every event the registered core modules (`users`, `example`) declare in their
 * `asyncapi.webhooks.yaml` has a real producer, and nothing the `webhooks` subscriber fans out
 * names an event the catalogue does not declare.
 *
 * Driven from the domain-event bus through the REAL registry indirection: `webhooks/module.ts`'s
 * `onRegistered` hook resolves each module's own `publicEvents` off `kernel/registry.ts`, each
 * underlying domain event is emitted with a synthetic payload, and the `eventType` a delivery row
 * was created with is read back. The SET produced must equal the catalogue's names exactly.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { declaredWebhookEvents } from '@tests/webhook-events';
import { resetDomainEvents, emitDomainEvent } from '@kernel/events';
import { registerModules } from '@kernel/registry';
import { callerAs } from '@tests/callers';
import { USER_ERASED, USER_PROFILE_CHANGED } from '@modules/users';
import usersModule from '@modules/users/module';
import exampleModule from '@modules/example/module';
import { EXAMPLE_PUBLISHED } from '@modules/example';
import {
    webhookSubscriptionRepository,
    webhookDeliveryRepository
} from '@modules/webhooks/repository';
import { mintRingSecret } from '@modules/webhooks/secrets';
import webhooksModule from '@modules/webhooks/module';
import { webhooksService } from '@modules/webhooks/services';

setupTestDb();

/** A syntactically valid Mongo id, for a payload that only needs the shape. */
const SOME_ID = '507f1f77bcf86cd799439011';

/** The modules this test registers, whose fragments name the events that must fire. */
const REGISTERED_OWNERS = ['example', 'users'] as const;

/** Every event those modules' `asyncapi.webhooks.yaml` fragments declare. */
const declaredCatalog = (): string[] => declaredWebhookEvents(REGISTERED_OWNERS);

/** One subscription wanting every event (`'*'`), so any producer's fan-out reaches it. */
const createCatchAllSubscription = () => {
    const { entry } = mintRingSecret();
    return webhookSubscriptionRepository.create({
        tenant: 'shop',
        url: 'https://example.test/inbox',
        eventTypes: ['*'],
        consecutiveFailures: 0,
        secrets: [entry]
    });
};

describe('every core public webhook event has exactly one producer, and no producer names an undeclared one', () => {
    beforeEach(() => {
        // The owners too, not just `webhooksModule`: their `publicEvents` are what its hook subscribes to.
        registerModules([exampleModule, usersModule, webhooksModule]);
    });
    afterEach(() => {
        resetDomainEvents();
    });

    it('every declared event is produced, and nothing else is', async () => {
        await createCatchAllSubscription();

        await emitDomainEvent(USER_ERASED, { userId: SOME_ID });
        await emitDomainEvent(USER_PROFILE_CHANGED, { userId: SOME_ID, changed: ['email'] });
        await emitDomainEvent(EXAMPLE_PUBLISHED, {
            exampleId: 'e'.repeat(24),
            userId: 'u'.repeat(24),
            title: 'An example'
        });

        const deliveries = await webhookDeliveryRepository.findAll({}, { limit: 100 });
        const produced = new Set(deliveries.map((delivery) => delivery.eventType));

        expect([...produced].toSorted()).toEqual(declaredCatalog().toSorted());
    });

    it('GET /webhooks/events lists exactly what the registered modules declare', () => {
        expect(
            webhooksService
                .listWebhookEventCatalog(callerAs('admin'))
                .map((event) => event.name)
                .toSorted()
        ).toEqual(declaredCatalog());
    });
});
