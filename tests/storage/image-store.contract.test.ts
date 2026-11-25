/**
 * @module
 * One behavioural spec, run against both image stores: the filesystem one over a temp directory,
 * the S3 one over a real Garage. Whatever a caller of `ImageStore` may rely on is asserted here once
 * and has to hold for both — the url a promote answers, what `remove` takes with it and what it
 * leaves, and which files a sweep may touch.
 *
 * Runs outside `complete` (`npm run test:storage`): it starts a container.
 */

import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
    GetObjectCommand,
    HeadObjectCommand,
    PutObjectCommand,
    S3Client,
    S3ServiceException
} from '@aws-sdk/client-s3';
import {
    filesystemImageStore,
    s3ImageStore,
    type ImageStore
} from '@infrastructure/adapters/image-store';
import { setEnvironment } from '@tests/environment';
import { startGarage, type TestGarage } from './support/garage';

/** One store, and the three things a spec cannot ask the store itself. */
interface Backend {
    store: ImageStore;
    /** Whether an object exists at `key`, written as the store lays keys out (`images/x.png`). */
    has: (key: string) => Promise<boolean>;
    /** Puts a file at `key` behind the store's back, as a committed fixture or an orphan is. */
    put: (key: string) => Promise<void>;
    /** Reads the bytes stored at `key`. */
    read: (key: string) => Promise<string>;
}

/** The local store, over a temp directory of its own. */
const filesystemBackend = (): Promise<Backend & { stop: () => Promise<void> }> =>
    mkdtemp(path.join(tmpdir(), 'image-store-contract-')).then((root) => {
        setEnvironment({
            NODE_PUBLIC_PATH: root,
            NODE_QUARANTINE_PATH: path.join(root, 'quarantine')
        });
        return {
            store: filesystemImageStore,
            has: (key) => Promise.resolve(existsSync(path.join(root, key))),
            put: (key) =>
                mkdir(path.dirname(path.join(root, key)), { recursive: true }).then(() =>
                    writeFile(path.join(root, key), 'bytes')
                ),
            read: (key) => readFile(path.join(root, key), 'utf8'),
            stop: () => rm(root, { recursive: true, force: true })
        };
    });

/** The S3 store, over a Garage's bucket, with a client of the spec's own to look behind it. */
const s3Backend = (garage: TestGarage): Backend & { client: S3Client } => {
    const client = new S3Client({
        endpoint: garage.endpoint,
        region: garage.region,
        forcePathStyle: true,
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
        credentials: { accessKeyId: garage.accessKeyId, secretAccessKey: garage.secretAccessKey }
    });
    return {
        client,
        store: s3ImageStore(
            {
                endpoint: garage.endpoint,
                bucket: garage.bucket,
                region: garage.region,
                accessKeyId: garage.accessKeyId,
                secretAccessKey: garage.secretAccessKey
            },
            filesystemImageStore
        ),
        has: (key) =>
            client.send(new HeadObjectCommand({ Bucket: garage.bucket, Key: key })).then(
                () => true,
                (error: unknown) => {
                    // A bare 404: the key is not there. Anything else is a real failure.
                    if (
                        error instanceof S3ServiceException &&
                        error.$metadata.httpStatusCode === 404
                    )
                        return false;
                    throw error;
                }
            ),
        put: (key) =>
            client
                .send(new PutObjectCommand({ Bucket: garage.bucket, Key: key, Body: 'bytes' }))
                .then(() => undefined),
        read: (key) =>
            client
                .send(new GetObjectCommand({ Bucket: garage.bucket, Key: key }))
                .then((answer) => answer.Body?.transformToString() ?? '')
    };
};

/** The server every case shares. */
let garage: TestGarage;

/** The local store's backend. */
let directory: Backend & { stop: () => Promise<void> };

/** The S3 store's backend, over {@link garage}. */
let bucket: ReturnType<typeof s3Backend>;

beforeAll(async () => {
    garage = await startGarage();
    directory = await filesystemBackend();
    bucket = s3Backend(garage);
});

afterAll(async () => {
    await Promise.all([directory.stop(), garage.stop()]);
});

describe.each([
    ['filesystem', () => directory],
    ['s3', () => bucket]
] as const)('the %s image store', (_name, backend) => {
    /** Names are unique per case: both stores are shared by every case in the file. */
    let unique = 0;
    const stem = () => `contract${String(unique++)}${Date.now().toString(36)}`;

    it('promotes under a flat /images url and keeps the bytes', async () => {
        const name = stem();

        const url = await backend().store.promote(name, Buffer.from('digested'), 'image/png');

        expect(url).toBe(`/images/${name}.png`);
        expect(await backend().read(`images/${name}.png`)).toBe('digested');
    });

    it('promotes a thumbnail under the version folder, from the same stem', async () => {
        const name = stem();

        const url = await backend().store.putDerivative(name, Buffer.from('thumb'));

        expect(url).toBe(`/images/thumbs/v1/${name}.webp`);
        expect(await backend().read(`images/thumbs/v1/${name}.webp`)).toBe('thumb');
    });

    it('removes the image and its thumbnail, and says it deleted the image', async () => {
        const name = stem();
        const url = await backend().store.promote(name, Buffer.from('x'), 'image/jpeg');
        await backend().store.putDerivative(name, Buffer.from('t'));

        const deleted = await backend().store.remove(url);

        expect(deleted).toBe(true);
        expect(await backend().has(`images/${name}.jpg`)).toBe(false);
        expect(await backend().has(`images/thumbs/v1/${name}.webp`)).toBe(false);
    });

    it('answers false for an image that is not there', async () => {
        expect(await backend().store.remove(`/images/${stem()}.png`)).toBe(false);
    });

    it('leaves a committed fixture, a path outside images and a foreign url alone', async () => {
        const name = stem();
        await backend().put(`images/seed/${name}.png`);
        await backend().put(`images/${name}-keep.png`);

        const results = await Promise.all([
            backend().store.remove(`/images/seed/${name}.png`),
            backend().store.remove(`/images/../images/seed/${name}.png`),
            backend().store.remove(`/images/${name}/../../etc/passwd`),
            backend().store.remove('https://cdn.example.com/x.png'),
            backend().store.remove(undefined)
        ]);

        expect(results).toEqual([false, false, false, false, false]);
        expect(await backend().has(`images/seed/${name}.png`)).toBe(true);
        expect(await backend().has(`images/${name}-keep.png`)).toBe(true);
    });

    describe('reapUnreferenced', () => {
        it('removes what no document names and keeps what one does', async () => {
            const name = stem();
            await backend().put(`images/${name}-kept.png`);
            await backend().put(`images/${name}-orphan.png`);
            await backend().put(`images/thumbs/v1/${name}-kept.webp`);
            await backend().put(`images/thumbs/v1/${name}-orphan.webp`);

            const swept = await backend().store.reapUnreferenced(
                new Set([`${name}-kept.png`, `${name}-kept.webp`]),
                0
            );

            expect(await backend().has(`images/${name}-kept.png`)).toBe(true);
            expect(await backend().has(`images/${name}-orphan.png`)).toBe(false);
            expect(await backend().has(`images/thumbs/v1/${name}-kept.webp`)).toBe(true);
            expect(await backend().has(`images/thumbs/v1/${name}-orphan.webp`)).toBe(false);
            expect(swept.originals.reaped).toBeGreaterThanOrEqual(1);
            expect(swept.thumbnails.reaped).toBeGreaterThanOrEqual(1);
        });

        it('never touches the seed and system folders, whatever the keep set holds', async () => {
            const name = stem();
            await backend().put(`images/seed/${name}.png`);
            await backend().put(`images/system/${name}.png`);

            await backend().store.reapUnreferenced(new Set(), 0);

            expect(await backend().has(`images/seed/${name}.png`)).toBe(true);
            expect(await backend().has(`images/system/${name}.png`)).toBe(true);
        });

        it('spares a file younger than the grace period', async () => {
            const name = stem();
            await backend().put(`images/${name}-young.png`);

            await backend().store.reapUnreferenced(new Set(), 3_600_000);

            expect(await backend().has(`images/${name}-young.png`)).toBe(true);
        });
    });
});

describe('the s3 image store, on the wire', () => {
    it('publishes a promoted image with its mime type and a year-long immutable cache', async () => {
        const name = `wire${Date.now().toString(36)}`;
        await bucket.store.promote(name, Buffer.from('x'), 'image/webp');
        await bucket.store.putDerivative(name, Buffer.from('t'));

        const [original, thumbnail] = await Promise.all(
            [`images/${name}.webp`, `images/thumbs/v1/${name}.webp`].map((key) =>
                bucket.client.send(new HeadObjectCommand({ Bucket: garage.bucket, Key: key }))
            )
        );

        expect(original?.ContentType).toBe('image/webp');
        expect(original?.CacheControl).toBe('public, max-age=31536000, immutable');
        expect(thumbnail?.ContentType).toBe('image/webp');
        expect(thumbnail?.CacheControl).toBe('public, max-age=31536000, immutable');
    });
});
