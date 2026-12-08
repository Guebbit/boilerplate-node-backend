/**
 * Every place that spells out the worker's port names the same one, `NODE_WORKER_PORT`.
 *
 * A compose health check or a Kubernetes probe on a drifted port reports a healthy worker as
 * down (or a dead one as up) with nothing to say so.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from '@tests/paths';
import { serverConfig } from '@infrastructure/runtime/config';

/**
 * Reads a file of the repo as text.
 *
 * @param relative - the path from the repo root
 */
const text = (relative: string): string => readFileSync(path.join(REPO_ROOT, relative), 'utf8');

/** The port the worker listens on, from the one declaration. */
const workerPort = String(serverConfig().NODE_WORKER_PORT);

describe('the worker port in the places that spell it out', () => {
    it('is the one the compose health checks probe', () => {
        for (const file of ['compose.production.yaml', 'compose.override.yaml'])
            expect(text(file)).toContain(`:\${NODE_WORKER_PORT:-${workerPort}}/livez`);
    });

    it('is the one the Kubernetes worker declares', () => {
        const documents = text('k8s/base/worker.yaml').split('\n---\n');
        const ports = documents.flatMap((document) =>
            [...document.matchAll(/(?:containerPort|port): (\d+)/g)].map(([, port]) => port)
        );

        expect(new Set(ports)).toEqual(new Set([workerPort]));
    });

    it('is the one the Kubernetes heavy worker declares', () => {
        const documents = text('k8s/base/worker-heavy.yaml').split('\n---\n');
        const ports = documents.flatMap((document) =>
            [...document.matchAll(/(?:containerPort|port): (\d+)/g)].map(([, port]) => port)
        );

        expect(new Set(ports)).toEqual(new Set([workerPort]));
    });
});
