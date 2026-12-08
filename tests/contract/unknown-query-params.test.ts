/**
 * An unknown query parameter is a 422, not a silent no-op. A typo or a stale filter name that is
 * dropped quietly returns everything the caller may read, as though the filter had been honoured.
 *
 * The sweep over every route with a query fixture lives in `request-contract.test.ts`.
 */
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAsRole } from '@tests/http';

setupTestDb();

describe('a stray query parameter on a list read', () => {
    // A filter name no note read declares, as a stale client would still send it.
    it('refuses an undeclared actorUserId filter on the notes read', async () => {
        const { bearer } = await authenticateAsRole('admin');

        const response = await api().get('/notes?actorUserId=abc').set('Authorization', bearer);

        expect(response.status).toBe(422);
    });
});
