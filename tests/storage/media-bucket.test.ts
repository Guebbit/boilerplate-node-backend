/**
 * @module
 * What a media bucket is given once, against a real Garage: the website endpoint is off until it is
 * switched on, then it serves a fixture image with the headers the app stored, and a second sync
 * uploads nothing. The unit test in `tests/unit/infrastructure/adapters/media-bucket.test.ts` holds
 * the logic; this holds what the real server does with the same calls.
 *
 * Runs outside `complete` (`npm run test:storage`): it starts a container.
 */

import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { S3Client } from '@aws-sdk/client-s3';
import { IMMUTABLE_CACHE_CONTROL, createS3Client } from '@infrastructure/adapters/image-store';
import { serveBucketAsWebsite, syncFixtureImages } from '@infrastructure/adapters/media-bucket';
import { startGarage, type TestGarage } from './support/garage';

/** The server every case shares. */
let garage: TestGarage;

/** A client of the server, as the app builds one. */
let client: S3Client;

/** A public root holding one fixture image. */
let root: string;

beforeAll(async () => {
    garage = await startGarage();
    client = createS3Client({
        endpoint: garage.endpoint,
        bucket: garage.bucket,
        region: garage.region,
        accessKeyId: garage.accessKeyId,
        secretAccessKey: garage.secretAccessKey
    });
    root = await mkdtemp(path.join(tmpdir(), 'media-bucket-'));
    await mkdir(path.join(root, 'images/seed'), { recursive: true });
    await writeFile(path.join(root, 'images/seed/a.jpg'), 'jpeg bytes');
});

afterAll(async () => {
    await Promise.all([garage.stop(), rm(root, { recursive: true, force: true })]);
});

/**
 * One GET against the website endpoint, with the Host the edge sends (`<bucket>.web.garage`).
 * `node:http`, because `fetch` does not let a script choose the Host.
 *
 * @param key - the object key, as the browser asks for it (`/images/seed/a.jpg`)
 */
const getFromWebsite = (key: string) =>
    new Promise<{ status: number; headers: Record<string, string | string[] | undefined> }>(
        (resolve, reject) => {
            const url = new URL(key, garage.webEndpoint);
            request(url, { headers: { Host: `${garage.bucket}.web.garage` } }, (response) => {
                response.resume();
                response.on('end', () =>
                    resolve({ status: response.statusCode ?? 0, headers: response.headers })
                );
            })
                .on('error', reject)
                .end();
        }
    );

describe('a fresh media bucket', () => {
    it('serves nothing to a browser until its website is switched on', async () => {
        await syncFixtureImages(client, garage.bucket, root);

        const answer = await getFromWebsite('/images/seed/a.jpg');

        expect(answer.status).toBe(404);
    });

    it('then serves a fixture with the content type and cache lifetime the sync stored', async () => {
        await serveBucketAsWebsite(client, garage.bucket);

        const answer = await getFromWebsite('/images/seed/a.jpg');

        expect(answer.status).toBe(200);
        expect(answer.headers['content-type']).toBe('image/jpeg');
        expect(answer.headers['cache-control']).toBe(IMMUTABLE_CACHE_CONTROL);
    });

    it('answers a missing key with a plain 404, never a listing', async () => {
        const missing = await getFromWebsite('/images/seed/missing.jpg');
        const folder = await getFromWebsite('/images/seed/');

        expect([missing.status, folder.status]).toEqual([404, 404]);
    });

    it('uploads nothing the second time', async () => {
        const result = await syncFixtureImages(client, garage.bucket, root);

        expect(result).toEqual({ uploaded: 0, skipped: 1 });
    });
});
