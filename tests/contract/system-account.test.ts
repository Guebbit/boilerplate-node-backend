// requires-module: account
/**
 * Contract test for the 422 envelope on an unauthenticated route.
 *
 * Split from `system.test.ts`: `POST /account/login` is an open route that validates a body,
 * and notes has no open route that validates a body, so this case needs the `account` module.
 */
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api } from '@tests/http';

setupTestDb();

describe('error envelopes', () => {
    it('matches the 422 contract for an invalid payload', async () => {
        const response = await api().post('/account/login').send({ email: 'not-an-email' });

        expect(response.status).toBe(422);
    });
});
