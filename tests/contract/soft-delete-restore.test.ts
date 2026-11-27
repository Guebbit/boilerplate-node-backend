/**
 * Every soft-deletable record is deleted, hidden, restored and hard-deleted the same way.
 *
 * Nothing here lists a module. The records come from the spec: each `POST …/{id}/restore` names
 * one, and its DELETE, `/hard` and list are the same path trimmed. A module that adds a restore
 * tomorrow is held to the sequence on its first run.
 *
 * The world is seeded as a plain customer, so the order is the customer's own; an admin does the
 * deleting and restoring.
 *
 * @see docs/build/contract-testing.md#file-map
 */
import '@tests/contract';
import { api, authenticateAs } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { errorCodeIndex, listOperations, type Operation } from '@tests/spec-walk';
import { buildUrl, prepareForDelete, requiredHeadersOf, seedWorld } from '@tests/spec-world';

setupTestDb();

/** Every restore the spec declares; `/account/restore` is the owner's own door, not a record's. */
const RESTORES = listOperations().filter(
    (operation) => operation.method === 'post' && /^\/[^{}]+\/\{id\}\/restore$/.test(operation.path)
);

/**
 * The operation the spec declares for one verb on one path.
 *
 * @param method - the HTTP verb
 * @param path - the templated path
 * @throws {Error} when the spec declares none: the record then has no such step to sweep
 */
const operationOn = (method: Operation['method'], path: string): Operation => {
    const found = listOperations().find((item) => item.method === method && item.path === path);
    if (!found) throw new Error(`soft-delete-restore: the spec has no ${method} ${path}`);
    return found;
};

/**
 * The `*_NOT_DELETED` code a restore of a live record answers 409 with.
 *
 * @param operation - the restore operation
 * @throws {Error} when the operation lists none or more than one
 */
const notDeletedCode = (operation: Operation): string => {
    const codes = (errorCodeIndex().listed[operation.operationId ?? '']?.['409'] ?? []).filter(
        (code) => code.endsWith('_NOT_DELETED')
    );
    if (codes.length !== 1)
        throw new Error(
            `${operation.path}: expected one *_NOT_DELETED code, found ${codes.length}`
        );
    return codes[0];
};

/** The plain caller's live-read status of every restore's record, so the read check cannot drop out silently. */
const plainStatuses: number[] = [];

describe('a soft delete is hidden, repeatable, restorable and ends at the hard delete', () => {
    it('finds at least one restore operation in the spec', () => {
        expect(RESTORES.length).toBeGreaterThan(0);
    });

    it.each(RESTORES.map((operation) => [operation.path, operation] as const))(
        '%s',
        async (_label, restore) => {
            const recordPath = restore.path.replace(/\/restore$/, '');
            const collectionPath = recordPath.replace(/\/\{id\}$/, '');
            const remove = operationOn('delete', recordPath);
            const hardRemove = operationOn('delete', `${recordPath}/hard`);
            const read = operationOn('get', recordPath);
            const list = operationOn('get', collectionPath);

            const { bearer: plain, user } = await authenticateAs('user');
            const { bearer: admin } = await authenticateAs('admin');
            const world = await seedWorld(user, read.path);
            const recordUrl = buildUrl(read, world);
            const id = recordUrl.slice(recordUrl.lastIndexOf('/') + 1);

            const asAdmin = (operation: Operation, url: string) =>
                api()
                    [operation.method](url)
                    .set('Authorization', admin)
                    .set(requiredHeadersOf(operation));
            const idsListed = (deleted?: string) =>
                asAdmin(list, `${collectionPath}${deleted ? `?deleted=${deleted}` : ''}`).then(
                    (response) => (response.body.items as { id: string }[]).map((item) => item.id)
                );
            const adminStatus = (operation: Operation, url: string) =>
                asAdmin(operation, url).then((response) => response.status);
            const plainReadStatus = () =>
                api()
                    .get(recordUrl)
                    .set('Authorization', plain)
                    .then((response) => response.status);
            const restoreIt = () => asAdmin(restore, `${recordUrl}/restore`);

            // 1. A plain caller reads the live row; a record they cannot read at all is skipped.
            const plainStatus = await plainReadStatus();
            plainStatuses.push(plainStatus);
            const readable = plainStatus === 200;

            // 2. The soft delete: hidden by default, shown under `include` and `only`.
            await prepareForDelete(recordPath, world);
            expect(await adminStatus(remove, recordUrl)).toBe(204);
            expect(await idsListed()).not.toContain(id);
            expect(await idsListed('include')).toContain(id);
            expect(await idsListed('only')).toContain(id);
            expect(readable ? await plainReadStatus() : 404).toBe(404);

            // 3. A repeat DELETE is 204 and the row stays hidden.
            expect(await adminStatus(remove, recordUrl)).toBe(204);
            expect(await idsListed()).not.toContain(id);

            // 4. Restore answers with the record, which is live again.
            const restored = await restoreIt();
            expect([restored.status, restored.body.id]).toEqual([200, id]);
            expect(await idsListed()).toContain(id);

            // 5. A second restore: the record is no longer deleted.
            const again = await restoreIt();
            expect([again.status, again.body.errors?.[0]?.code]).toEqual([
                409,
                notDeletedCode(restore)
            ]);

            // 6. Once hard-deleted, there is nothing to restore.
            expect(await adminStatus(hardRemove, `${recordUrl}/hard`)).toBe(204);
            expect(await restoreIt().then((response) => response.status)).toBe(404);
        }
    );

    it('ran the plain-read check on every record, and a customer read one where the spec says so', () => {
        // A restorable record may be staff-only (403): core has no customer-readable one.
        expect(plainStatuses.length).toBe(RESTORES.length);
        expect(plainStatuses.every((status) => status === 200 || status === 403)).toBe(true);
        const somePublic = RESTORES.some(
            (restore) => !operationOn('get', restore.path.replace(/\/restore$/, '')).requiresAuth
        );
        expect(!somePublic || plainStatuses.includes(200)).toBe(true);
    });
});
