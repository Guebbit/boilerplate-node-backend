// requires-module: tasks
/**
 * @module
 * An `Idempotency-Key` an anonymous caller sends is a fresh run against a signed-in caller who
 * used the same key first. The signed-in half of the scope rule is
 * `idempotency-caller-scope.test.ts`; this half needs a route that takes an anonymous caller,
 * `POST /tasks`, so a tier without the tasks module carries no such file.
 *
 * @see docs/understand/idempotency.md#how-it-works
 */
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs } from '@tests/http';
import { idempotencyRecordModel } from '@infrastructure/http/middlewares/idempotency-model';

setupTestDb();

/** The same body both callers send, so only the caller can differ. */
const PAYLOAD = {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    subject: 'Broken checkout',
    message: 'The checkout button does nothing on mobile.'
};

/** The key both callers reuse. */
const KEY = 'shared-key-1';

describe('Idempotency-Key — scoped per caller, anonymous', () => {
    it('runs an anonymous caller fresh against a signed-in caller who used the key first', async () => {
        const alice = await authenticateAs('user');

        await api()
            .post('/tasks')
            .set('Authorization', alice.bearer)
            .set('Idempotency-Key', KEY)
            .send(PAYLOAD);
        const anonymous = await api().post('/tasks').set('Idempotency-Key', KEY).send(PAYLOAD);

        expect(anonymous.status).toBe(202);
        expect(anonymous.headers['idempotent-replayed']).toBeUndefined();
        expect(await idempotencyRecordModel.countDocuments({ key: KEY })).toBe(2);
    });
});
