import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { REPO_ROOT } from './paths';

/**
 * The image a compose file pins for one service, as `repo:tag@sha256:digest`.
 *
 * The throwaway containers of the Redis and RabbitMQ suites run the image dev and production run.
 * Reading it here, instead of writing it a second time, means a Dependabot bump of the compose
 * file moves the suite with it.
 *
 * @param file - compose file name, relative to the repo root.
 * @param service - service name in that file (`cache`, `queue`).
 * @returns the image string, untouched.
 * @throws {Error} when the file has no such service or the service names no image.
 */
export const composeImage = (file: string, service: string): string => {
    // `maxAliasCount`: the default of 100 guards a hostile document; this file is ours and anchors a lot.
    const compose = parse(readFileSync(path.join(REPO_ROOT, file), 'utf8'), {
        maxAliasCount: 1000
    }) as { services?: Record<string, { image?: string } | undefined> };
    const image = compose.services?.[service]?.image;
    if (!image) throw new Error(`${file} names no image for the service "${service}".`);
    return image;
};
