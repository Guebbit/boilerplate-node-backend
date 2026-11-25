/**
 * @module
 * What a media bucket needs once, before the app serves from it: its website endpoint switched on
 * (the edge reads `/images/*` from that endpoint), and the committed fixture images
 * (`public/images/seed/`, `public/images/system/`) carried in. The fixtures ship inside the app
 * image, but the bucket is what `/images/*` is served from, so a stack on the S3 driver has to carry
 * them over once or every seeded product shows a 404.
 *
 * @see docs/understand/image-processing.md#where-the-code-lives
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import {
    HeadObjectCommand,
    PutBucketWebsiteCommand,
    PutObjectCommand,
    type S3Client
} from '@aws-sdk/client-s3';
import {
    IMAGES_SEGMENT,
    IMMUTABLE_CACHE_CONTROL,
    isMissingObject
} from '@infrastructure/adapters/image-store';

/** The folders under `images/` that hold committed fixtures; promoted uploads and thumbnails are not here. */
const FIXTURE_FOLDERS = ['seed', 'system'] as const;

/** The formats a fixture may be, by extension. A file with any other extension (a README) is not an image. */
const CONTENT_TYPE_OF: Readonly<Record<string, string>> = {
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp'
};

/** What one sync did. */
export interface FixtureSyncResult {
    /** Objects written because the bucket did not have the key. */
    uploaded: number;
    /** Objects already in the bucket, left alone. */
    skipped: number;
}

/**
 * Every fixture image under `<root>/images/`, as its bucket key and file.
 *
 * @param root - the public root (`NODE_PUBLIC_PATH`)
 */
const fixtureFiles = (root: string): Promise<{ key: string; file: string }[]> =>
    Promise.all(
        FIXTURE_FOLDERS.map((folder) =>
            readdir(path.join(root, IMAGES_SEGMENT, folder), {
                recursive: true,
                withFileTypes: true
            }).then(
                (entries) =>
                    entries
                        .filter(
                            (entry) => entry.isFile() && path.extname(entry.name) in CONTENT_TYPE_OF
                        )
                        .map((entry) => {
                            const file = path.join(entry.parentPath, entry.name);
                            // Posix separators: a bucket key is a URL path, whatever the host's separator.
                            const key = path.relative(root, file).split(path.sep).join('/');
                            return { key, file };
                        }),
                (error: unknown) => {
                    // A fork that ships no fixtures in this folder has nothing to carry from it; absent
                    // is the ordinary case, anything else is a real fault.
                    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
                    throw error;
                }
            )
        )
    ).then((lists) => lists.flat());

/**
 * Uploads every fixture the bucket does not hold yet, and leaves the ones it does.
 *
 * Skip-existing, not overwrite: a fixture is named once and never edited in place, and a second run
 * (every `setup`, every dev boot) must cost one HEAD per file, not a re-upload.
 * Same headers as a promoted upload: the closed content type for the extension, a year of cache.
 * https://docs.aws.amazon.com/AmazonS3/latest/API/API_HeadObject.html
 *
 * @param client - the S3 client; the seam a unit test fakes
 * @param bucket - the media bucket
 * @param root - the public root (`NODE_PUBLIC_PATH`)
 * @throws {Error} When a file cannot be read or the bucket refuses a request other than "not found".
 */
export const syncFixtureImages = async (
    client: Pick<S3Client, 'send'>,
    bucket: string,
    root: string
): Promise<FixtureSyncResult> => {
    const result: FixtureSyncResult = { uploaded: 0, skipped: 0 };
    for (const { key, file } of await fixtureFiles(root)) {
        const present = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key })).then(
            () => true,
            (error: unknown) => {
                if (isMissingObject(error)) return false;
                throw error;
            }
        );
        if (present) {
            result.skipped += 1;
            continue;
        }
        await client.send(
            new PutObjectCommand({
                Bucket: bucket,
                Key: key,
                Body: await readFile(file),
                ContentType: CONTENT_TYPE_OF[path.extname(file)],
                CacheControl: IMMUTABLE_CACHE_CONTROL
            })
        );
        result.uploaded += 1;
    }
    return result;
};

/**
 * Switches the bucket's website endpoint on, which is what serves its keys to a browser.
 * Idempotent: the same configuration written again changes nothing. Garage refuses the website
 * endpoint for a bucket without it, answering 404 to every key.
 * https://docs.aws.amazon.com/AmazonS3/latest/API/API_PutBucketWebsite.html
 *
 * @param client - the S3 client; the seam a unit test fakes
 * @param bucket - the media bucket
 */
export const serveBucketAsWebsite = (
    client: Pick<S3Client, 'send'>,
    bucket: string
): Promise<void> =>
    client
        .send(
            new PutBucketWebsiteCommand({
                Bucket: bucket,
                // No error document and no index route: a missing key is a plain 404 and a folder is no page.
                WebsiteConfiguration: { IndexDocument: { Suffix: 'index.html' } }
            })
        )
        .then(() => undefined);
