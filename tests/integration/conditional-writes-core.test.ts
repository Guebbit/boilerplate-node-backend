/**
 * @module
 * Conditional writes (RFC 9110 §13.1.1) on versioned rows: `ETag` on a read, optional `If-Match`
 * on a write, 412 when the row moved since the caller read it. A note is always driven; a tier
 * with more versioned resources drives those beside it.
 *
 * The version is the row's `editRevision` counter (see `src/infrastructure/persistence/versioning.ts`).
 */
import { Types, connection } from 'mongoose';
import { api, authenticateAs } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { noteModel } from '@modules/notes/model';

setupTestDb();

/** The one versioned resource, described so every case below drives it the same way. */
const resource = {
    /** The resource's name in the test title. */
    name: 'a note',
    /** The collection that holds the row, to read its stored counter. */
    collection: 'notes',
    /** Creates a note as the key's holder: the path that writes and reads it, the bearer, and the id. */
    seed: async () => {
        const { bearer } = await authenticateAs('admin');
        const created = await api()
            .post('/notes')
            .set('Authorization', bearer)
            .send({ title: 'First', body: 'Hello' })
            .expect(201);
        const id = String(created.body.id);
        return { path: `/notes/${id}`, readPath: `/notes/${id}`, bearer, id };
    },
    /** A body PATCH accepts; `n` makes two edits differ. */
    edit: (n: number): Record<string, unknown> => ({ title: `edited-${n.toString()}` }),
    /** What `stored` reads back once edit `n` has landed. */
    expected: (n: number): unknown => `edited-${n.toString()}`,
    /** Reads back the one field `edit` writes, by row id. */
    stored: (id: string): Promise<unknown> => noteModel.findById(id).then((row) => row?.title)
};

/** The counter a row has in the database, straight off the collection. */
const storedRevision = (collection: string, id: string): Promise<unknown> =>
    connection
        .collection(collection)
        .findOne({ _id: new Types.ObjectId(id) })
        .then((row) => row?.editRevision);

/**
 * A GET's `ETag` header, asserted present.
 * @throws {Error} when the response carries no ETag
 */
const etagOf = (response: { headers: Record<string, unknown> }): string => {
    const tag = response.headers.etag;
    if (typeof tag !== 'string') throw new TypeError('no ETag on the response');
    return tag;
};

/**
 * The edit part of a response's two-part `ETag` (`"<editRevision>.<digest>"`): the number a write
 * compares.
 */
const editPartOf = (response: { headers: Record<string, unknown> }): string =>
    etagOf(response).slice(1).split('.', 1)[0] ?? '';

describe('conditional writes on a note', () => {
    it("hands out an ETag on the item read: the row's stored counter, then a body digest", async () => {
        const { readPath, bearer, id } = await resource.seed();

        const response = await api().get(readPath).set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(editPartOf(response)).toBe(String(await storedRevision(resource.collection, id)));
        // The counter is the version, not part of the representation.
        expect(response.body).not.toHaveProperty('editRevision');
    });

    it('moves the counter by one per edit, whatever the clock says', async () => {
        const { path, bearer, id } = await resource.seed();
        const before = Number(await storedRevision(resource.collection, id));

        await api().patch(path).set('Authorization', bearer).send(resource.edit(1)).expect(200);
        await api().patch(path).set('Authorization', bearer).send(resource.edit(2)).expect(200);

        expect(await storedRevision(resource.collection, id)).toBe(before + 2);
    });

    it("writes when If-Match is the tag just read, and answers the row's NEW tag", async () => {
        const { path, readPath, bearer, id } = await resource.seed();
        const read = await api().get(readPath).set('Authorization', bearer);

        const write = await api()
            .patch(path)
            .set('Authorization', bearer)
            .set('If-Match', etagOf(read))
            .send(resource.edit(1));

        expect(write.status).toBe(200);
        expect(etagOf(write)).not.toBe(etagOf(read));
        expect(await resource.stored(id)).toBe(resource.expected(1));
    });

    it('answers 412 PRECONDITION_FAILED and leaves the row alone when the tag is stale', async () => {
        const { path, readPath, bearer, id } = await resource.seed();
        const read = await api().get(readPath).set('Authorization', bearer);
        // Someone else edits first.
        await api().patch(path).set('Authorization', bearer).send(resource.edit(1)).expect(200);

        const stale = await api()
            .patch(path)
            .set('Authorization', bearer)
            .set('If-Match', etagOf(read))
            .send(resource.edit(2));

        expect(stale.status).toBe(412);
        expect(stale.body.errors[0].code).toBe('PRECONDITION_FAILED');
        expect(await resource.stored(id)).toBe(resource.expected(1));
    });

    it('is unconditional without the header: the old behaviour, last writer wins', async () => {
        const { path, bearer, id } = await resource.seed();

        await api().patch(path).set('Authorization', bearer).send(resource.edit(1)).expect(200);
        const second = await api().patch(path).set('Authorization', bearer).send(resource.edit(2));

        expect(second.status).toBe(200);
        expect(await resource.stored(id)).toBe(resource.expected(2));
    });

    it('accepts `*` for any existing row', async () => {
        const { path, bearer } = await resource.seed();

        const response = await api()
            .patch(path)
            .set('Authorization', bearer)
            .set('If-Match', '*')
            .send(resource.edit(1));

        expect(response.status).toBe(200);
    });

    it.each(['garbage', '"unclosed', 'W/"1"'])(
        'refuses %p: a header that cannot match is never read as "no header"',
        async (header) => {
            const { path, bearer } = await resource.seed();

            const response = await api()
                .patch(path)
                .set('Authorization', bearer)
                .set('If-Match', header)
                .send(resource.edit(1));

            expect(response.status).toBe(412);
        }
    );

    it('lets exactly one of two concurrent edits through when both carry the same tag', async () => {
        const { path, readPath, bearer } = await resource.seed();
        const tag = etagOf(await api().get(readPath).set('Authorization', bearer));

        const responses = await Promise.all(
            [1, 2].map((n) =>
                api()
                    .patch(path)
                    .set('Authorization', bearer)
                    .set('If-Match', tag)
                    .send(resource.edit(n))
            )
        );

        expect(responses.map((response) => response.status).toSorted()).toEqual([200, 412]);
    });
});

describe('conditional DELETE on a note', () => {
    it('refuses a stale tag and keeps the row', async () => {
        const { path, readPath, bearer, id } = await resource.seed();
        const read = await api().get(readPath).set('Authorization', bearer);
        await api().patch(path).set('Authorization', bearer).send(resource.edit(1)).expect(200);

        const response = await api()
            .delete(path)
            .set('Authorization', bearer)
            .set('If-Match', etagOf(read));

        expect(response.status).toBe(412);
        expect(await resource.stored(id)).toBe(resource.expected(1));
    });

    it('deletes on the current tag', async () => {
        const { path, readPath, bearer, id } = await resource.seed();
        const read = await api().get(readPath).set('Authorization', bearer);

        const response = await api()
            .delete(path)
            .set('Authorization', bearer)
            .set('If-Match', etagOf(read));

        expect(response.status).toBe(204);
        expect(await resource.stored(id)).toBeUndefined();
    });
});
