// requires-module: api-keys, webhooks, locales, notes
/**
 * @module
 * A key acts as itself, everywhere its id lands: the audit trail names the key (and its public
 * display id), carries no role, and the rows it writes (a webhook subscription, a translation)
 * are owned by the key, not by the account that created it.
 */
import { api, authenticateAs } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { credentialHolding, idOfCredential, ownerOfCredential } from '@tests/credentials';
import { startWebhookReceiver, type WebhookReceiver } from '@tests/webhook-receiver';
import { auditLogRepository, AUDIT_SORT } from '@modules/audit-logs/repository';
import { webhookSubscriptionRepository } from '@modules/webhooks/repository';
import { translationRepository } from '@modules/locales/repository';
import { UNSCOPED } from '@infrastructure/persistence/create-repository';
import { createNote } from '@modules/notes/tests/factories';

setupTestDb();

/** The receiver a subscription points at; closed after each case. */
let receiver: WebhookReceiver | undefined;

afterEach(async () => {
    await receiver?.stop();
    receiver = undefined;
});

/** Polls until the sink has stored a row for `action`: the write is fire-and-forget. */
const storedAudit = async (action: string) => {
    for (let attempt = 0; attempt < 50; attempt++) {
        const { items } = await auditLogRepository.search({ action }, UNSCOPED, AUDIT_SORT);
        if (items.length > 0) return items[0];
        await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(`no ${action} row was ever stored`);
};

describe('a key that writes', () => {
    it('is the actor of its audit row, named by its public id and holding no role', async () => {
        const secret = await credentialHolding(['create:WebhookSubscription']);
        const key = await idOfCredential(secret);
        receiver = await startWebhookReceiver();

        const response = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', `Bearer ${secret}`)
            .send({ url: `${receiver.url}/hook`, eventTypes: ['note.published'] });
        const row = await storedAudit('admin.webhook_subscription.created');

        expect(response.status).toBe(201);
        expect(row.actorUserId).toBe(key);
        const creator = await ownerOfCredential(secret);
        expect(row.actorUserId).not.toBe(creator);
        expect(row.actorCredentialId).toBe(secret.slice(0, 11));
        expect(row.actorRoleName).toBeUndefined();
    });

    it('owns the webhook subscription it creates, and signs a translation as itself', async () => {
        const secret = await credentialHolding([
            'create:WebhookSubscription',
            'update:Translation'
        ]);
        const key = await idOfCredential(secret);
        expect(key).not.toBe(await ownerOfCredential(secret));
        receiver = await startWebhookReceiver();
        const { bearer, user } = await authenticateAs('admin');
        await api()
            .post('/locales')
            .set('Authorization', bearer)
            .send({ tag: 'en', name: 'English', nativeName: 'English' });
        await api()
            .post('/locales')
            .set('Authorization', bearer)
            .send({ tag: 'it', name: 'Italian', nativeName: 'Italiano' });
        const note = await createNote({ userId: user.id, title: 'Hello' });

        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', `Bearer ${secret}`)
            .send({ url: `${receiver.url}/hook`, eventTypes: ['note.published'] });
        const translated = await api()
            .patch(`/locales/translations/note/${String(note._id)}`)
            .set('Authorization', `Bearer ${secret}`)
            .send({ it: { fields: { title: 'Ciao' }, origin: 'human' } });

        expect(created.status).toBe(201);
        expect(translated.status).toBe(200);
        const subscription = await webhookSubscriptionRepository.findById(created.body.id);
        expect(subscription?.ownerUserId).toBe(key);
        const stored = await translationRepository.search({}, UNSCOPED, undefined);
        expect(stored.items.map((item) => item.translatedBy)).toEqual([key]);
    });
});
