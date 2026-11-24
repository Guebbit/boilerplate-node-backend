/**
 * @module
 * A literal sub-path wins over a templated sibling for `OPTIONS`: `/notifications/read-all` is not read as
 * `/notifications/{id}`, so the sibling's methods do not leak into its `Allow`. The rule itself is
 * `tests/integration/method-not-allowed.test.ts`'s; this is the one pair in the contract that
 * `notifications` owns.
 */
import { api } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';

setupTestDb();

describe('OPTIONS on a literal sub-path', () => {
    it('lets /notifications/read-all win over its templated sibling', async () => {
        const response = await api().options('/notifications/read-all');

        expect(response.headers.allow).toBe('OPTIONS, POST');
    });
});
