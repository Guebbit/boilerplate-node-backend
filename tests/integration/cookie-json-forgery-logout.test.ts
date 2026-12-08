import { setupTestDb } from '@tests/setup-test-db';
import { api } from '@tests/http';
import { SESSION_COOKIE } from '@kernel/cookies';

/**
 * cookie-parser turns a `j:`-prefixed cookie into parsed JSON, so `<session cookie>=j:{"$ne":null}`
 * reaches a controller as an object. Reading the cookie must yield a string or nothing, or the
 * object goes on to a Mongo filter (or a string method) and answers 500.
 *
 * The same forgery through a real route: the kernel reader itself is covered in
 * `cookie-json-forgery.test.ts`.
 */

setupTestDb();

describe('a j: cookie on a credential route', () => {
    it('is read as "no session", not as an object: logout answers 204', async () => {
        const response = await api()
            .post('/account/logout')
            .set('Cookie', `${SESSION_COOKIE}=${encodeURIComponent('j:{"$ne":null}')}`);

        expect(response.status).toBe(204);
    });
});
