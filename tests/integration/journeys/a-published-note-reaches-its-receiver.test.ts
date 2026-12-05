// requires-module: notes, webhooks
/**
 * @module
 * Journey: a published note reaches its receiver.
 *
 * An admin subscribes an endpoint to `note.published`. An editor writes a note: nothing is sent
 * while it is a draft. Publishing it sends exactly one signed delivery carrying the note's id and
 * title and nobody's account id; publishing it again is refused and sends nothing more.
 *
 * Asserts the chain across `notes` and `webhooks`; each module's own rules have their own tests.
 */
import '@tests/contract';
import { CreateNote201Response, CreateWebhookSubscription201Response } from '@api/schemas.zod';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs, authenticateAsRole } from '@tests/http';
import { bodyOf } from '@tests/body-of';
import { drain } from '@tests/drain';
import { startWebhookReceiver, type WebhookReceiver } from '@tests/webhook-receiver';

setupTestDb();

/** The webhook receiver the journey runs against; closed after each case. */
let receiver: WebhookReceiver | undefined;

afterEach(async () => {
    await receiver?.stop();
    receiver = undefined;
});

it('sends one signed delivery when a note is published, and none for a draft or a second publish', async () => {
    const endpoint = await startWebhookReceiver();
    receiver = endpoint;
    const { bearer: admin } = await authenticateAs('admin');
    const { secret } = bodyOf(
        await api()
            .post('/webhooks/subscriptions')
            .set('Authorization', admin)
            .send({ url: `${endpoint.url}/hook`, eventTypes: ['note.published'] }),
        CreateWebhookSubscription201Response
    );
    if (!secret) throw new Error('the subscription answered no signing secret');
    /** What the endpoint has received so far, after the delivery sweep ran. */
    const received = async () => {
        await drain('sweep:webhook-retries');

        return endpoint.received([secret]);
    };

    const { bearer: editor } = await authenticateAsRole('editor');
    const note = bodyOf(
        await api()
            .post('/notes')
            .set('Authorization', editor)
            .send({ title: 'Launch day', body: 'We are live' }),
        CreateNote201Response
    );
    expect(await received()).toHaveLength(0);

    await api().post(`/notes/${note.id}/publish`).set('Authorization', editor).expect(200);
    const [delivery, ...others] = await received();

    expect(others).toHaveLength(0);
    expect(delivery.signed).toBe(true);
    expect(delivery.type).toBe('note.published');
    // The envelope's data is the public projection: no account id rides along.
    expect(delivery.body.data).toEqual({ noteId: note.id, title: 'Launch day' });

    await api().post(`/notes/${note.id}/publish`).set('Authorization', editor).expect(409);
    expect(await received()).toHaveLength(1);
});
