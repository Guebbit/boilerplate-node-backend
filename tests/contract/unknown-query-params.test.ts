/**
 * An unknown query parameter is a 422, not a silent no-op. A typo or a stale filter name that is
 * dropped quietly returns everything the caller may read, as though the filter had been honoured —
 * `?actorUserId=` was documented for the audit read and ignored for as long as nobody tried it.
 *
 * The sweep over every route with a query fixture lives in `request-contract.test.ts`.
 */
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAsRole } from '@tests/http';

setupTestDb();

describe('a stray query parameter on a list read', () => {
    // Documented in the data-protection page for the audit read, and ignored until now.
    it('refuses the documented-but-undeclared actorUserId filter on the audit read', async () => {
        const { bearer } = await authenticateAsRole('admin');

        const response = await api().get('/audit?actorUserId=abc').set('Authorization', bearer);

        expect(response.status).toBe(422);
    });
});
