/**
 * @module
 * What a media bucket is given once: its website endpoint, and the committed fixture images. Against
 * an in-memory bucket; what a real server does with the same calls is `tests/storage/`.
 */

import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
    HeadObjectCommand,
    PutBucketWebsiteCommand,
    PutObjectCommand,
    type S3Client,
    S3ServiceException
} from '@aws-sdk/client-s3';
import { serveBucketAsWebsite, syncFixtureImages } from '@infrastructure/adapters/media-bucket';
import { IMMUTABLE_CACHE_CONTROL } from '@infrastructure/adapters/image-store';
import { asStub } from '@tests/stub';

/** The public root of this case: a temp directory holding the fixture folders. */
let root: string;

beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'media-bucket-'));
    for (const file of [
        'images/seed/a.jpg',
        'images/seed/thumbs/v1/a.webp',
        'images/system/pending.png',
        // Not an image, not a fixture: a folder's README.
        'images/seed/README.md',
        // A promoted upload sits beside the fixture folders and is the bucket's own business.
        'images/promoted.webp'
    ]) {
        await mkdir(path.dirname(path.join(root, file)), { recursive: true });
        await writeFile(path.join(root, file), 'bytes');
    }
});

afterEach(() => rm(root, { recursive: true, force: true }));

/** An in-memory bucket answering `HeadObject` and `PutObject`, remembering what it was given. */
const fakeBucket = (failHeadWith?: number) => {
    const objects = new Map<string, { type?: string; cache?: string }>();
    const client = asStub<Pick<S3Client, 'send'>>({
        send: (command: unknown): Promise<unknown> => {
            if (command instanceof PutObjectCommand) {
                const { input } = command;
                objects.set(String(input.Key), {
                    type: input.ContentType,
                    cache: input.CacheControl
                });
                return Promise.resolve({});
            }
            if (command instanceof HeadObjectCommand)
                return objects.has(String(command.input.Key)) && !failHeadWith
                    ? Promise.resolve({})
                    : Promise.reject(
                          new S3ServiceException({
                              name: 'Fault',
                              $fault: 'client',
                              $metadata: { httpStatusCode: failHeadWith ?? 404 }
                          })
                      );
            return Promise.reject(new Error('unexpected command'));
        }
    });
    return { objects, client };
};

describe('syncFixtureImages', () => {
    it('uploads every fixture image under its bucket key, with the closed content type and the year of cache', async () => {
        const bucket = fakeBucket();

        const result = await syncFixtureImages(bucket.client, 'media', root);

        expect(result).toEqual({ uploaded: 3, skipped: 0 });
        expect([...bucket.objects.keys()].toSorted()).toEqual([
            'images/seed/a.jpg',
            'images/seed/thumbs/v1/a.webp',
            'images/system/pending.png'
        ]);
        expect(bucket.objects.get('images/seed/a.jpg')).toEqual({
            type: 'image/jpeg',
            cache: IMMUTABLE_CACHE_CONTROL
        });
        expect(bucket.objects.get('images/seed/thumbs/v1/a.webp')?.type).toBe('image/webp');
        expect(bucket.objects.get('images/system/pending.png')?.type).toBe('image/png');
    });

    it('leaves what the bucket already holds, so a second run uploads nothing', async () => {
        const bucket = fakeBucket();
        await syncFixtureImages(bucket.client, 'media', root);

        const second = await syncFixtureImages(bucket.client, 'media', root);

        expect(second).toEqual({ uploaded: 0, skipped: 3 });
    });

    it('carries nothing from a fixture folder that is not there, rather than failing', async () => {
        const bucket = fakeBucket();
        await rm(path.join(root, 'images/system'), { recursive: true });

        const result = await syncFixtureImages(bucket.client, 'media', root);

        expect(result).toEqual({ uploaded: 2, skipped: 0 });
    });

    it('fails on a bucket error that is not "not found", rather than uploading over it', async () => {
        const bucket = fakeBucket(503);

        await expect(syncFixtureImages(bucket.client, 'media', root)).rejects.toBeInstanceOf(
            S3ServiceException
        );
        expect(bucket.objects.size).toBe(0);
    });
});

describe('serveBucketAsWebsite', () => {
    it('writes the website configuration of the bucket it is given', async () => {
        const sent: unknown[] = [];

        await serveBucketAsWebsite(
            asStub<Pick<S3Client, 'send'>>({
                send: (command: unknown) => Promise.resolve(sent.push(command))
            }),
            'media'
        );

        expect(sent[0]).toBeInstanceOf(PutBucketWebsiteCommand);
        expect((sent[0] as PutBucketWebsiteCommand).input.Bucket).toBe('media');
    });
});
