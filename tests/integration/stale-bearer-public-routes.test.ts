/**
 * A sign-in token that no longer names a live session, presented on a page anyone may read.
 *
 * It is refused with 401 `invalid_token` (RFC 6750 §3.1) so the client can refresh and carry on as
 * the person it was, instead of the page quietly answering as a guest and the session never being
 * seen as active. No token at all is still a guest. The idle reason is covered next to the idle
 * timeout, in `account`'s own suite. The tasks and analytics routes are
 * `tests/integration/stale-bearer-public-routes-shop.test.ts`.
 */

import { api, authenticateAs } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { dropAllSessions } from '@modules/account/tests/factories';

setupTestDb();

describe('a revoked bearer on GET /locales/:locale', () => {
    it('is refused 401 invalid_token, not served as a guest', async () => {
        const { user, bearer } = await authenticateAs('user');
        await dropAllSessions(user.id);

        const response = await api().get('/locales/en').set('Authorization', bearer);

        expect(response.status).toBe(401);
        expect(response.headers['www-authenticate']).toBe('Bearer error="invalid_token"');
    });

    it('is a guest read when no bearer is sent at all', async () => {
        const response = await api().get('/locales/en');

        expect(response.status).toBe(200);
    });

    it('is a read as the person while the bearer is still good', async () => {
        const { bearer } = await authenticateAs('user');

        const response = await api().get('/locales/en').set('Authorization', bearer);

        expect(response.status).toBe(200);
    });
});
