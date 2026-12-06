/**
 * @module
 * A create, a restore or an action answers the resource's REAL tag and names it in
 * `Content-Location` (RFC 9110 §8.8.3, §15.3.2, §6.4.2 rule 7), so the next edit needs no read —
 * proved on the one resource the empty tier has: notes.
 *
 * The shared census is `@tests/etag-answers`.
 */
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs } from '@tests/http';
import { EDITS, post, taggedWrites, type Door } from '@tests/etag-answers';

setupTestDb();

/** The doors that write a note, one per family of answer. */
const CORE_DOORS: Door[] = [
    {
        name: 'POST /notes (a create)',
        run: async () => {
            const { bearer } = await authenticateAs('admin');
            const answer = await post('/notes', bearer, { title: 'First', body: 'Hello' });
            return {
                answer,
                resource: answer.headers['content-location'],
                bearer,
                edit: EDITS.note
            };
        }
    },
    {
        name: 'POST /notes/{id}/publish',
        run: async () => {
            const { bearer } = await authenticateAs('admin');
            const created = await post('/notes', bearer, { title: 'First', body: 'Hello' });
            const resource = created.headers['content-location'];
            const answer = await post(`${resource}/publish`, bearer);
            return { answer, resource, bearer, edit: EDITS.note };
        }
    },
    {
        name: 'POST /notes/{id}/archive',
        run: async () => {
            const { bearer } = await authenticateAs('admin');
            const created = await post('/notes', bearer, { title: 'First', body: 'Hello' });
            const resource = created.headers['content-location'];
            await post(`${resource}/publish`, bearer).expect(200);
            const answer = await post(`${resource}/archive`, bearer);
            return { answer, resource, bearer, edit: EDITS.note };
        }
    },
    {
        name: 'POST /notes/{id}/unarchive',
        run: async () => {
            const { bearer } = await authenticateAs('admin');
            const created = await post('/notes', bearer, { title: 'First', body: 'Hello' });
            const resource = created.headers['content-location'];
            await post(`${resource}/publish`, bearer).expect(200);
            await post(`${resource}/archive`, bearer).expect(200);
            const answer = await post(`${resource}/unarchive`, bearer);
            return { answer, resource, bearer, edit: EDITS.note };
        }
    }
];

/** The operation each core door exercises, which the contract walk holds the spec to. */
const CORE_DOOR_OPERATIONS: Record<string, string> = {
    'POST /notes (a create)': 'createNote',
    'POST /notes/{id}/publish': 'publishNote',
    'POST /notes/{id}/archive': 'archiveNote',
    'POST /notes/{id}/unarchive': 'unarchiveNote'
};

describe('a create, a restore or an action answers the real tag of the resource it names', () => {
    it.each(CORE_DOORS)('$name', async ({ run }) => {
        const { answer, resource, bearer, edit } = await run();

        expect(answer.status).toBeLessThan(300);
        expect(answer.headers['content-location']).toBe(resource);
        const tag = answer.headers.etag;

        // The tag is accepted as If-Match on the resource it names: Express's byte-hash would 412.
        await api()
            .patch(resource)
            .set('Authorization', bearer)
            .set('If-Match', tag)
            .send(edit)
            .expect(200);
    });
});

describe('the answer is what a GET on its Content-Location returns right after (RFC 9110 §8.7)', () => {
    // The tag is a digest of the exact body, so equal tags mean equal bodies.
    it.each(CORE_DOORS)('$name', async ({ run }) => {
        const { answer, resource, bearer } = await run();

        const read = await api().get(resource).set('Authorization', bearer);

        expect(read.headers.etag).toBe(answer.headers.etag);
    });
});

describe('the contract: every write that answers a versioned resource declares its tag', () => {
    const { versioned, writes } = taggedWrites();

    it('finds versioned resources to hold writes against', () => {
        // A walk that matches nothing would pass vacuously.
        expect(versioned.size).toBeGreaterThan(0);
    });

    it('has a door for every POST it holds', () => {
        const doors = new Set(Object.values(CORE_DOOR_OPERATIONS));
        const unproven = writes
            // An edit's own answer is held by `tests/contract/write-methods.test.ts`.
            .filter(({ method }) => method === 'post')
            .filter(({ operationId }) => !doors.has(operationId))
            .map(({ operationId }) => operationId);

        expect(unproven).toEqual([]);
        // A walk that saw no write would pass vacuously.
        expect(writes.filter(({ method }) => method === 'post').length).toBeGreaterThan(2);
    });

    it('names only doors that exist', () => {
        expect(Object.keys(CORE_DOOR_OPERATIONS).toSorted()).toEqual(
            CORE_DOORS.map(({ name }) => name).toSorted()
        );
    });

    it.each(writes)('$method $operationId', ({ method, sent }) => {
        // A PATCH is a write on the resource's own URI, so it needs no `Content-Location`.
        const expected = method === 'patch' ? ['etag'] : ['etag', 'content-location'];

        expect(sent).toEqual(expect.arrayContaining(expected));
    });
});

describe('a write that answers no resource of its own carries no tag', () => {
    it('answers a search, which Express would hash, without an ETag', async () => {
        const { bearer } = await authenticateAs('admin');

        const answer = await post('/notes/search', bearer).send({}).expect(200);

        expect(answer.headers).not.toHaveProperty('etag');
        expect(answer.headers).not.toHaveProperty('content-location');
    });
});

describe('an idempotent replay of a create keeps its tag and its Content-Location', () => {
    it('sends both again, marked as a replay', async () => {
        const { bearer } = await authenticateAs('admin');
        const send = () =>
            api()
                .post('/notes')
                .set('Authorization', bearer)
                .set('Idempotency-Key', 'tagged-create-1')
                .send({ title: 'First', body: 'Hello' });

        const first = await send();
        const second = await send();

        expect(second.headers['idempotent-replayed']).toBe('true');
        expect(second.headers.etag).toBe(first.headers.etag);
        expect(second.headers['content-location']).toBe(first.headers['content-location']);
    });
});
