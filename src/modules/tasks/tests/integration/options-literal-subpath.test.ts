/**
 * @module
 * A literal sub-path wins over a templated sibling for `OPTIONS`: `/tasks/summary` is not read as
 * `/tasks/{id}`, so the sibling's methods do not leak into its `Allow`. The rule itself is
 * `tests/integration/method-not-allowed.test.ts`'s; this is the one pair in the contract that
 * `tasks` owns.
 */
import { api } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';

setupTestDb();

describe('OPTIONS on a literal sub-path', () => {
    it('lets /tasks/summary win over its templated sibling', async () => {
        const response = await api().options('/tasks/summary');

        expect(response.headers.allow).toBe('GET, HEAD, OPTIONS');
    });
});
