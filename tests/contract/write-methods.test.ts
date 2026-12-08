/**
 * The write-method standard, over real HTTP.
 *
 * One file for the rules that hold across modules: an empty string is never a value, a create
 * says where the new thing lives, and so on. A rule that belongs to one module's write lives in
 * that module's own tests.
 *
 * @see docs/understand/write-methods.md#the-three-verbs-in-one-table
 */

import { randomUUID } from 'node:crypto';
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs } from '@tests/http';
import { MISSING_ID } from '@tests/ids';

setupTestDb();

/** What one row of a table sends: the verb, the URL, and the body. */
type WriteCase = readonly [method: 'post' | 'put' | 'patch', url: string, body: object];

/**
 * Every free-text write field that carries `minLength: 1`, with `''` in it. The rest of each body
 * is valid, so the empty string is the only reason for the 422.
 */
const EMPTY_STRING_CASES: readonly WriteCase[] = [
    ['post', '/notes', { title: '', body: 'Hello' }],
    ['patch', `/notes/${MISSING_ID}`, { title: '' }]
];

describe('an empty string is never a stored value', () => {
    it.each(EMPTY_STRING_CASES)('%s %s answers 422', async (method, url, body) => {
        const { bearer } = await authenticateAs('admin');

        // The key rides on every case: a door that requires one refuses (400) before the body.
        const response = await api()
            [method](url)
            .set('Authorization', bearer)
            .set('Idempotency-Key', randomUUID())
            .send(body);

        expect(response.status).toBe(422);
    });
});

describe('the body media type', () => {
    // Bug W8: a PATCH in any other type parsed as `{}`, which every all-optional schema accepts.
    it('refuses a PATCH body in an undeclared type with 415, changing nothing', async () => {
        const { bearer } = await authenticateAs('admin');
        const created = await api()
            .post('/notes')
            .set('Authorization', bearer)
            .send({ title: 'First', body: 'Hello' });

        const response = await api()
            .patch(`/notes/${String(created.body.id)}`)
            .set('Authorization', bearer)
            .set('Content-Type', 'text/plain')
            .send('title=someone-else');

        expect(response.status).toBe(415);
        expect(response.headers['accept-patch']).toBe(
            'application/json, application/merge-patch+json'
        );
        const read = await api()
            .get(`/notes/${String(created.body.id)}`)
            .set('Authorization', bearer);
        expect(read.body.title).toBe('First');
    });

    it('applies a PATCH sent as application/merge-patch+json', async () => {
        const { bearer } = await authenticateAs('admin');
        const created = await api()
            .post('/notes')
            .set('Authorization', bearer)
            .send({ title: 'First', body: 'Hello' });

        const response = await api()
            .patch(`/notes/${String(created.body.id)}`)
            .set('Authorization', bearer)
            .set('Content-Type', 'application/merge-patch+json')
            .send(JSON.stringify({ title: 'Merged' }));

        expect(response.status).toBe(200);
        expect(response.body.title).toBe('Merged');
    });

    it('does not offer merge-patch on a PUT', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .put(`/notes/${MISSING_ID}`)
            .set('Authorization', bearer)
            .set('Content-Type', 'application/merge-patch+json')
            .send(JSON.stringify({ title: 'abc', body: 'Hello' }));

        expect(response.status).toBe(415);
    });
});

describe('a 201 names the new resource in Location', () => {
    it('sends /notes/{id} for a created note', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .post('/notes')
            .set('Authorization', bearer)
            .send({ title: 'Located', body: 'Hello' });

        expect(response.status).toBe(201);
        expect(response.headers.location).toBe(`/notes/${String(response.body.id)}`);
    });
});

/** A well-formed two-part tag whose edit part a fresh row is not at. */
const STALE_TAG = '"1.stale"';

describe('conditional writes (RFC 9110 §13.1.1)', () => {
    /**
     * The shared response check (`@tests/contract`) fails a 200 that forgets the `ETag` the spec
     * requires, and a 412 the operation never declared — so these cases pin the spec AND the server.
     */
    it('refuses a stale If-Match on a PATCH with a documented 412', async () => {
        const { bearer } = await authenticateAs('admin');
        const created = await api()
            .post('/notes')
            .set('Authorization', bearer)
            .send({ title: 'First', body: 'Hello' });

        const response = await api()
            .patch(`/notes/${String(created.body.id)}`)
            .set('Authorization', bearer)
            .set('If-Match', STALE_TAG)
            .send({ title: 'renamed' });

        expect(response.status).toBe(412);
        expect(response.body.errors[0].code).toBe('PRECONDITION_FAILED');
    });

    it('refuses a stale If-Match on a DELETE with a documented 412', async () => {
        const { bearer } = await authenticateAs('admin');
        const created = await api()
            .post('/notes')
            .set('Authorization', bearer)
            .send({ title: 'First', body: 'Hello' });

        const response = await api()
            .delete(`/notes/${String(created.body.id)}`)
            .set('Authorization', bearer)
            .set('If-Match', STALE_TAG);

        expect(response.status).toBe(412);
    });

    it('sends the ETag on a read and on the write that follows it', async () => {
        const { bearer } = await authenticateAs('admin');
        const created = await api()
            .post('/notes')
            .set('Authorization', bearer)
            .send({ title: 'First', body: 'Hello' });
        const path = `/notes/${String(created.body.id)}`;

        const read = await api().get(path).set('Authorization', bearer);
        const write = await api()
            .patch(path)
            .set('Authorization', bearer)
            .set('If-Match', read.headers.etag)
            .send({ title: 'renamed' });

        expect(write.status).toBe(200);
        expect(write.headers.etag).not.toBe(read.headers.etag);
    });
});

describe('a revalidating read answers 304 (RFC 9110 §13.1.2)', () => {
    /**
     * `GET /notes` mounts `privateNoCache`; the bundler adds the shared `304` to it, so the
     * shared response check refuses this status if the spec stops declaring it.
     */
    it('answers a matching If-None-Match with an empty 304 that keeps the ETag', async () => {
        const { bearer } = await authenticateAs('admin');

        const read = await api().get('/notes').set('Authorization', bearer);
        const revalidated = await api()
            .get('/notes')
            .set('Authorization', bearer)
            .set('If-None-Match', read.headers.etag);

        expect(read.status).toBe(200);
        expect(revalidated.status).toBe(304);
        expect(revalidated.text).toBe('');
        expect(revalidated.headers.etag).toBe(read.headers.etag);
    });
});

describe('GET /config declares and honours its minute of caching', () => {
    // The root contract is outside `cache-policy-declared`, so this test is its guard.
    it('answers public, max-age=60, then an empty 304 to a matching If-None-Match', async () => {
        const read = await api().get('/config');
        const revalidated = await api().get('/config').set('If-None-Match', read.headers.etag);

        expect(read.status).toBe(200);
        expect(read.headers['cache-control']).toBe('public, max-age=60');
        expect(revalidated.status).toBe(304);
        expect(revalidated.text).toBe('');
    });
});
