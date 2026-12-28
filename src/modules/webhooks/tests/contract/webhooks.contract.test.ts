/**
 * @module
 * Contract tests for the `/webhooks` admin surface: subscriptions CRUD, the delivery log, replay,
 * and the public event catalogue — against the bundled `openapi.yaml`.
 */

import { resolve4 } from 'node:dns/promises';
import { Types } from 'mongoose';
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAsRole, loginBearer, staleBearerFor } from '@tests/http';
import { armStaffAuthenticator } from '@tests/authenticator';
import { credentialHolding, personalTokenHolding } from '@tests/credentials';
import { createUser, PLAIN_PASSWORD } from '@modules/users/tests/factories';
import { mintRingSecret } from '../../secrets';
import { webhookDeliveryRepository, webhookSubscriptionRepository } from '../../repository';
import { setEnvironment } from '@tests/environment';
import { declaredWebhookEvents } from '@tests/webhook-events';
import {
    clearSsrfExemptOrigins,
    registerSsrfExemptOrigin
} from '@infrastructure/adapters/ssrf-exemptions';
import { settleIdempotencyMarks } from '@infrastructure/http/middlewares/idempotency';
import { idempotencyRecordModel } from '@infrastructure/http/middlewares/idempotency-model';

setupTestDb();

/** A subscription body pointed at a URL nothing ever calls — these tests never deliver anything. */
const subscriptionBody = (overrides: Record<string, unknown> = {}) => ({
    url: 'https://example.test/inbox',
    eventTypes: ['user.updated'],
    ...overrides
});

/**
 * Creates with an `Idempotency-Key` and waits for the ledger's done-mark, which is written
 * after the answer has left: a second request sent at once may meet a 409 in flight.
 */
const createWithKey = async (
    bearer: string,
    body: Record<string, unknown> = subscriptionBody()
) => {
    const response = await api()
        .post('/webhooks/subscriptions')
        .set('Authorization', bearer)
        .set('Idempotency-Key', 'create-webhook-0001')
        .send(body);
    await settleIdempotencyMarks(1000);
    return response;
};

describe('GET /webhooks/subscriptions', () => {
    it('lists the caller’s own subscriptions, never a secret', async () => {
        const { bearer } = await authenticateAsRole('admin');
        await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());

        const response = await api().get('/webhooks/subscriptions').set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items.length).toBeGreaterThan(0);
        for (const item of response.body.items) {
            expect(item.secret).toBeUndefined();
            expect(item.newSecret).toBeUndefined();
            expect(Array.isArray(item.secretIds)).toBe(true);
        }
    });

    it('carries the caller’s actions on every row', async () => {
        const { bearer } = await authenticateAsRole('admin');
        await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());

        const response = await api().get('/webhooks/subscriptions').set('Authorization', bearer);

        expect(response.body.items[0].actions).toEqual({
            update: true,
            delete: true,
            enable: false,
            disable: true,
            createSecret: true,
            deleteSecret: false,
            readSecret: true
        });
    });

    it('orders by url when asked, and newest first when not', async () => {
        const { bearer } = await authenticateAsRole('admin');
        for (const path of ['b', 'a', 'c'])
            await api()
                .post('/webhooks/subscriptions')
                .set('Authorization', bearer)
                .send(subscriptionBody({ url: `https://example.test/${path}` }));

        const byUrl = await api()
            .get('/webhooks/subscriptions?sort=url')
            .set('Authorization', bearer);
        const byDefault = await api().get('/webhooks/subscriptions').set('Authorization', bearer);

        const paths = (response: typeof byUrl) =>
            (response.body.items as { url: string }[]).map(({ url }) => url.slice(-1));
        expect(paths(byUrl)).toEqual(['a', 'b', 'c']);
        expect(paths(byDefault)).toEqual(['c', 'a', 'b']);
    });

    it('422s a sort field the contract does not list', async () => {
        const { bearer } = await authenticateAsRole('admin');

        const response = await api()
            .get('/webhooks/subscriptions?sort=consecutiveFailures')
            .set('Authorization', bearer);

        expect(response.status).toBe(422);
    });
});

describe('GET /webhooks/subscriptions/:id', () => {
    it('answers one subscription with the shape the list rows carry', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());
        const id = String(created.body.id);

        const response = await api()
            .get(`/webhooks/subscriptions/${id}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.id).toBe(id);
        expect(response.body.secret).toBeUndefined();
        expect(response.body.actions.disable).toBe(true);
    });

    it('404s an id that matches nothing, and a malformed one alike', async () => {
        const { bearer } = await authenticateAsRole('admin');

        const unknown = await api()
            .get('/webhooks/subscriptions/000000000000000000000000')
            .set('Authorization', bearer);
        const malformed = await api()
            .get('/webhooks/subscriptions/not-an-id')
            .set('Authorization', bearer);

        expect(unknown.status).toBe(404);
        expect(malformed.status).toBe(404);
    });

    it('404s another tenant’s subscription as it would an unknown one', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const foreign = await webhookSubscriptionRepository.create({
            tenant: 'another-tenant',
            url: 'https://example.test/elsewhere',
            eventTypes: ['user.updated'],
            secrets: [{ id: 's', ciphertext: 'c', createdAt: new Date() }]
        });

        const response = await api()
            .get(`/webhooks/subscriptions/${String(foreign._id)}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(404);
    });
});

describe('POST /webhooks/subscriptions', () => {
    it('creates a subscription and returns its first secret', async () => {
        const { bearer } = await authenticateAsRole('admin');

        const response = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());

        expect(response.status).toBe(201);
        expect(typeof response.body.secret).toBe('string');
        expect(response.body.secret.startsWith('whsec_')).toBe(true);
        expect(response.body.eventTypes).toEqual(['user.updated']);
        expect(response.body.enabled).toBe(true);
        expect(response.body.consecutiveFailures).toBe(0);
    });

    it('answers the webhook already made, without its secret, when the create is repeated with its key', async () => {
        const { bearer } = await authenticateAsRole('admin');

        const first = await createWithKey(bearer);
        const second = await createWithKey(bearer);

        expect(first.status).toBe(201);
        expect(second.status).toBe(201);
        expect(second.headers['idempotent-replayed']).toBe('true');
        expect(second.body.id).toBe(first.body.id);
        expect(second.body).not.toHaveProperty('secret');
        await expect(webhookSubscriptionRepository.count()).resolves.toBe(1);
    });

    it('never writes the secret into the ledger', async () => {
        const { bearer } = await authenticateAsRole('admin');

        await createWithKey(bearer);

        const rows = await idempotencyRecordModel.find().lean();
        expect(rows).toHaveLength(1);
        // A row that has the tag: the list of fields covers the body, not the replayed headers.
        expect(rows[0]?.headers).toHaveProperty('ETag');
        expect(JSON.stringify(rows)).not.toContain('whsec_');
    });

    it('refuses the key for another webhook', async () => {
        const { bearer } = await authenticateAsRole('admin');

        await createWithKey(bearer);
        const other = await createWithKey(
            bearer,
            subscriptionBody({ url: 'https://example.test/other' })
        );

        expect(other.status).toBe(422);
        expect(other.body.errors[0].code).toBe('IDEMPOTENCY_KEY_MISMATCH');
        await expect(webhookSubscriptionRepository.count()).resolves.toBe(1);
    });

    it('makes a webhook each time when no key is sent', async () => {
        const { bearer } = await authenticateAsRole('admin');

        for (let attempt = 0; attempt < 2; attempt += 1)
            await api()
                .post('/webhooks/subscriptions')
                .set('Authorization', bearer)
                .send(subscriptionBody());

        await expect(webhookSubscriptionRepository.count()).resolves.toBe(2);
    });

    it('422s a plain http:// url', async () => {
        const { bearer } = await authenticateAsRole('admin');

        const response = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody({ url: 'http://example.test/inbox' }));

        expect(response.status).toBe(422);
    });

    it('422s an empty eventTypes list', async () => {
        const { bearer } = await authenticateAsRole('admin');

        const response = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody({ eventTypes: [] }));

        expect(response.status).toBe(422);
    });

    it('409s once the subscription cap is reached, with its code, and a delete lets it through', async () => {
        setEnvironment({ NODE_WEBHOOK_SUBSCRIPTION_CAP: '1' });
        const { bearer } = await authenticateAsRole('admin');
        const first = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());
        expect(first.status).toBe(201);

        const second = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());

        expect(second.status).toBe(409);
        expect(second.body.errors[0].code).toBe('WEBHOOK_SUBSCRIPTION_LIMIT_REACHED');

        await api()
            .delete(`/webhooks/subscriptions/${String(first.body.id)}`)
            .set('Authorization', bearer);
        const third = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());
        expect(third.status).toBe(201);
    });
});

describe('PUT /webhooks/subscriptions/:id', () => {
    it('replaces a subscription, clearing an omitted description', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody({ description: 'was here' }));

        const response = await api()
            .put(`/webhooks/subscriptions/${String(created.body.id)}`)
            .set('Authorization', bearer)
            .send({ url: 'https://example.test/inbox-2', eventTypes: ['user.updated'] });

        expect(response.status).toBe(200);
        expect(response.body.url).toBe('https://example.test/inbox-2');
        expect(response.body.enabled).toBe(true);
        expect(response.body.description).toBeUndefined();
    });

    it('422s an `enabled` field: whether it is on has its own endpoints', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());

        const response = await api()
            .put(`/webhooks/subscriptions/${String(created.body.id)}`)
            .set('Authorization', bearer)
            .send({ ...subscriptionBody(), enabled: false });

        expect(response.status).toBe(422);
    });

    it('422s a body missing a required field', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());

        const response = await api()
            .put(`/webhooks/subscriptions/${String(created.body.id)}`)
            .set('Authorization', bearer)
            .send({ url: 'https://example.test/inbox-2' });

        expect(response.status).toBe(422);
    });

    it('404s an id from outside this admin’s reach', async () => {
        const { bearer } = await authenticateAsRole('admin');

        const response = await api()
            .put('/webhooks/subscriptions/000000000000000000000000')
            .set('Authorization', bearer)
            .send(subscriptionBody());

        expect(response.status).toBe(404);
    });
});

describe('PATCH /webhooks/subscriptions/:id', () => {
    it('leaves an omitted field unchanged', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody({ description: 'was here' }));

        const response = await api()
            .patch(`/webhooks/subscriptions/${String(created.body.id)}`)
            .set('Authorization', bearer)
            .send({ eventTypes: ['user.updated'] });

        expect(response.status).toBe(200);
        expect(response.body.eventTypes).toEqual(['user.updated']);
        expect(response.body.description).toBe('was here');
    });

    it('422s an `enabled` field: whether it is on has its own endpoints', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());

        const response = await api()
            .patch(`/webhooks/subscriptions/${String(created.body.id)}`)
            .set('Authorization', bearer)
            .send({ enabled: false });

        expect(response.status).toBe(422);
    });

    it('404s an id from outside this admin’s reach', async () => {
        const { bearer } = await authenticateAsRole('admin');

        const response = await api()
            .patch('/webhooks/subscriptions/000000000000000000000000')
            .set('Authorization', bearer)
            .send({ description: 'x' });

        expect(response.status).toBe(404);
    });

    it('leaves a building failure streak alone', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());
        const id = String(created.body.id);
        const stored = await webhookSubscriptionRepository.findById(id);
        if (!stored) throw new Error('fixture subscription vanished');
        stored.consecutiveFailures = 2;
        await webhookSubscriptionRepository.save(stored);

        const response = await api()
            .patch(`/webhooks/subscriptions/${id}`)
            .set('Authorization', bearer)
            .send({ description: 'renamed' });

        expect(response.status).toBe(200);
        expect(response.body.consecutiveFailures).toBe(2);
    });
});

describe('POST /webhooks/subscriptions/:id/disable and /enable', () => {
    it('pauses by hand, leaving autoDisabledAt absent, then turns it back on', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const id = await createSubscription(bearer);

        const disabled = await api()
            .post(`/webhooks/subscriptions/${id}/disable`)
            .set('Authorization', bearer);

        expect(disabled.status).toBe(200);
        expect(disabled.body).toMatchObject({
            enabled: false,
            actions: { enable: true, disable: false }
        });
        expect(typeof disabled.body.disabledAt).toBe('string');
        expect(disabled.body.autoDisabledAt).toBeUndefined();

        const enabled = await api()
            .post(`/webhooks/subscriptions/${id}/enable`)
            .set('Authorization', bearer);

        expect(enabled.status).toBe(200);
        expect(enabled.body.enabled).toBe(true);
        expect(enabled.body.disabledAt).toBeUndefined();
    });

    it('enabling clears the auto-disable marker and the failure streak', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const id = await createSubscription(bearer);
        const stored = await webhookSubscriptionRepository.findById(id);
        if (!stored) throw new Error('fixture subscription vanished');
        stored.consecutiveFailures = 4;
        stored.disabledAt = new Date();
        stored.autoDisabledAt = stored.disabledAt;
        await webhookSubscriptionRepository.save(stored);

        const response = await api()
            .post(`/webhooks/subscriptions/${id}/enable`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.consecutiveFailures).toBe(0);
        expect(response.body.disabledAt).toBeUndefined();
        expect(response.body.autoDisabledAt).toBeUndefined();
    });

    it('409s enabling an enabled subscription, and leaves its streak alone', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const id = await createSubscription(bearer);
        const stored = await webhookSubscriptionRepository.findById(id);
        if (!stored) throw new Error('fixture subscription vanished');
        stored.consecutiveFailures = 2;
        await webhookSubscriptionRepository.save(stored);

        const response = await api()
            .post(`/webhooks/subscriptions/${id}/enable`)
            .set('Authorization', bearer);

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('WEBHOOK_SUBSCRIPTION_ALREADY_ENABLED');
        const after = await webhookSubscriptionRepository.findById(id);
        expect(after?.consecutiveFailures).toBe(2);
    });

    it('409s disabling a disabled subscription', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const id = await createSubscription(bearer);
        await api().post(`/webhooks/subscriptions/${id}/disable`).set('Authorization', bearer);

        const response = await api()
            .post(`/webhooks/subscriptions/${id}/disable`)
            .set('Authorization', bearer);

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('WEBHOOK_SUBSCRIPTION_ALREADY_DISABLED');
    });

    it.each(['enable', 'disable'])(
        '404s %s on an id from outside this admin’s reach',
        async (verb) => {
            const { bearer } = await authenticateAsRole('admin');

            const response = await api()
                .post(`/webhooks/subscriptions/000000000000000000000000/${verb}`)
                .set('Authorization', bearer);

            expect(response.status).toBe(404);
        }
    );
});

describe('POST /webhooks/subscriptions/:id/secrets', () => {
    it('adds a secret to the ring, returning newSecret and leaving the old one active too', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());

        const response = await api()
            .post(`/webhooks/subscriptions/${String(created.body.id)}/secrets`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(typeof response.body.newSecret).toBe('string');
        expect(response.body.secretIds).toHaveLength(2);
        // The first secret keeps signing for the overlap window, and the wire says until when.
        expect(response.body.retiringSecrets).toEqual([
            { id: created.body.secretIds[0], retiresAt: expect.any(String) }
        ]);
        expect(response.body.actions.deleteSecret).toBe(true);
        expect(created.body.retiringSecrets).toEqual([]);
    });

    it('keeps every replaced secret, each with its own end time', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());
        const url = `/webhooks/subscriptions/${String(created.body.id)}/secrets`;

        const first = await api().post(url).set('Authorization', bearer);
        const second = await api().post(url).set('Authorization', bearer);

        const [original] = created.body.secretIds as string[];
        const [, replacement] = first.body.secretIds as string[];
        expect(second.body.secretIds).toEqual([original, replacement, expect.any(String)]);
        // The second rotation leaves the first secret's end where the first one set it.
        expect(second.body.retiringSecrets).toEqual([
            first.body.retiringSecrets[0],
            { id: replacement, retiresAt: expect.any(String) }
        ]);
    });

    it('404s an id from outside this admin’s reach', async () => {
        const { bearer } = await authenticateAsRole('admin');

        const response = await api()
            .post('/webhooks/subscriptions/000000000000000000000000/secrets')
            .set('Authorization', bearer);

        expect(response.status).toBe(404);
    });
});

describe('DELETE /webhooks/subscriptions/:id/secrets/:secretId', () => {
    it('404s a secretId the ring does not carry, without touching the ring', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());

        const response = await api()
            .delete(`/webhooks/subscriptions/${String(created.body.id)}/secrets/not-a-real-id`)
            .set('Authorization', bearer);

        expect(response.status).toBe(404);

        const stored = await webhookSubscriptionRepository.findById(String(created.body.id));
        expect(stored?.secrets).toHaveLength(1);
    });

    it('422s a removal that would empty the ring', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());
        const [onlySecretId] = created.body.secretIds as string[];

        const response = await api()
            .delete(`/webhooks/subscriptions/${String(created.body.id)}/secrets/${onlySecretId}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(422);
    });

    it('drops the old secret once a rotation leaves two', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());
        const [originalSecretId] = created.body.secretIds as string[];
        await api()
            .post(`/webhooks/subscriptions/${String(created.body.id)}/secrets`)
            .set('Authorization', bearer);

        const response = await api()
            .delete(
                `/webhooks/subscriptions/${String(created.body.id)}/secrets/${originalSecretId}`
            )
            .set('Authorization', bearer);

        expect(response.status).toBe(204);
        expect(response.body).toEqual({});
        expect(response.headers).not.toHaveProperty('etag');

        const read = await api()
            .get(`/webhooks/subscriptions/${String(created.body.id)}`)
            .set('Authorization', bearer);
        expect(read.body.secretIds).toHaveLength(1);
        expect(read.body.secretIds).not.toContain(originalSecretId);
    });
});

/**
 * A webhook of an event a manager may read too, so both roles may create and read it, made as
 * `bearer`; answers its path, its first secret and that secret's id.
 */
const createdWebhook = async (bearer: string) => {
    const response = await api()
        .post('/webhooks/subscriptions')
        .set('Authorization', bearer)
        .send(subscriptionBody({ eventTypes: ['note.published'] }));
    expect(response.status).toBe(201);
    const id = String(response.body.id);
    return {
        path: `/webhooks/subscriptions/${id}`,
        id,
        secretId: (response.body.secretIds as string[])[0],
        secret: String(response.body.secret)
    };
};

/** Move each stored secret's mint time back, oldest first, in hours. */
const ringAged = async (id: string, ...hoursAgo: number[]) => {
    const row = await webhookSubscriptionRepository.findById(id);
    if (!row) throw new Error('setup failed: no subscription');
    row.secrets = row.secrets.map((entry, index) => ({
        id: entry.id,
        ciphertext: entry.ciphertext,
        createdAt: new Date(Date.now() - hoursAgo[index] * 3_600_000)
    }));
    await webhookSubscriptionRepository.save(row);
};

describe('reading a secret again', () => {
    afterEach(() => jest.useRealTimers());

    it.each(['admin', 'manager'])(
        'answers the same secret the create answered, to the %s',
        async (role) => {
            const { bearer } = await authenticateAsRole(role);
            const webhook = await createdWebhook(bearer);

            const response = await api()
                .get(`${webhook.path}/secrets/${webhook.secretId}`)
                .set('Authorization', bearer);

            expect(response.status).toBe(200);
            expect(response.body).toEqual({ id: webhook.secretId, secret: webhook.secret });
            expect(response.headers['cache-control']).toContain('no-store');
            expect(response.headers.etag).toBeDefined();
        }
    );

    it('answers every secret that still signs', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const webhook = await createdWebhook(bearer);
        const rotated = await api().post(`${webhook.path}/secrets`).set('Authorization', bearer);
        const [, newId] = rotated.body.secretIds as string[];

        const older = await api()
            .get(`${webhook.path}/secrets/${webhook.secretId}`)
            .set('Authorization', bearer);
        const newer = await api()
            .get(`${webhook.path}/secrets/${newId}`)
            .set('Authorization', bearer);

        expect(older.body.secret).toBe(webhook.secret);
        expect(newer.body.secret).toBe(rotated.body.newSecret);
    });

    it('asks for a code when the session was opened without one', async () => {
        const owner = await createUser(
            { email: 'codeless@example.com', verifiedAt: new Date() },
            'admin'
        );
        const bearer = await loginBearer(owner.email, PLAIN_PASSWORD, {}, { arm: false });
        await armStaffAuthenticator(owner.email);
        const webhook = await createdWebhook(bearer);

        const response = await api()
            .get(`${webhook.path}/secrets/${webhook.secretId}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(401);
        expect(response.body.errors[0].code).toBe('REAUTH_REQUIRED');
        expect(response.body.errors[0].details.methods).toEqual(['otp']);
    });

    it('asks again after five minutes', async () => {
        const { bearer, user } = await authenticateAsRole('admin');
        const webhook = await createdWebhook(bearer);
        const stale = await staleBearerFor(user, 'critical');

        const response = await api()
            .get(`${webhook.path}/secrets/${webhook.secretId}`)
            .set('Authorization', stale);

        expect(response.status).toBe(401);
        expect(response.body.errors[0].code).toBe('REAUTH_REQUIRED');
    });

    it('refuses a role without the permission', async () => {
        const admin = await authenticateAsRole('admin');
        const webhook = await createdWebhook(admin.bearer);
        const { bearer } = await authenticateAsRole('support');

        const response = await api()
            .get(`${webhook.path}/secrets/${webhook.secretId}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(403);
        expect(response.body.errors[0].code).toBe('FORBIDDEN');
    });

    it.each([
        ['an API key', () => credentialHolding(['read:WebhookSubscription'])],
        [
            'a personal token',
            () =>
                personalTokenHolding(['read:WebhookSubscription'], 'manager').then(
                    ({ secret }) => secret
                )
        ]
    ])('refuses %s, which reads the webhook itself', async (_name, credential) => {
        const admin = await authenticateAsRole('admin');
        const webhook = await createdWebhook(admin.bearer);
        const bearer = `Bearer ${await credential()}`;

        const own = await api().get(webhook.path).set('Authorization', bearer);
        const reading = await api()
            .get(`${webhook.path}/secrets/${webhook.secretId}`)
            .set('Authorization', bearer);

        expect(own.status).toBe(200);
        expect(reading.status).toBe(401);
    });

    it('answers 404 for an unknown secret, an ended one, and another tenant’s webhook', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const webhook = await createdWebhook(bearer);
        const rotated = await api().post(`${webhook.path}/secrets`).set('Authorization', bearer);
        const [, newId] = rotated.body.secretIds as string[];
        // The first ended an hour ago: its successor is older than the overlap window.
        await ringAged(webhook.id, 50, 25);
        const { entry } = mintRingSecret();
        const foreign = await webhookSubscriptionRepository.create({
            tenant: 'another-tenant',
            url: 'https://example.test/foreign',
            eventTypes: ['note.published'],
            secrets: [entry]
        });
        const statusOf = (url: string) =>
            api()
                .get(url)
                .set('Authorization', bearer)
                .then((response) => response.status);

        // The living one first: without it a 404 below would only say there is no such route.
        const answers = [
            await statusOf(`${webhook.path}/secrets/${newId}`),
            await statusOf(`${webhook.path}/secrets/not-a-real-id`),
            await statusOf(`${webhook.path}/secrets/${webhook.secretId}`),
            await statusOf(`/webhooks/subscriptions/${String(foreign._id)}/secrets/${entry.id}`)
        ];

        expect(answers).toEqual([200, 404, 404, 404]);
    });
});

describe('DELETE /webhooks/subscriptions/:id', () => {
    it('permanently removes the subscription', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());

        const response = await api()
            .delete(`/webhooks/subscriptions/${String(created.body.id)}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(204);

        const listed = await api().get('/webhooks/subscriptions').set('Authorization', bearer);
        expect(
            (listed.body.items as { id: string }[]).some(
                (item) => item.id === String(created.body.id)
            )
        ).toBe(false);
    });
});

describe('GET /webhooks/deliveries', () => {
    it('answers an empty page when nothing has been delivered yet', async () => {
        const { bearer } = await authenticateAsRole('admin');

        const response = await api().get('/webhooks/deliveries').set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toEqual([]);
    });

    it('says per row whether a replay would be accepted: not while its subscription is off', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const live = await createSubscription(bearer);
        const paused = await createSubscription(bearer);
        await api().post(`/webhooks/subscriptions/${paused}/disable`).set('Authorization', bearer);
        const { tenant } = (await webhookSubscriptionRepository.findById(live))!;
        for (const subscriptionId of [live, paused])
            await webhookDeliveryRepository.create({
                tenant,
                subscriptionId: new Types.ObjectId(subscriptionId),
                eventId: `evt_${subscriptionId}`,
                eventType: 'user.updated',
                subjectId: `subject_${subscriptionId}`,
                payload: {},
                attempt: 1,
                status: 'exhausted'
            });

        const response = await api().get('/webhooks/deliveries').set('Authorization', bearer);

        const replayBySubscription = Object.fromEntries(
            (
                response.body.items as {
                    subscriptionId: string;
                    actions: { replay: boolean };
                }[]
            ).map((row) => [row.subscriptionId, row.actions.replay])
        );
        expect(replayBySubscription).toEqual({ [live]: true, [paused]: false });
        // The admin reads `user.updated`, so each row names the record it is about.
        expect(
            (response.body.items as { subjectId: string }[]).map((row) => row.subjectId).toSorted()
        ).toEqual([`subject_${live}`, `subject_${paused}`].toSorted());
    });

    it('422s an unrecognised status filter', async () => {
        const { bearer } = await authenticateAsRole('admin');

        const response = await api()
            .get('/webhooks/deliveries?status=not-a-real-status')
            .set('Authorization', bearer);

        expect(response.status).toBe(422);
    });
});

/** One exhausted delivery filed under `tenant` for `subscriptionId`. */
const fileDelivery = (tenant: string, subscriptionId: string) =>
    webhookDeliveryRepository.create({
        tenant,
        subscriptionId: new Types.ObjectId(subscriptionId),
        eventId: `evt_item_${subscriptionId}`,
        eventType: 'user.updated',
        subjectId: `subject_${subscriptionId}`,
        payload: {},
        attempt: 1,
        status: 'exhausted'
    });

describe('GET /webhooks/deliveries/:id', () => {
    it('reads one delivery of the caller’s tenant, with its replay action', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const id = await createSubscription(bearer);
        const { tenant } = (await webhookSubscriptionRepository.findById(id))!;
        const delivery = await fileDelivery(tenant, id);

        const response = await api()
            .get(`/webhooks/deliveries/${String(delivery._id)}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
            id: String(delivery._id),
            status: 'exhausted',
            subjectId: `subject_${id}`,
            actions: { replay: true }
        });
    });

    it('answers 404 for another tenant’s delivery, an unknown id and a malformed one', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const id = await createSubscription(bearer);
        const foreign = await fileDelivery('another-tenant', id);

        const statuses = await Promise.all(
            [String(foreign._id), '000000000000000000000000', 'not-an-id'].map((target) =>
                api()
                    .get(`/webhooks/deliveries/${target}`)
                    .set('Authorization', bearer)
                    .then((response) => response.status)
            )
        );

        expect(statuses).toEqual([404, 404, 404]);
    });
});

describe('POST /webhooks/deliveries/:id/replay', () => {
    /**
     * A real replay: it makes one outbound attempt, to a `.test` host that never resolves — so the
     * attempt fails, as a dead endpoint's would, and the answer is the delivery as it now stands.
     * What is checked is that answer's shape, not the endpoint's health.
     */
    it('matches the contract for an exhausted delivery replayed by an operator', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());
        // Filed under the subscription's own tenant — replay only sees the caller's tenant.
        const subscription = await webhookSubscriptionRepository.findById(
            created.body.id as string
        );
        const delivery = await webhookDeliveryRepository.create({
            tenant: subscription!.tenant,
            subscriptionId: new Types.ObjectId(created.body.id as string),
            eventId: 'evt_contract_replay',
            eventType: 'user.updated',
            subjectId: 'subject_replayed',
            payload: { orderId: 'order_1' },
            attempt: 1,
            status: 'exhausted',
            nextAttemptAt: new Date()
        });

        const response = await api()
            .post(`/webhooks/deliveries/${String(delivery._id)}/replay`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.id).toBe(String(delivery._id));
        expect(response.body.attempt).toBeGreaterThan(1);
        expect(response.body.subjectId).toBe('subject_replayed');
        expect(response.body.actions).toEqual({ replay: true });
    });

    it('409s while the subscription is disabled, with its code, and leaves the row alone', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const id = await createSubscription(bearer);
        const subscription = await webhookSubscriptionRepository.findById(id);
        const delivery = await webhookDeliveryRepository.create({
            tenant: subscription!.tenant,
            subscriptionId: new Types.ObjectId(id),
            eventId: 'evt_contract_replay_disabled',
            eventType: 'user.updated',
            payload: { orderId: 'order_1' },
            attempt: 1,
            status: 'exhausted'
        });
        await api().post(`/webhooks/subscriptions/${id}/disable`).set('Authorization', bearer);

        const response = await api()
            .post(`/webhooks/deliveries/${String(delivery._id)}/replay`)
            .set('Authorization', bearer);

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('WEBHOOK_SUBSCRIPTION_DISABLED');
        const stored = await webhookDeliveryRepository.findById(String(delivery._id));
        expect(stored).toMatchObject({ status: 'exhausted', attempt: 1 });
    });

    it('404s a delivery id that does not exist', async () => {
        const { bearer } = await authenticateAsRole('admin');

        const response = await api()
            .post('/webhooks/deliveries/000000000000000000000000/replay')
            .set('Authorization', bearer);

        expect(response.status).toBe(404);
    });
});

describe('GET /webhooks/events', () => {
    it('serves the events the deployed modules declare', async () => {
        const { bearer } = await authenticateAsRole('admin');

        const response = await api().get('/webhooks/events').set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(
            (response.body.items as { name: string }[]).map((event) => event.name).toSorted()
        ).toEqual(declaredWebhookEvents());
    });
});

/** Creates a valid subscription and returns its id, for the replace and update cases. */
const createSubscription = async (bearer: string): Promise<string> => {
    const created = await api()
        .post('/webhooks/subscriptions')
        .set('Authorization', bearer)
        .send(subscriptionBody());
    return String(created.body.id);
};

describe('an event filter must name events the catalogue lists', () => {
    it('422s a create naming an unknown event, listing it under the eventTypes field', async () => {
        const { bearer } = await authenticateAsRole('admin');

        const response = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody({ eventTypes: ['user.updated', 'order.payd'] }));

        expect(response.status).toBe(422);
        // The contract's enum refuses it before the service: the field names the offending item.
        expect(response.body.errors[0].details).toEqual({ field: 'eventTypes.1' });
        expect(await webhookSubscriptionRepository.count({})).toBe(0);
    });

    it('accepts the * wildcard, alone or beside a listed name', async () => {
        // `*` carries every event, so only a caller who reads them all (the admin) may write it.
        const { bearer } = await authenticateAsRole('admin');

        const response = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody({ eventTypes: ['*', 'user.updated'] }));

        expect(response.status).toBe(201);
    });

    it.each([
        ['PUT', {}],
        ['PATCH', {}]
    ] as const)(
        '422s a %s naming an unknown event and keeps the stored filter',
        async (verb, rest) => {
            const { bearer } = await authenticateAsRole('admin');
            const id = await createSubscription(bearer);

            const response = await api()
                [verb === 'PUT' ? 'put' : 'patch'](`/webhooks/subscriptions/${id}`)
                .set('Authorization', bearer)
                .send({ ...subscriptionBody({ eventTypes: ['not.an.event'] }), ...rest });

            expect(response.status).toBe(422);
            expect(response.body.errors[0].details).toEqual({ field: 'eventTypes.0' });
            const stored = await webhookSubscriptionRepository.findById(id);
            expect(stored?.eventTypes).toEqual(['user.updated']);
        }
    );
});

/** The next lookup answers a private address, as a hostile DNS record would. */
const resolvesToPrivateAddress = () => jest.mocked(resolve4).mockResolvedValueOnce(['10.0.0.5']);

describe('a private target is refused at create and update', () => {
    afterEach(() => {
        clearSsrfExemptOrigins();
    });

    it('422s a create whose host resolves to a private address, naming the url field', async () => {
        const { bearer } = await authenticateAsRole('admin');
        resolvesToPrivateAddress();

        const response = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody({ url: 'https://internal.example.test/hook' }));

        expect(response.status).toBe(422);
        expect(response.body.errors[0].details).toEqual({ field: 'url' });
        expect(await webhookSubscriptionRepository.count({})).toBe(0);
    });

    it.each([
        ['PUT', { eventTypes: ['user.updated'] }],
        ['PATCH', {}]
    ] as const)('422s a %s that moves the url to a private address', async (verb, rest) => {
        const { bearer } = await authenticateAsRole('admin');
        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());
        resolvesToPrivateAddress();

        const response = await api()
            [verb.toLowerCase() as 'put' | 'patch'](
                `/webhooks/subscriptions/${String(created.body.id)}`
            )
            .set('Authorization', bearer)
            .send({ url: 'https://internal.example.test/hook', ...rest });

        expect(response.status).toBe(422);
    });

    it('does not look the host up again when an edit leaves the url as it is', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const created = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody());
        jest.mocked(resolve4).mockClear();

        const response = await api()
            .patch(`/webhooks/subscriptions/${String(created.body.id)}`)
            .set('Authorization', bearer)
            .send({ url: subscriptionBody().url, description: 'renamed' });

        expect(response.status).toBe(200);
        expect(resolve4).not.toHaveBeenCalled();
    });

    it('lets a registered exempt origin through, private address and all', async () => {
        const { bearer } = await authenticateAsRole('admin');
        registerSsrfExemptOrigin('https://sink.internal');
        resolvesToPrivateAddress();

        const response = await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', bearer)
            .send(subscriptionBody({ url: 'https://sink.internal/hook' }));

        expect(response.status).toBe(201);
    });
});
