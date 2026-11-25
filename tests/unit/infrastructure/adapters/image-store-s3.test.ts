/**
 * @module
 * The S3 image store's own logic — paging, the delete-only-what-exists answer, the driver switch —
 * against an in-memory bucket. What the real server does with the same calls is
 * `tests/storage/`.
 */

import {
    DeleteObjectCommand,
    DeleteObjectsCommand,
    HeadObjectCommand,
    ListObjectsV2Command,
    PutObjectCommand,
    type S3Client,
    S3ServiceException
} from '@aws-sdk/client-s3';
import {
    createS3ImageStore,
    filesystemImageStore,
    imageStore,
    type ImageStore
} from '@infrastructure/adapters/image-store';
import { logger } from '@infrastructure/adapters/logger';
import { setEnvironment } from '@tests/environment';
import { HOUR_MS } from '@domain-primitives/time';
import { asStub } from '@tests/stub';

/** Objects per listing page, small so a handful of keys exercises the paging. */
const PAGE = 2;

/**
 * An in-memory bucket answering the five commands the store sends. A listing honours `Prefix`,
 * `Delimiter: '/'` and the continuation token, paged by {@link PAGE}.
 */
const fakeBucket = () => {
    const objects = new Map<string, { type?: string; cache?: string; at?: Date }>();
    const sent: unknown[] = [];
    /** Keys a `DeleteObjects` call refuses: answered in `Errors`, left in the bucket. */
    const refused = new Set<string>();

    const send = (command: unknown): Promise<unknown> => {
        sent.push(command);
        if (command instanceof PutObjectCommand) {
            const { input } = command;
            objects.set(String(input.Key), {
                type: input.ContentType,
                cache: input.CacheControl,
                at: new Date()
            });
            return Promise.resolve({});
        }
        if (command instanceof HeadObjectCommand)
            return objects.has(String(command.input.Key))
                ? Promise.resolve({})
                : Promise.reject(
                      new S3ServiceException({
                          name: 'NotFound',
                          $fault: 'client',
                          $metadata: { httpStatusCode: 404 }
                      })
                  );
        if (command instanceof DeleteObjectCommand) {
            objects.delete(String(command.input.Key));
            return Promise.resolve({});
        }
        if (command instanceof DeleteObjectsCommand) {
            const errors = [];
            for (const object of command.input.Delete?.Objects ?? []) {
                if (refused.has(String(object.Key)))
                    errors.push({ Key: object.Key, Code: 'AccessDenied' });
                else objects.delete(String(object.Key));
            }
            return Promise.resolve({ Errors: errors });
        }
        if (command instanceof ListObjectsV2Command) {
            const prefix = command.input.Prefix ?? '';
            // Like S3, the token is the last key returned: a delete between pages moves nothing.
            const after = command.input.ContinuationToken ?? '';
            const flat = [...objects]
                .filter(
                    ([key]) =>
                        key.startsWith(prefix) &&
                        !key.slice(prefix.length).includes('/') &&
                        key > after
                )
                .toSorted(([a], [b]) => a.localeCompare(b))
                .map(([key, { at }]) => ({ Key: key, LastModified: at }));
            const page = flat.slice(0, PAGE);
            return Promise.resolve({
                Contents: page,
                NextContinuationToken: flat.length > PAGE ? page.at(-1)?.Key : undefined
            });
        }
        return Promise.reject(new Error('unexpected command'));
    };

    return { objects, sent, refused, client: asStub<Pick<S3Client, 'send'>>({ send }) };
};

/** A store over the fake, its quarantine being the local store. */
const storeOver = () => {
    const bucket = fakeBucket();
    return { ...bucket, store: createS3ImageStore(bucket.client, 'media', filesystemImageStore) };
};

describe('createS3ImageStore', () => {
    it('writes with the mime type and a year-long immutable cache', async () => {
        const { store, objects } = storeOver();

        await store.promote('abc', Buffer.from('x'), 'image/jpeg');
        await store.putDerivative('abc', Buffer.from('t'));

        expect(objects.get('images/abc.jpg')).toMatchObject({
            type: 'image/jpeg',
            cache: 'public, max-age=31536000, immutable'
        });
        expect(objects.get('images/thumbs/v1/abc.webp')).toMatchObject({ type: 'image/webp' });
    });

    it('answers false, and sends no delete, for an image that is not there', async () => {
        const { store, sent } = storeOver();

        const deleted = await store.remove('/images/none.png');

        expect(deleted).toBe(false);
        expect(sent.some((command) => command instanceof DeleteObjectCommand)).toBe(false);
    });

    it('answers false rather than rejecting when the server fails', async () => {
        const store = createS3ImageStore(
            asStub<Pick<S3Client, 'send'>>({ send: () => Promise.reject(new Error('down')) }),
            'media',
            filesystemImageStore
        );

        const logged = jest.spyOn(logger, 'error').mockReturnValue(undefined);

        await expect(store.remove('/images/a.png')).resolves.toBe(false);

        expect(logged).toHaveBeenCalledWith(
            expect.objectContaining({ message: 'Could not delete a stored image.' })
        );
        logged.mockRestore();
    });

    it('follows the continuation token until the listing ends', async () => {
        const { store, objects } = storeOver();
        for (const name of ['a', 'b', 'c', 'd', 'e']) objects.set(`images/${name}.png`, anObject());

        // The objects are dated 1970, so an hour's grace spares none of them.
        const swept = await store.reapUnreferenced(new Set(['c.png']), HOUR_MS);

        expect([...objects.keys()]).toEqual(['images/c.png']);
        expect(swept.originals).toEqual({ checked: 5, reaped: 4 });
    });

    it('spares an object younger than the grace period, and one it cannot age', async () => {
        const { store, objects } = storeOver();
        objects.set('images/young.png', { at: new Date() });
        objects.set('images/unknown.png', {});
        objects.set('images/old.png', anObject());

        await store.reapUnreferenced(new Set(), HOUR_MS);

        expect([...objects.keys()].toSorted()).toEqual(['images/unknown.png', 'images/young.png']);
    });

    it('does not count, and says so, a delete the server refused', async () => {
        const { store, objects, refused } = storeOver();
        for (const name of ['a', 'b', 'c']) objects.set(`images/${name}.png`, anObject());
        refused.add('images/b.png');
        const warned = jest.spyOn(logger, 'warn').mockReturnValue(undefined);

        const swept = await store.reapUnreferenced(new Set(), HOUR_MS);

        expect(swept.originals).toEqual({ checked: 3, reaped: 2 });
        expect(warned).toHaveBeenCalledWith(
            expect.objectContaining({ key: 'images/b.png', code: 'AccessDenied' })
        );
        warned.mockRestore();
    });

    it('lists with a delimiter so the seed folder is never a candidate', async () => {
        const { store, objects } = storeOver();
        objects.set('images/seed/a.png', anObject());
        objects.set('images/system/a.png', anObject());
        objects.set('images/a.png', anObject());

        await store.reapUnreferenced(new Set(), HOUR_MS);

        expect([...objects.keys()].toSorted()).toEqual([
            'images/seed/a.png',
            'images/system/a.png'
        ]);
    });

    it('hands the quarantine trio to the store it was given', async () => {
        const quarantine = {
            quarantine: jest.fn().mockResolvedValue('key'),
            readQuarantined: jest.fn().mockResolvedValue(Buffer.from('b')),
            removeQuarantined: jest.fn().mockResolvedValue(true)
        };
        const store: ImageStore = createS3ImageStore(fakeBucket().client, 'media', quarantine);

        await store.quarantine('/staged/x');
        await store.readQuarantined('key');
        await store.removeQuarantined('key');

        expect(quarantine.quarantine).toHaveBeenCalledWith('/staged/x');
        expect(quarantine.readQuarantined).toHaveBeenCalledWith('key');
        expect(quarantine.removeQuarantined).toHaveBeenCalledWith('key');
    });
});

/** An object as the fake holds it, old enough that no grace period would spare it. */
const anObject = () => ({ at: new Date(0) });

describe('imageStore, by driver', () => {
    it('is the local store when the driver is local', async () => {
        const spy = jest.spyOn(filesystemImageStore, 'remove').mockResolvedValue(true);

        await expect(imageStore.remove('/images/a.png')).resolves.toBe(true);

        expect(spy).toHaveBeenCalledWith('/images/a.png');
        spy.mockRestore();
    });

    it('refuses to build the s3 store without its settings', () => {
        setEnvironment({ NODE_MEDIA_DRIVER: 's3', NODE_MEDIA_S3_ENDPOINT: undefined });

        expect(() => imageStore.remove('/images/a.png')).toThrow(/NODE_MEDIA_S3_ENDPOINT/);
    });
});
