import { existsSync } from 'node:fs';
import path from 'node:path';
import { api, authenticateAs } from '@tests/http';
import { emptyFileSandbox } from '@tests/file-sandbox';
import { setupTestDb } from '@tests/setup-test-db';
import { createNote } from '@modules/notes/tests/factories';
import { decodablePng, publicDirectory } from '@tests/images';

/**
 * A client may never name a path in the image store — the cross-module rule behind the write
 * bodies that take no `imageUrl` at all (docs/understand/defences/).
 *
 * Attack: a write sets `imageUrl` to ANOTHER record's file, and the next replace/clear deletes
 * "the old image", which is now the victim's. Every door that accepts an image is driven here,
 * over the real routes: the JSON doors of a note, and the one multipart door, its cover.
 *
 * The assertion that matters is on the filesystem: the victim's file survives.
 */

/**
 * `tests/support/setup-file-sandbox.ts` assigns this before any test file's own top-level code
 * runs, so it is never actually unset here — the `!` narrows what the compiler cannot.
 */
const PUBLIC_DIRECTORY = publicDirectory();

/** A decodable PNG: every upload without a broker is digested inline, so sharp must accept it. */
let PNG_BYTES: Buffer;

beforeAll(async () => {
    PNG_BYTES = await decodablePng();
});

setupTestDb();

/** Whether a stored `/images/<name>` url still has its file on disk. */
const fileExists = (url: string) => existsSync(path.join(PUBLIC_DIRECTORY, url));

/** How a write door is reached, as a table row. */
interface Door {
    /** The door's title in the test name. */
    name: string;
    /** The write verb the door takes. */
    method: 'post' | 'put' | 'patch';
    /** The route for the note the attacker owns. */
    route: (context: { noteId: string }) => string;
    /** The minimal valid body apart from `imageUrl`, so a 422 can only be the image. */
    body: Record<string, string>;
}

/** Every JSON door of a note, each checked against the owner rule. */
const doors: Door[] = [
    { name: 'POST /notes', method: 'post', route: () => '/notes', body: { title: 'A', body: 'b' } },
    {
        name: 'PATCH /notes/{id}',
        method: 'patch',
        route: ({ noteId }) => `/notes/${noteId}`,
        body: {}
    },
    {
        name: 'PUT /notes/{id}',
        method: 'put',
        route: ({ noteId }) => `/notes/${noteId}`,
        body: { title: 'A', body: 'b' }
    }
];

describe('imageUrl is never a client-named path', () => {
    let victimUrl: string;
    let victimCreatedStatus: number;
    let bearer: string;
    let noteId: string;

    beforeEach(async () => {
        const admin = await authenticateAs('admin');
        bearer = admin.bearer;
        // The victim: a note whose cover arrived as an upload, like every real one.
        const victim = await createNote({ userId: admin.user.id });
        const created = await api()
            .put(`/notes/${String(victim._id)}/cover`)
            .set('Authorization', bearer)
            .attach('imageUpload', PNG_BYTES, { filename: 'v.png', contentType: 'image/png' });
        victimCreatedStatus = created.status;
        victimUrl = created.body.imageUrl as string;
        // The attacker's own note, which the writes below aim at.
        const own = await createNote({ userId: admin.user.id });
        noteId = String(own._id);
    });

    // The setup's own premise, asserted in a test: an `expect` in a hook is not attributed to one.
    it('starts from a victim that exists as an uploaded file', () => {
        expect(victimCreatedStatus).toBe(200);
        expect(fileExists(victimUrl)).toBe(true);
    });

    afterEach(emptyFileSandbox);

    describe.each(doors)('$name', (door) => {
        it("refuses another record's file named in a json body, and the file survives", async () => {
            const response = await api()
                [door.method](door.route({ noteId }))
                .set('Authorization', bearer)
                .send({ ...door.body, imageUrl: victimUrl });

            expect(response.status).toBe(422);
            expect(JSON.stringify(response.body)).toContain('imageUrl');
            expect(fileExists(victimUrl)).toBe(true);
        });

        it('refuses a multipart body, which these doors do not take, and the file survives', async () => {
            const request = api()[door.method](door.route({ noteId })).set('Authorization', bearer);
            for (const [key, value] of Object.entries(door.body)) request.field(key, value);

            const response = await request.field('imageUrl', victimUrl);

            expect(response.status).toBe(415);
            expect(fileExists(victimUrl)).toBe(true);
        });
    });

    describe('PUT /notes/{id}/cover', () => {
        it("ignores another record's file named in a multipart text part, and the file survives", async () => {
            const response = await api()
                .put(`/notes/${noteId}/cover`)
                .set('Authorization', bearer)
                .field('imageUrl', victimUrl)
                .attach('imageUpload', PNG_BYTES, { filename: 'a.png', contentType: 'image/png' });

            // The door reads the file part alone: the note's image is the new upload, never the named path.
            expect(response.status).toBe(200);
            expect(response.body.imageUrl).not.toBe(victimUrl);
            expect(fileExists(victimUrl)).toBe(true);
        });
    });

    describe('what stays allowed', () => {
        it('omitting imageUrl leaves the image alone', async () => {
            const uploaded = await api()
                .put(`/notes/${noteId}/cover`)
                .set('Authorization', bearer)
                .attach('imageUpload', PNG_BYTES, { filename: 'a.png', contentType: 'image/png' });
            const ownUrl = uploaded.body.imageUrl as string;

            const response = await api()
                .patch(`/notes/${noteId}`)
                .set('Authorization', bearer)
                .send({ title: 'renamed' });

            expect(response.status).toBe(200);
            expect(response.body.imageUrl).toBe(ownUrl);
            expect(fileExists(ownUrl)).toBe(true);
        });

        /**
         * A client cannot send the current path back, so a PUT is lossless only if an omitted
         * `imageUrl` keeps the image.
         */
        it('a PUT that never mentions imageUrl keeps the image', async () => {
            const uploaded = await api()
                .put(`/notes/${noteId}/cover`)
                .set('Authorization', bearer)
                .attach('imageUpload', PNG_BYTES, { filename: 'a.png', contentType: 'image/png' });
            const ownUrl = uploaded.body.imageUrl as string;

            const kept = await api()
                .put(`/notes/${noteId}`)
                .set('Authorization', bearer)
                .send({ title: 'putname', body: 'b' });

            expect(kept.status).toBe(200);
            expect(kept.body.imageUrl).toBe(ownUrl);
            expect(fileExists(ownUrl)).toBe(true);
        });

        it('a multipart upload sets the image', async () => {
            const response = await api()
                .put(`/notes/${noteId}/cover`)
                .set('Authorization', bearer)
                .attach('imageUpload', PNG_BYTES, { filename: 'a.png', contentType: 'image/png' });

            expect(response.status).toBe(200);
            expect(response.body.imageUrl).toMatch(/^\/images\/.+\.png$/);
            expect(fileExists(response.body.imageUrl as string)).toBe(true);
        });
    });
});
