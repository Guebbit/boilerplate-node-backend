/**
 * @module
 * A sign-in token that no longer names a live session, presented on the shop's public routes
 * (`POST /tasks`, `POST /analytics/events`): refused 401 `invalid_token`, as
 * `stale-bearer-public-routes.test.ts` shows for a page anyone may read. Its own file because
 * `demo:remove` takes every test that imports a shop module.
 */

import { api, authenticateAs } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { solvedChallenge, useAltcha } from '@tests/altcha';
import { dropAllSessions } from '@modules/account/tests/factories';
import { findAllTasks } from '@modules/tasks/tests/factories';

setupTestDb();

/** A valid contact message. */
const CONTACT_PAYLOAD = {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    subject: 'Broken checkout',
    message: 'The checkout button does nothing on mobile.'
};

describe('POST /tasks, which accepts a sign-in without requiring one', () => {
    beforeEach(() => {
        useAltcha();
    });

    it('refuses a revoked bearer 401, and the single-use human check is not spent', async () => {
        const { user, bearer } = await authenticateAs('user');
        await dropAllSessions(user.id);
        const challenge = await solvedChallenge();

        const refused = await api()
            .post('/tasks')
            .set('Authorization', bearer)
            .set(challenge)
            .send(CONTACT_PAYLOAD);
        // The same solution, on the retry the client makes without the dead token.
        const retried = await api().post('/tasks').set(challenge).send(CONTACT_PAYLOAD);

        expect(refused.status).toBe(401);
        expect(refused.headers['www-authenticate']).toBe('Bearer error="invalid_token"');
        expect(retried.status).toBe(202);
        expect(await findAllTasks()).toHaveLength(1);
    });

    it('files the message under the signed-in sender while the bearer is good', async () => {
        const { user, bearer } = await authenticateAs('user');

        const response = await api()
            .post('/tasks')
            .set('Authorization', bearer)
            .set(await solvedChallenge())
            .send(CONTACT_PAYLOAD);

        expect(response.status).toBe(202);
        const [stored] = await findAllTasks();
        expect(String(stored?.subjectId)).toBe(String(user._id));
    });

    it('files a guest message as before when no bearer is sent', async () => {
        const response = await api()
            .post('/tasks')
            .set(await solvedChallenge())
            .send(CONTACT_PAYLOAD);

        expect(response.status).toBe(202);
        const [stored] = await findAllTasks();
        expect(stored?.subjectId).toBeUndefined();
    });
});

/**
 * The relay answers a guest 204 for an event a module declares (the shop's, in
 * `src/modules/products/tests/integration/analytics-relay.test.ts`); here only the credential check,
 * which runs before the body is read.
 */
describe('POST /analytics/events', () => {
    const VIEW = { event: 'product_viewed', productId: '65a1b2c3d4e5f60718293a4b' };

    it('refuses a revoked bearer 401', async () => {
        const { user, bearer } = await authenticateAs('user');
        await dropAllSessions(user.id);

        const response = await api()
            .post('/analytics/events')
            .set('Authorization', bearer)
            .send(VIEW);

        expect(response.status).toBe(401);
    });
});
