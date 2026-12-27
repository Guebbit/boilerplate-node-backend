// requires-module: notes
/**
 * @module
 * Real-database behaviour of the `Idempotency-Key` middleware, driven through
 * `POST /notes` — an opted-in route of the module that stays when the shop is stripped.
 * `tests/unit/infrastructure/http/middlewares/idempotency.test.ts` covers the pure fingerprinting
 * logic; this is the three-way branch on a real collision.
 */

import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAsRole } from '@tests/http';
import { idempotencyRecordModel } from '@infrastructure/http/middlewares/idempotency-model';

setupTestDb();

/** A valid body for the write the replay cases repeat. */
const PAYLOAD = { title: 'First note', body: 'Hello' };

/** The editor's bearer; one account per test, since a second one at the same address is refused. */
let bearer: string;

beforeEach(async () => {
    ({ bearer } = await authenticateAsRole('editor'));
});

/** The route under test as the signed-in editor, with a key unless `key` is left out. */
const create = (body: object, key?: string) => {
    const request = api().post('/notes').set('Authorization', bearer);
    return (key === undefined ? request : request.set('Idempotency-Key', key)).send(body);
};

describe('Idempotency-Key — POST /notes', () => {
    it('replays the first response verbatim for a repeat of the same key and body', async () => {
        const first = await create(PAYLOAD, 'replay-key-1');

        expect(first.status).toBe(201);

        const second = await create(PAYLOAD, 'replay-key-1');

        expect(second.status).toBe(201);
        expect(second.headers['idempotent-replayed']).toBe('true');
        expect(second.body).toEqual(first.body);

        // One ledger row, and — the point of the whole feature — one note, not two.
        expect(await idempotencyRecordModel.countDocuments({})).toBe(1);
    });

    it("replays the first answer's Content-Language to a retry in another language", async () => {
        const first = await create(PAYLOAD, 'lang-key').set('Accept-Language', 'it');
        const second = await create(PAYLOAD, 'lang-key').set('Accept-Language', 'en');

        expect(first.headers['content-language']).toBe('it');
        expect(second.headers['idempotent-replayed']).toBe('true');
        expect(second.headers['content-language']).toBe('it');
    });

    it('replays a refusal as the problem it was, with its status and media type', async () => {
        const invalid = { ...PAYLOAD, title: '' };
        const first = await create(invalid, 'replay-error-key');
        const second = await create(invalid, 'replay-error-key');

        expect(first.status).toBe(422);
        expect(second.status).toBe(422);
        expect(second.headers['idempotent-replayed']).toBe('true');
        expect(second.type).toBe('application/problem+json');
        expect(second.body).toEqual(first.body);
    });

    it('answers 422 when the same key is reused with a different body', async () => {
        await create(PAYLOAD, 'reuse-key-1');

        const response = await create(
            { ...PAYLOAD, title: 'A completely different title' },
            'reuse-key-1'
        );

        expect(response.status).toBe(422);
        expect(response.body.errors[0].code).toBe('IDEMPOTENCY_KEY_MISMATCH');
        // The person's words: the first write may be done, and a new key would make a second one.
        expect(response.body.errors[0].message).toBe(
            'Your first try may already be saved. Check before you send it again.'
        );
    });

    it('answers 409 while a request with the same key is still in flight', async () => {
        await create(PAYLOAD, 'in-flight-key-1');

        /**
         * The first request already finished (state 'done'). Forcing it back to 'in_flight'
         * simulates a second request racing the first rather than following it — the one branch
         * an end-to-end HTTP test cannot otherwise reach without two real concurrent sockets.
         */
        await idempotencyRecordModel.updateOne(
            { key: 'in-flight-key-1' },
            { $set: { state: 'in_flight' } }
        );

        const response = await create(PAYLOAD, 'in-flight-key-1');

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('IDEMPOTENCY_IN_FLIGHT');
    });

    it('rejects a malformed key before writing to the ledger', async () => {
        const response = await create(PAYLOAD, 'has a space');

        expect(response.status).toBe(422);
        expect(await idempotencyRecordModel.countDocuments({})).toBe(0);
    });

    it('runs normally, with no ledger row at all, when no key is sent', async () => {
        const response = await create(PAYLOAD);

        expect(response.status).toBe(201);
        expect(await idempotencyRecordModel.countDocuments({})).toBe(0);
    });
});
