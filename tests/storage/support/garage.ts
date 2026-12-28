/**
 * @module
 * A throwaway Garage — the S3-compatible server the image store runs against in production — with
 * one bucket and one key, for `tests/storage`.
 *
 * It starts the way the `media` service of the compose stacks does: the image `compose.yaml` pins,
 * the committed `docker/garage.toml`, and `--single-node --default-bucket`, which lays the cluster
 * out and creates the bucket and key from the environment. So the suite proves that very recipe, and
 * a Dependabot bump of the pin moves the suite with it.
 */

import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import {
    containerEngine,
    containerEngineAvailable,
    startContainer
} from '../../support/container-engine';
import { composeImage } from '../../support/compose-image';
import { REPO_ROOT } from '../../support/paths';

/** The bucket the store writes to: the `GARAGE_DEFAULT_BUCKET` of the compose services. */
const BUCKET = 'media';

/** Garage's S3 API port inside the container. */
const S3_PORT = 3900;

/** Garage's web endpoint port inside the container: what serves `/images/*` to a browser. */
const WEB_PORT = 3902;

/** What the store needs to reach the server. */
export interface TestGarage {
    endpoint: string;
    /** The website endpoint, which picks the bucket by Host (`media.web.garage`). */
    webEndpoint: string;
    bucket: string;
    region: string;
    accessKeyId: string;
    secretAccessKey: string;
    /** Everything the server has written so far, stdout and stderr together. */
    logs: () => Promise<string>;
    /** Removes the container; never rejects. */
    stop: () => Promise<void>;
}

/**
 * Waits until the server answers its own CLI, as the compose healthcheck does.
 *
 * @param name - the container name
 * @param deadline - epoch ms to give up at
 */
const ready = (name: string, deadline: number): Promise<void> =>
    new Promise<void>((resolve, reject) => {
        execFile(containerEngine, ['exec', name, '/garage', 'status'], (error) => {
            if (error) reject(new Error(`garage status: ${error.message}`));
            else resolve();
        });
    }).catch((error: unknown) => {
        if (Date.now() > deadline) throw error;
        return sleep(500).then(() => ready(name, deadline));
    });

/** The container's output so far: `logs` prints the server's stdout and stderr on the same two. */
const logsOf = (name: string): Promise<string> =>
    new Promise((resolve, reject) => {
        execFile(containerEngine, ['logs', name], (error, stdout, stderr) => {
            if (error) reject(new Error(`logs: ${error.message}`));
            else resolve(stdout + stderr);
        });
    });

/**
 * Starts a single-node Garage with a `media` bucket and a read-write key.
 *
 * @param environment - extra variables for the server (`RUST_LOG`)
 * @returns the connection settings and a `stop`
 * @throws when no container engine answers. The suite refuses to skip: it is the only thing that
 *   checks the S3 image store against a real server.
 */
export const startGarage = (
    environment: Readonly<Record<string, string>> = {}
): Promise<TestGarage> => {
    if (!containerEngineAvailable())
        return Promise.reject(
            new Error(
                `The storage suite needs Garage. No ${containerEngine} found on PATH: make a ` +
                    'container engine available (CONTAINER_ENGINE, default podman). This suite ' +
                    'refuses to skip: it is the only thing that checks the S3 image store against a ' +
                    'real server.'
            )
        );

    // A Garage key id is `GK` and 24 hex digits; the secret is 64.
    const accessKeyId = `GK${randomBytes(12).toString('hex')}`;
    const secretAccessKey = randomBytes(32).toString('hex');

    return startContainer({
        image: composeImage('compose.yaml', 'media'),
        namePrefix: 'boilerplate-garage-storage',
        ports: [S3_PORT, WEB_PORT],
        // Whoever started a container is findable, so a leftover is traced to its owner.
        labels: { crew: 'boilerplate' },
        env: {
            GARAGE_RPC_SECRET: randomBytes(32).toString('hex'),
            GARAGE_DEFAULT_BUCKET: BUCKET,
            GARAGE_DEFAULT_ACCESS_KEY: accessKeyId,
            GARAGE_DEFAULT_SECRET_KEY: secretAccessKey,
            ...environment
        },
        // `Z`: relabel for SELinux hosts; a no-op elsewhere.
        mounts: [`${path.join(REPO_ROOT, 'docker/garage.toml')}:/etc/garage.toml:ro,Z`],
        args: ['/garage', 'server', '--single-node', '--default-bucket']
    }).then((started) =>
        ready(started.name, Date.now() + 60_000).then(
            () => ({
                endpoint: `http://127.0.0.1:${String(started.hostPorts[0])}`,
                webEndpoint: `http://127.0.0.1:${String(started.hostPorts[1])}`,
                bucket: BUCKET,
                region: 'garage',
                accessKeyId,
                secretAccessKey,
                logs: () => logsOf(started.name),
                stop: started.stop
            }),
            (error: unknown) =>
                started.stop().then(() => {
                    throw error;
                })
        )
    );
};
