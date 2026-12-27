/**
 * @module
 * What a media bucket is given once, against a real Garage: the website endpoint is off until it is
 * switched on, then it serves a fixture image with the headers the app stored, and a second sync
 * uploads nothing. With the log setting production ships, no visitor's address is written.
 *
 * The unit test in `tests/unit/infrastructure/adapters/media-bucket.test.ts` holds
 * the logic; this holds what the real server does with the same calls.
 *
 * Runs outside `complete` (`npm run test:storage`): it starts a container.
 */

import { readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parse, parseAllDocuments } from 'yaml';
import { S3Client } from '@aws-sdk/client-s3';
import { IMMUTABLE_CACHE_CONTROL, createS3Client } from '@infrastructure/adapters/image-store';
import { serveBucketAsWebsite, syncFixtureImages } from '@infrastructure/adapters/media-bucket';
import { startGarage, type TestGarage } from './support/garage';
import { REPO_ROOT } from '../support/paths';

/** An address of TEST-NET-3, which nothing else here could write (RFC 5737). */
const VISITOR = '203.0.113.7';

/** The text of a file of this repository, the whole file. */
const read = (file: string): string => readFileSync(path.join(REPO_ROOT, file), 'utf8');

/** `RUST_LOG` of the `media` service in the production compose file. */
const composeLogLevel = (): string | undefined => {
    // `maxAliasCount`: the default of 100 guards a hostile document; this file is ours and anchors a lot.
    const compose = parse(read('compose.production.yaml'), { maxAliasCount: 1000 }) as {
        services: { media: { environment: Record<string, string> } };
    };
    return compose.services.media.environment.RUST_LOG;
};

/** `RUST_LOG` of the `media` pod in the Kubernetes manifests. */
const kubernetesLogLevel = (): string | undefined => {
    const statefulSet = parseAllDocuments(read('k8s/base/media.yaml'))
        .map((document) => document.toJS() as { kind: string; spec: unknown })
        .find(({ kind }) => kind === 'StatefulSet');
    // The kind just matched, so the shape is the StatefulSet's.
    const { template } = statefulSet?.spec as {
        template: { spec: { containers: { env: { name: string; value?: string }[] }[] } };
    };
    return template.spec.containers[0]?.env.find(({ name }) => name === 'RUST_LOG')?.value;
};

/** The server every case shares. */
let garage: TestGarage;

/** A client of the server, as the app builds one. */
let client: S3Client;

/** A public root holding one fixture image. */
let root: string;

beforeAll(async () => {
    const level = composeLogLevel();
    garage = await startGarage(level === undefined ? {} : { RUST_LOG: level });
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
 * @param server - the Garage to ask
 */
const getFromWebsite = (key: string, server = garage) =>
    new Promise<{ status: number; headers: Record<string, string | string[] | undefined> }>(
        (resolve, reject) => {
            const url = new URL(key, server.webEndpoint);
            // `X-Forwarded-For`: what the proxy in front adds, the visitor's address.
            const headers = { Host: `${server.bucket}.web.garage`, 'X-Forwarded-For': VISITOR };
            request(url, { headers }, (response) => {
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

describe('what the image storage writes down', () => {
    it('is set the same way in the compose file and the Kubernetes manifest', () => {
        expect(composeLogLevel()).toBeDefined();
        expect(kubernetesLogLevel()).toBe(composeLogLevel());
    });

    it('holds no visitor address with that setting, and does without it', async () => {
        // The control: the same request to a server with no `RUST_LOG`. It proves the output is read,
        // and that the address does get written, so the empty result below means something.
        const loud = await startGarage();
        try {
            await Promise.all([
                getFromWebsite('/images/seed/a.jpg', loud),
                getFromWebsite('/images/seed/a.jpg')
            ]);
            const written = async (deadline: number): Promise<string> => {
                const output = await loud.logs();
                if (output.includes(VISITOR) || Date.now() > deadline) return output;
                await sleep(200);
                return written(deadline);
            };

            expect(await written(Date.now() + 10_000)).toContain(VISITOR);
            expect(await garage.logs()).not.toContain(VISITOR);
        } finally {
            await loud.stop();
        }
    });
});
