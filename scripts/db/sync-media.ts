#!/usr/bin/env tsx
/**
 * @module
 * Make the media bucket ready to serve — `npm run db:sync-media`.
 *
 * Turns its website endpoint on, and carries the committed fixture images in: `public/images/seed/`
 * and `public/images/system/` ship inside the app image, but `/images/*` is served from the bucket
 * when `NODE_MEDIA_DRIVER=s3`, so a fresh bucket answers 404 for every seeded product and for the
 * pending placeholder. Uploads what the bucket lacks; a second run only checks. With the local
 * driver there is nothing to do and it says so.
 *
 * Run before `app` starts: compose's `setup` service, `k8s/base/setup.yaml`, and the development
 * stack's `db:bootstrap`.
 *
 * @see docs/understand/image-processing.md#where-the-code-lives
 */
import '@infrastructure/config/dotenv';
import { serveBucketAsWebsite, syncFixtureImages } from '@infrastructure/adapters/media-bucket';
import { createS3Client, mediaSettings } from '@infrastructure/adapters/image-store';
import { imageConfig } from '@infrastructure/adapters/config';
import { logger } from '@infrastructure/adapters/logger';
import { runScript } from '../run-script';

/** Upload the fixtures the bucket does not hold, and log the counts. */
const main = (): Promise<void> => {
    const settings = mediaSettings();
    if (!settings) {
        logger.info('Media driver is local: no fixture images to carry into a bucket.');
        return Promise.resolve();
    }
    const client = createS3Client(settings);
    return serveBucketAsWebsite(client, settings.bucket)
        .then(() => syncFixtureImages(client, settings.bucket, imageConfig().NODE_PUBLIC_PATH))
        .then(({ uploaded, skipped }) => {
            logger.info(
                `Media bucket ready: ${String(uploaded)} fixture images uploaded, ${String(skipped)} already there.`
            );
        });
};

// `undefined` and a no-op cleanup: a deploy-time setup script that opens no database or cache, so
// nothing needs closing. Not a `docker/crontab` job (see `run-script.ts`).
// eslint-disable-next-line @typescript-eslint/no-floating-promises -- runScript never rejects (failure is reported via process.exitCode)
void runScript(undefined, main, () => Promise.resolve());
