/**
 * @module
 * Image storage — the port every caller outside this module talks to. Nothing outside this file
 * may turn an `imageUrl` into a filesystem path: spelling that construction in a service and
 * again in each write controller is what makes "move uploads to a bucket" a change to five files
 * instead of one. `imageUrl` is an opaque handle — only this module knows whether it names a file
 * under `public/`, a bucket object, or something it does not own at all. Two backends exist, picked
 * by `NODE_MEDIA_DRIVER`: local, under `NODE_PUBLIC_PATH/images/`, and an S3-compatible bucket.
 *
 * @see docs/understand/image-processing.md#where-the-code-lives
 */

import path from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import {
    DeleteObjectCommand,
    DeleteObjectsCommand,
    HeadObjectCommand,
    ListObjectsV2Command,
    PutObjectCommand,
    S3Client,
    S3ServiceException
} from '@aws-sdk/client-s3';
import {
    deleteFile,
    moveFile,
    pruneUnreferenced,
    toPosixPath,
    writeFileAtomically,
    type ReapResult
} from '@infrastructure/adapters/filesystem';
import { logger } from '@infrastructure/adapters/logger';
import type { ReencodableImageMime } from '@infrastructure/adapters/image';
import { imageRuleData } from '@infrastructure/adapters/images.generated';
import { imageConfig } from '@infrastructure/adapters/config';
import type { ServerImageFields } from '@types';

/** What one {@link ImageStore.reapUnreferenced} sweep looked at and removed, per kind of file. */
export interface ReapedImages {
    /** The main images, directly under `images/`. */
    originals: ReapResult;
    /** The thumbnails, under `images/thumbs/<version>/`. */
    thumbnails: ReapResult;
}

/**
 * The seam between an upload and wherever bytes actually live. Two implementations ship — local,
 * under `NODE_PUBLIC_PATH/images/`, and an S3-compatible bucket — and `imageUrl` stays an opaque
 * handle, so no caller knows which one it is talking to.
 */
export interface ImageStore {
    /**
     * Move a staged upload into quarantine — durable, but NOT under `NODE_PUBLIC_PATH`, so nothing
     * unvalidated is fetchable. The digest job promotes it later. THROWS on failure, unlike
     * {@link remove}: bytes not landing where the caller is about to say they did is exactly the
     * case a request must fail on.
     *
     * @param stagedPath - the private path multer wrote the upload to
     * @returns the opaque key this upload is addressed by from here on — never a filesystem path
     */
    quarantine(stagedPath: string): Promise<string>;

    /**
     * Read a quarantined upload's raw bytes, for the digest step to decode.
     *
     * @param key - a value {@link quarantine} returned
     * @throws When nothing is quarantined under `key` (already processed by another delivery of
     *   the same job, or reaped) or the read otherwise fails.
     */
    readQuarantined(key: string): Promise<Buffer>;

    /**
     * Delete a quarantined upload without promoting it.
     *
     * Never rejects, matching {@link remove}: called on failure paths (a bad decode, a request
     * that fails validation before the job runs) that must not gain a second, different failure.
     *
     * @param key - a value {@link quarantine} returned
     * @returns whether something was actually deleted
     */
    removeQuarantined(key: string): Promise<boolean>;

    /**
     * Publish a digested original under a name DERIVED FROM ITS OWN BYTES, and return the value to
     * persist in `imageUrl` — never named from the upload's quarantine key. Two digest runs of the
     * SAME input converge on the identical file (a harmless duplicate write of identical bytes);
     * two runs of DIFFERENT input can never collide, which is what makes a stale run's cleanup safe
     * to run at all — it can never delete a newer run's live file, because their names differ the
     * moment their content does. Doubles as cache-busting: the URL only changes when the content
     * does.
     *
     * THROWS on failure: a promote that did not land is a job worth retrying, never a job worth
     * silently dropping — see the worker's ack policy.
     *
     * @param stem - the shared identity this original and {@link putDerivative}'s thumbnail are
     *   filed under — `image.worker.ts` derives it once, from the digested bytes, and passes it to
     *   both, so `remove` can still find a main image's thumbnail from its own filename alone
     * @param digested - the re-encoded bytes {@link import('./image').digestImage} produced
     * @param mime - which of the three accepted formats `digested` was encoded as, for the extension
     * @returns the promoted image's url, legal under `ImageUrl` (`format: uri-reference`)
     */
    promote(stem: string, digested: Buffer, mime: ReencodableImageMime): Promise<string>;

    /**
     * Publish a thumbnail under the SAME `stem` {@link promote} used for the original — never the
     * thumbnail's own bytes' hash, so `remove` can derive a thumbnail's filename from the main
     * image's filename alone, without needing the thumbnail's bytes on hand. Lands at its own path,
     * `thumbs/v1/<stem>.webp` — never at the original's own path — so the version segment can
     * change independently the day quality settings do. THROWS on failure, same reason
     * {@link promote} does.
     *
     * @param stem - the same value passed to {@link promote} for this digest run
     * @param thumbnail - the WebP bytes {@link import('./image').thumbnailImage} produced
     * @returns the promoted thumbnail's url
     */
    putDerivative(stem: string, thumbnail: Buffer): Promise<string>;

    /**
     * Delete the stored image (and its thumbnail, if one exists) an `imageUrl` names.
     *
     * Never rejects, and never throws: cleanup runs on failure paths that are already answering an
     * error to the client, and a failed unlink must not become a second, different failure.
     *
     * @param imageUrl - the value as persisted on the document. Anything this store does not own —
     *   an absolute url, a path outside its root, nothing at all — is a no-op.
     * @returns whether the main image was actually deleted
     */
    remove(imageUrl: string | undefined): Promise<boolean>;

    /**
     * Delete every promoted original and thumbnail whose filename is not in `keep`. Only files
     * directly under `images/` and `images/thumbs/<version>/` are touched: `images/seed/` and
     * `images/system/` hold committed fixtures and are never swept.
     *
     * @param keep - the basenames a live document still names
     * @param minAgeMs - an unreferenced file younger than this is left for the next sweep, because
     *   an upload is promoted a moment before its row is saved
     * @returns how many files each kind held and how many were removed
     */
    reapUnreferenced(keep: ReadonlySet<string>, minAgeMs: number): Promise<ReapedImages>;
}

/**
 * The directory (local) / key prefix (remote) uploads live under, and the URL segment they are
 * served from. One constant because the three have to agree: `express.static` serves
 * `NODE_PUBLIC_PATH` at the site root, so the folder name *is* the url segment.
 */
export const IMAGES_SEGMENT = 'images';

/**
 * Version segment for thumbnails — bump it, rather than overwriting existing files in place, the
 * day quality settings change: every url is `immutable, 1y` and cannot be revalidated.
 */
const THUMBNAIL_VERSION = imageRuleData.thumbnailVersion;

/** The directory `express.static` serves at the site root — where a promoted image finally lands. */
export const publicRoot = () => path.resolve(imageConfig().NODE_PUBLIC_PATH);

/**
 * Where a quarantined upload lives between the request that staged it and the job that digests it.
 *
 * Durable and OUTSIDE `NODE_PUBLIC_PATH`, unlike ephemeral upload staging (`uploadStagingPath` in
 * `http/middlewares/upload.ts`) — a quarantined file must survive a restart, or a pending job wakes to a vanished
 * file and the record it names is stuck on its placeholder forever. The `tmp/quarantine` default
 * is a local-dev convenience only: a real deployment always sets `NODE_QUARANTINE_PATH` to its own
 * mounted volume, so the durability guarantee comes from that mount, never from this default.
 */
export const quarantineRoot = () => path.resolve(imageConfig().NODE_QUARANTINE_PATH);

/** The directory holding one image's thumbnail derivatives. */
export const thumbnailsDirectory = (root: string) =>
    path.join(root, IMAGES_SEGMENT, 'thumbs', THUMBNAIL_VERSION);

/** The thumbnail filename for a given original's stem — same stem, always `.webp`. */
const thumbnailFilename = (key: string) => `${path.basename(key, path.extname(key))}.webp`;

/** The file extension `promote` writes for each accepted format — the standard short spelling. */
const EXTENSION_OF: Readonly<Record<string, string>> = Object.fromEntries(
    imageRuleData.formats.map((format) => [format.mime, `.${format.extension}`])
);

/**
 * Resolve a stored `imageUrl` to a real path, refusing anything that would escape `root`.
 *
 * `imageUrl` is rooted at the static mount ('/images/x.png'), so it's joined to the public
 * directory rather than resolved as absolute — `path.resolve(root, '/images/x')` would answer
 * '/images/x', the machine's root, since a leading slash discards everything before it.
 *
 * Security-relevant: `imageUrl` is client-supplied on the create/update endpoints and
 * `uri-reference` permits `/../../etc/passwd`. `path.resolve` has already collapsed `..`
 * segments, so this compares the real destination — and the public directory itself is not a
 * stored image, so equality is rejected too.
 *
 * @returns the resolved path, or `undefined` when it would land outside `root`
 */
const resolveUnderPublicRoot = (imageUrl: string, root: string): string | undefined => {
    const relative = toPosixPath(imageUrl);
    const target = path.resolve(root, '.' + (relative.startsWith('/') ? relative : '/' + relative));
    return target.startsWith(root + path.sep) ? target : undefined;
};

/**
 * Whether a value looks like a URL pointing somewhere else entirely.
 *
 * Two forms qualify: an absolute URL with a scheme (`https://cdn.example.com/x.png` — what the
 * default-image env vars hold) and a protocol-relative one (`//cdn.example.com/x.png`). Matters
 * because deleting a record whose image is the configured default must not try to unlink
 * `public/https://…`. `URL.canParse` isn't used: it accepts `mailto:` and rejects the
 * protocol-relative form, so it answers a different question.
 */
const isRemoteUrl = (value: string) =>
    /^[a-z][\d+.a-z-]*:\/\//i.test(value) || value.startsWith('//');

/**
 * Write `bytes` to `target` atomically (see `writeFileAtomically`). The target is served with a
 * one-year immutable cache, and a duplicate digest run writes the same name again: a plain
 * `writeFile` truncates first, so a request landing mid-write would cache a half-written image
 * for a year. A rename within one directory is atomic on POSIX.
 *
 * @param target - the final path
 * @param bytes - what to write there
 */
const writeAtomically = (target: string, bytes: Buffer): Promise<void> =>
    writeFileAtomically(target, (temporary) => writeFile(temporary, bytes));

/**
 * The store this API has always had: files under `NODE_PUBLIC_PATH/images/`, served by
 * `express.static`, addressed by the server-relative path `/images/<name>`.
 */
export const filesystemImageStore: ImageStore = {
    quarantine: async (stagedPath) => {
        const key = path.basename(stagedPath);
        const root = quarantineRoot();
        /**
         * Created on demand, mirroring `resolveUploadDestination` in `http/middlewares/upload.ts`: nothing else
         * provisions this directory ahead of the first upload.
         */
        await mkdir(root, { recursive: true });
        await moveFile(stagedPath, path.join(root, key));
        return key;
    },

    readQuarantined: (key) => readFile(path.join(quarantineRoot(), path.basename(key))),

    removeQuarantined: (key) => deleteFile(path.join(quarantineRoot(), path.basename(key))),

    promote: async (stem, digested, mime) => {
        const safeStem = path.basename(stem);
        const filename = `${safeStem}${EXTENSION_OF[mime]}`;
        const root = publicRoot();
        await mkdir(path.join(root, IMAGES_SEGMENT), { recursive: true });
        await writeAtomically(path.join(root, IMAGES_SEGMENT, filename), digested);
        /**
         * Built from literals rather than `path.join`, because this is a URL: on Windows `join`
         * would answer `\images\x.png`, which `express.static` does not serve and which is broken
         * the moment it reaches a browser.
         */
        return `/${IMAGES_SEGMENT}/${filename}`;
    },

    putDerivative: async (stem, thumbnail) => {
        const root = publicRoot();
        const directory = thumbnailsDirectory(root);
        await mkdir(directory, { recursive: true });
        const filename = thumbnailFilename(stem);
        await writeAtomically(path.join(directory, filename), thumbnail);
        return `/${IMAGES_SEGMENT}/thumbs/${THUMBNAIL_VERSION}/${filename}`;
    },

    remove: (imageUrl) => {
        if (!imageUrl || isRemoteUrl(imageUrl)) return Promise.resolve(false);

        const root = publicRoot();
        const target = resolveUnderPublicRoot(imageUrl, root);
        if (!target) return Promise.resolve(false);

        /**
         * Only files this store could have written as a MAIN image. `promote` always lands a flat
         * name in `<public>/images/` — anything in a subdirectory belongs to someone else, like
         * `images/seed/`'s committed demo fixtures. Replacing a seeded record's image must not
         * permanently unlink one, leaving every re-seed pointing at a 404.
         */
        if (path.dirname(target) !== path.join(root, IMAGES_SEGMENT)) return Promise.resolve(false);

        /**
         * The thumbnail is deleted alongside the main image: this is the only call site that knows
         * a document's image is going away. Left out, every hard delete and replaced image leaks
         * its thumbnail forever. Best-effort — it may not exist (older image, or a digest job that
         * never ran) and that's not a failure.
         */
        const thumbnailPath = path.join(thumbnailsDirectory(root), thumbnailFilename(target));

        return Promise.all([deleteFile(target), deleteFile(thumbnailPath)]).then(
            ([deleted]) => deleted
        );
    },

    reapUnreferenced: (keep, minAgeMs) => {
        const root = publicRoot();
        return Promise.all([
            pruneUnreferenced(path.join(root, IMAGES_SEGMENT), keep, minAgeMs),
            pruneUnreferenced(thumbnailsDirectory(root), keep, minAgeMs)
        ]).then(([originals, thumbnails]) => ({ originals, thumbnails }));
    }
};

/** What an S3-compatible bucket is reached with. */
export interface S3MediaSettings {
    endpoint: string;
    bucket: string;
    region: string;
    accessKeyId: string;
    secretAccessKey: string;
}

/**
 * The browser-cache lifetime every promoted object is served with: a promoted name is the owner
 * plus a hash of the re-encoded bytes (`contentStem`), so a url only ever names one set of bytes
 * and may be cached for a year without revalidation.
 */
export const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

/** The bucket key prefix of the thumbnails, `images/thumbs/<version>/`. */
const THUMBNAIL_KEY_PREFIX = `${IMAGES_SEGMENT}/thumbs/${THUMBNAIL_VERSION}/`;

/**
 * Whether an S3 error is the plain "that key is not there" answer, which `HeadObject` gives as a
 * bare 404 with no body.
 *
 * @param error - whatever the call rejected with
 */
export const isMissingObject = (error: unknown): boolean =>
    error instanceof S3ServiceException && error.$metadata.httpStatusCode === 404;

/**
 * An {@link ImageStore} over an S3-compatible bucket. Keys mirror the local layout —
 * `images/<name>` and `images/thumbs/<version>/<stem>.webp` — so the stored `imageUrl` is the same
 * `/images/<name>` either way, and the proxy in front of the bucket serves it unchanged.
 *
 * The quarantine trio stays on `quarantine`: an unvalidated upload must never be reachable from
 * the bucket's public side, and it is read back by the digest job on the same machine.
 *
 * @param client - the S3 client; the seam a unit test fakes
 * @param bucket - the bucket every key lives in
 * @param quarantine - where unvalidated uploads wait; the local store in production
 */
export const createS3ImageStore = (
    client: Pick<S3Client, 'send'>,
    bucket: string,
    quarantine: Pick<ImageStore, 'quarantine' | 'readQuarantined' | 'removeQuarantined'>
): ImageStore => {
    /**
     * Writes one object. S3 publishes a PUT atomically, so no temp-file-and-rename dance is needed.
     * `ContentType` comes from the closed set of formats the digest step produces — never from
     * what the client claimed — and the bucket's website endpoint serves it back verbatim.
     * https://docs.aws.amazon.com/AmazonS3/latest/API/API_PutObject.html
     */
    const put = (key: string, body: Buffer, contentType: string): Promise<void> =>
        client
            .send(
                new PutObjectCommand({
                    Bucket: bucket,
                    Key: key,
                    Body: body,
                    ContentType: contentType,
                    CacheControl: IMMUTABLE_CACHE_CONTROL
                })
            )
            .then(() => undefined);

    /**
     * Deletes one object only if it exists, so `remove` can answer whether it deleted anything:
     * S3's `DeleteObject` answers 204 for a missing key too.
     * https://docs.aws.amazon.com/AmazonS3/latest/API/API_HeadObject.html
     */
    const deleteIfPresent = (key: string): Promise<boolean> =>
        client
            .send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
            .then(
                () => client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })),
                (error: unknown) => {
                    if (isMissingObject(error)) return undefined;
                    throw error;
                }
            )
            .then((deleted) => deleted !== undefined);

    /**
     * Sweeps the files directly under `prefix`. `Delimiter: '/'` makes the listing flat: a nested
     * folder (`images/seed/`, `images/thumbs/`) comes back as a common prefix, never as keys, so
     * it is never a candidate for deletion.
     * https://docs.aws.amazon.com/AmazonS3/latest/API/API_ListObjectsV2.html
     */
    const sweep = (
        prefix: string,
        keep: ReadonlySet<string>,
        minAgeMs: number,
        token?: string,
        checkedSoFar = 0,
        reapedSoFar = 0
    ): Promise<ReapResult> =>
        client
            .send(
                new ListObjectsV2Command({
                    Bucket: bucket,
                    Prefix: prefix,
                    Delimiter: '/',
                    ContinuationToken: token
                })
            )
            .then((page) => {
                const objects = (page.Contents ?? []).filter(
                    (object) => object.Key !== undefined && !object.Key.endsWith('/')
                );
                // Like the local sweep: with a grace period, an object that cannot be aged (no
                // `LastModified`) is spared rather than guessed at.
                const doomed = objects.filter(
                    (object) =>
                        !keep.has(path.posix.basename(object.Key ?? '')) &&
                        (minAgeMs <= 0 ||
                            (object.LastModified !== undefined &&
                                Date.now() - object.LastModified.getTime() >= minAgeMs))
                );
                const checked = checkedSoFar + objects.length;
                const failed: Promise<number> =
                    doomed.length === 0
                        ? Promise.resolve(0)
                        : client
                              .send(
                                  new DeleteObjectsCommand({
                                      Bucket: bucket,
                                      Delete: {
                                          // One listing page is at most 1000 keys, which is also
                                          // the most one DeleteObjects call takes.
                                          Objects: doomed.map((object) => ({ Key: object.Key })),
                                          // Quiet: the answer lists only the keys that failed.
                                          Quiet: true
                                      }
                                  })
                              )
                              .then((answer) => {
                                  for (const error of answer.Errors ?? [])
                                      logger.warn({
                                          message: 'Could not delete an orphaned image.',
                                          key: error.Key,
                                          code: error.Code
                                      });
                                  return answer.Errors?.length ?? 0;
                              });
                return failed.then((failures) => {
                    const reaped = reapedSoFar + doomed.length - failures;
                    return page.NextContinuationToken
                        ? sweep(prefix, keep, minAgeMs, page.NextContinuationToken, checked, reaped)
                        : { checked, reaped };
                });
            });

    return {
        quarantine: (stagedPath) => quarantine.quarantine(stagedPath),
        readQuarantined: (key) => quarantine.readQuarantined(key),
        removeQuarantined: (key) => quarantine.removeQuarantined(key),

        promote: (stem, digested, mime) => {
            const filename = `${path.basename(stem)}${EXTENSION_OF[mime]}`;
            return put(`${IMAGES_SEGMENT}/${filename}`, digested, mime).then(
                () => `/${IMAGES_SEGMENT}/${filename}`
            );
        },

        putDerivative: (stem, thumbnail) => {
            const filename = thumbnailFilename(stem);
            return put(`${THUMBNAIL_KEY_PREFIX}${filename}`, thumbnail, 'image/webp').then(
                () => `/${IMAGES_SEGMENT}/thumbs/${THUMBNAIL_VERSION}/${filename}`
            );
        },

        remove: (imageUrl) => {
            if (!imageUrl || isRemoteUrl(imageUrl)) return Promise.resolve(false);

            // `normalize` collapses `..`, so a client-supplied `/images/../x` cannot name another key.
            const key = path.posix.normalize(`/${toPosixPath(imageUrl)}`).slice(1);
            // Same carve-out as the local store: only a flat name directly under `images/` is ours.
            if (path.posix.dirname(key) !== IMAGES_SEGMENT) return Promise.resolve(false);

            return Promise.all([
                deleteIfPresent(key),
                deleteIfPresent(`${THUMBNAIL_KEY_PREFIX}${thumbnailFilename(key)}`)
            ])
                .then(([deleted]) => deleted)
                .catch((error: unknown) => {
                    logger.error({ message: 'Could not delete a stored image.', key, error });
                    return false;
                });
        },

        reapUnreferenced: (keep, minAgeMs) =>
            Promise.all([
                sweep(`${IMAGES_SEGMENT}/`, keep, minAgeMs),
                sweep(THUMBNAIL_KEY_PREFIX, keep, minAgeMs)
            ]).then(([originals, thumbnails]) => ({ originals, thumbnails }))
    };
};

/**
 * The S3 client a deployment's settings describe.
 *
 * `forcePathStyle`: the bucket is named in the URL path (`<endpoint>/<bucket>/<key>`), because a
 * self-hosted server has no wildcard DNS for `<bucket>.<endpoint>`.
 * `requestChecksumCalculation`/`responseChecksumValidation: 'WHEN_REQUIRED'`: since SDK 3.729 the
 * client adds a CRC checksum to every request, which S3-compatible servers older than the feature
 * refuse; asking for it only when an operation demands it works on all of them.
 * https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/client/s3/
 *
 * @param settings - endpoint and credentials
 */
export const createS3Client = (settings: S3MediaSettings): S3Client =>
    new S3Client({
        endpoint: settings.endpoint,
        region: settings.region,
        forcePathStyle: true,
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
        credentials: {
            accessKeyId: settings.accessKeyId,
            secretAccessKey: settings.secretAccessKey
        }
    });

/**
 * Builds the S3 store a deployment configured.
 *
 * @param settings - endpoint, bucket and credentials
 * @param quarantine - the store holding unvalidated uploads
 */
export const s3ImageStore = (
    settings: S3MediaSettings,
    quarantine: Pick<ImageStore, 'quarantine' | 'readQuarantined' | 'removeQuarantined'>
): ImageStore => createS3ImageStore(createS3Client(settings), settings.bucket, quarantine);

/**
 * The bucket settings of the configured deployment.
 *
 * @returns `undefined` when `NODE_MEDIA_DRIVER` keeps images local
 * @throws {Error} When the driver is `s3` and a setting is missing — boot already refuses that
 *   outside `NODE_ENV=test`, so this only narrows the types.
 */
export const mediaSettings = (): S3MediaSettings | undefined => {
    const config = imageConfig();
    if (config.NODE_MEDIA_DRIVER !== 's3') return undefined;

    const {
        NODE_MEDIA_S3_ENDPOINT: endpoint,
        NODE_MEDIA_S3_ACCESS_KEY_ID: accessKeyId,
        NODE_MEDIA_S3_SECRET_ACCESS_KEY: secretAccessKey
    } = config;
    if (!endpoint || !accessKeyId || !secretAccessKey)
        throw new Error(
            'NODE_MEDIA_DRIVER=s3 needs NODE_MEDIA_S3_ENDPOINT, NODE_MEDIA_S3_ACCESS_KEY_ID and NODE_MEDIA_S3_SECRET_ACCESS_KEY.'
        );

    return {
        endpoint,
        bucket: config.NODE_MEDIA_S3_BUCKET,
        region: config.NODE_MEDIA_S3_REGION,
        accessKeyId,
        secretAccessKey
    };
};

/**
 * The S3 store, built on first use: a `local` deployment never needs the settings, and reading them
 * at import time would make the import order of the config store matter.
 */
let s3Store: ImageStore | undefined;

/**
 * Which backend `NODE_MEDIA_DRIVER` selects.
 *
 * @throws {Error} See {@link mediaSettings}.
 */
const activeStore = (): ImageStore => {
    const settings = mediaSettings();
    if (!settings) return filesystemImageStore;

    s3Store ??= s3ImageStore(settings, filesystemImageStore);
    return s3Store;
};

/**
 * The store the application uses: `NODE_MEDIA_DRIVER=local` (the default) keeps uploads on the
 * container's own filesystem — so **rebuilding the container loses every uploaded image** unless a
 * volume is mounted — and `s3` keeps them in a bucket every replica shares.
 *
 * The backend is asked on every call, not once at import, so a test that changes the driver (and a
 * boot that loads `.env` after this module is imported) sees the change. Both are legal
 * `imageUrl`s (`ImageUrl` is a `uri-reference`) and a row written under one keeps working under
 * the other, since both store `/images/<name>`.
 */
export const imageStore: ImageStore = {
    quarantine: (stagedPath) => activeStore().quarantine(stagedPath),
    readQuarantined: (key) => activeStore().readQuarantined(key),
    removeQuarantined: (key) => activeStore().removeQuarantined(key),
    promote: (stem, digested, mime) => activeStore().promote(stem, digested, mime),
    putDerivative: (stem, thumbnail) => activeStore().putDerivative(stem, thumbnail),
    remove: (imageUrl) => activeStore().remove(imageUrl),
    reapUnreferenced: (keep, minAgeMs) => activeStore().reapUnreferenced(keep, minAgeMs)
};

/**
 * The three fields an editable image occupies on a document — see {@link ServerImageFields}. Every
 * module with an editable image carries one of these, and all three always change together — never
 * independently, and never by any writer but the one below.
 */
export type ImageWritebackFields = ServerImageFields;

/**
 * Applies an image change onto a document in place — the one gate every module with an editable image
 * needs on its `update`, so none hand-rolls it.
 *
 * Three cases, by the incoming `imageUrl`:
 *
 * | incoming              | effect                                                       |
 * | --------------------- | ------------------------------------------------------------ |
 * | `undefined`           | nothing changes — an edit that never mentions the image      |
 * | `null`                | the three fields are unset — no placeholder is written       |
 * | a different string    | url, thumbnail and pending key are replaced together         |
 *
 * A blank string or the url already stored is a no-op, so a retried write deletes nothing.
 *
 * @param target - the document to mutate. `imageUrl`, `thumbnailUrl` and `pendingImageKey` are
 *   set together, all produced by the same `readUploadedImage` call on the controller
 * @param incoming - the same three fields off the incoming request
 * @returns the url the image held before this call, when it changed or was cleared, so the caller
 *   can pass it to {@link ImageStore.remove} — but only once the save has actually landed, since
 *   deleting bytes ahead of a write that might still fail would leave a row pointing at a 404.
 *   `undefined` when nothing changed, which `remove` already treats as a no-op.
 */
export const applyImageWriteback = (
    target: ImageWritebackFields,
    incoming: ImageWritebackFields
): string | undefined => {
    const oldImageUrl = target.imageUrl ?? undefined;

    if (incoming.imageUrl === null) {
        target.imageUrl = undefined;
        target.thumbnailUrl = undefined;
        target.pendingImageKey = undefined;
        return oldImageUrl;
    }

    const newImageUrl = incoming.imageUrl ?? '';
    if (!newImageUrl || oldImageUrl === newImageUrl) return undefined;

    target.imageUrl = newImageUrl;
    target.thumbnailUrl = incoming.thumbnailUrl;
    target.pendingImageKey = incoming.pendingImageKey;
    return oldImageUrl;
};
