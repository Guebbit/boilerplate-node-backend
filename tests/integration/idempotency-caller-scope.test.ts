// requires-module: example
/**
 * @module
 * An `Idempotency-Key` is scoped to its caller: the same key sent by someone else is a fresh run,
 * never a replay of the first caller's stored answer.
 *
 * Driven through `POST /examples` with signed-in callers. Supertest sends every request from one IP,
 * so two anonymous callers could not be told apart; an account id is the caller that can. The
 * anonymous half is `tests/integration/idempotency-caller-scope-shop.test.ts`.
 *
 * @see docs/understand/idempotency.md#how-it-works
 */
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAsRole } from '@tests/http';
import { exampleRepository } from '@modules/example/repository';
import { idempotencyRecordModel } from '@infrastructure/http/middlewares/idempotency-model';

setupTestDb();

/** The same body every caller sends, so only the caller can differ between requests. */
const PAYLOAD = { title: 'First note', body: 'Hello' };

/** The key every caller reuses. */
const KEY = 'shared-key-1';

describe('Idempotency-Key — scoped per caller', () => {
    it('runs a second signed-in caller fresh, though the key and the body are identical', async () => {
        const alice = await authenticateAsRole('editor');
        const bob = await authenticateAsRole('manager');

        const first = await api()
            .post('/examples')
            .set('Authorization', alice.bearer)
            .set('Idempotency-Key', KEY)
            .send(PAYLOAD);
        const second = await api()
            .post('/examples')
            .set('Authorization', bob.bearer)
            .set('Idempotency-Key', KEY)
            .send(PAYLOAD);

        expect(first.status).toBe(201);
        expect(second.status).toBe(201);
        expect(second.headers['idempotent-replayed']).toBeUndefined();
        expect(await exampleRepository.count({})).toBe(2);
        expect(await idempotencyRecordModel.countDocuments({ key: KEY })).toBe(2);
    });
});
