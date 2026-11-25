/**
 * @module
 * A throwaway Garage — the S3-compatible server the image store runs against in production — with
 * one bucket and one key, for `tests/storage`.
 *
 * Why not read the compose pin like `tests/broker/support/rabbitmq.ts` does: no compose service
 * names Garage yet, so the suite pins the image itself.
 */

import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import {
    containerEngine,
    containerEngineAvailable,
    startContainer
} from '../../support/container-engine';

/** Garage, by tag and index digest. */
const GARAGE_IMAGE =
    'docker.io/dxflrs/garage:v2.5.0@sha256:677e5b758e4425a325b811c425c026bf35a4bf42f7ddbaa773de3f4fd779a5a5';

/** The bucket the store writes to. */
const BUCKET = 'media';

/** Garage's S3 API port inside the container. */
const S3_PORT = 3900;

/** What the store needs to reach the server. */
export interface TestGarage {
    endpoint: string;
    bucket: string;
    region: string;
    accessKeyId: string;
    secretAccessKey: string;
    /** Removes the container and its config; never rejects. */
    stop: () => Promise<void>;
}

/**
 * Runs `garage <args>` inside the container.
 *
 * @param name - the container name
 * @param args - the CLI arguments
 * @returns what the command printed on stdout
 */
const garage = (name: string, args: readonly string[]): Promise<string> =>
    new Promise((resolve, reject) => {
        execFile(containerEngine, ['exec', name, '/garage', ...args], (error, stdout, stderr) => {
            if (error) reject(new Error(`garage ${args.join(' ')}: ${stderr || error.message}`));
            else resolve(stdout);
        });
    });

/**
 * Waits until the server answers its CLI, then returns its node id.
 *
 * @param name - the container name
 * @param deadline - epoch ms to give up at
 */
const nodeId = (name: string, deadline: number): Promise<string> =>
    garage(name, ['status']).then(
        (status) =>
            /^([\da-f]{16})\s/m.exec(status)?.[1] ?? Promise.reject(new Error('no node id')),
        (error: unknown) => {
            if (Date.now() > deadline) throw error;
            return sleep(500).then(() => nodeId(name, deadline));
        }
    );

/**
 * Starts a single-node Garage and gives it a layout, a `media` bucket and a read-write key.
 *
 * @returns the connection settings and a `stop`
 * @throws when no container engine answers. The suite refuses to skip: it is the only thing that
 *   checks the S3 store against a real server.
 */
export const startGarage = (): Promise<TestGarage> => {
    if (!containerEngineAvailable())
        return Promise.reject(
            new Error(
                `The storage suite needs Garage. No ${containerEngine} found on PATH: make a ` +
                    'container engine available (CONTAINER_ENGINE, default podman). This suite ' +
                    'refuses to skip: it is the only thing that checks the S3 image store against a ' +
                    'real server.'
            )
        );

    const accessKeyId = `GK${randomBytes(12).toString('hex')}`;
    const secretAccessKey = randomBytes(32).toString('hex');

    return mkdtemp(path.join(tmpdir(), 'boilerplate-garage-')).then((directory) => {
        const config = path.join(directory, 'garage.toml');
        const cleanup = () => rm(directory, { recursive: true, force: true });

        // Single node, sqlite metadata under /tmp (the image has no other writable path).
        // https://garagehq.deuxfleurs.fr/documentation/reference-manual/configuration/
        return writeFile(
            config,
            [
                'metadata_dir = "/tmp/meta"',
                'data_dir = "/tmp/data"',
                'db_engine = "sqlite"',
                'replication_factor = 1',
                'rpc_bind_addr = "127.0.0.1:3901"',
                `rpc_secret = "${randomBytes(32).toString('hex')}"`,
                '[s3_api]',
                's3_region = "garage"',
                `api_bind_addr = "0.0.0.0:${String(S3_PORT)}"`
            ].join('\n')
        )
            .then(() =>
                startContainer({
                    image: GARAGE_IMAGE,
                    namePrefix: 'boilerplate-garage-storage',
                    ports: [S3_PORT],
                    // Whoever started a container is findable: CLAUDE.md § Containers.
                    labels: { crew: 'boilerplate' },
                    // `Z`: relabel for SELinux hosts; a no-op elsewhere.
                    mounts: [`${config}:/etc/garage.toml:ro,Z`]
                })
            )
            .then((started) =>
                nodeId(started.name, Date.now() + 60_000)
                    // One node, one zone, 1 GB: the smallest layout Garage accepts writes under.
                    .then((id) =>
                        garage(started.name, ['layout', 'assign', '-z', 'dc1', '-c', '1G', id])
                    )
                    .then(() => garage(started.name, ['layout', 'apply', '--version', '1']))
                    .then(() => garage(started.name, ['bucket', 'create', BUCKET]))
                    .then(() =>
                        garage(started.name, [
                            'key',
                            'import',
                            '--yes',
                            '-n',
                            'storage-test',
                            accessKeyId,
                            secretAccessKey
                        ])
                    )
                    .then(() =>
                        garage(started.name, [
                            'bucket',
                            'allow',
                            '--read',
                            '--write',
                            '--owner',
                            BUCKET,
                            '--key',
                            'storage-test'
                        ])
                    )
                    .then(() => ({
                        endpoint: `http://127.0.0.1:${String(started.hostPorts[0])}`,
                        bucket: BUCKET,
                        region: 'garage',
                        accessKeyId,
                        secretAccessKey,
                        stop: () => started.stop().then(cleanup)
                    }))
                    .catch((error: unknown) =>
                        started
                            .stop()
                            .then(cleanup)
                            .then(() => {
                                throw error;
                            })
                    )
            );
    });
};
