import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse, parseAllDocuments } from 'yaml';
import { REPO_ROOT } from '@tests/paths';

/**
 * Guard: the `mongod` the compose stacks run is the `mongod` the tests ran.
 *
 * `package.json` `config.mongodbMemoryServer.version` is what every suite, CI and the Dockerfile's
 * baked test binary use. Dependabot cannot see it, so a compose bump would otherwise land green
 * while production runs a version no test touched. A mongo patch PR stays red until the pin
 * moves in the same PR. The Kubernetes base (`k8s/base/mongo.yaml`) holds the same image twice
 * (the StatefulSet and the init Job) and is held to the same pin.
 */

/** The compose files that hold a MongoDB image: the shared base (`database`) and production (`mongo-rs-init`, `restore-drill-db`). */
const COMPOSE_FILES = ['compose.yaml', 'compose.production.yaml'];

/** The shape read out of a compose file: only each service's image matters here. */
interface ComposeFile {
    /** Compose services by name; only the image is read. */
    services: Record<string, { image?: string }>;
}

/**
 * The version tag of every `mongo` image in one compose file (the part between `:` and `@sha256`).
 * @param file - compose file name, relative to the repo root.
 * @returns one tag per mongo service.
 */
const mongoTags = (file: string): string[] => {
    // `maxAliasCount`: the default of 100 guards a hostile document; production's own shared blocks are
    // aliased by more services than that.
    const compose = parse(readFileSync(path.join(REPO_ROOT, file), 'utf8'), {
        maxAliasCount: 1000
    }) as ComposeFile;
    return Object.values(compose.services)
        .map((service) => service.image ?? '')
        .filter((image) => /(?:^|\/)mongo:/.test(image))
        .map((image) => /:([^@]+)@/.exec(image)?.[1] ?? '');
};

/** The Kubernetes manifest that holds a MongoDB image: one multi-document file, a StatefulSet and a Job. */
const K8S_FILE = 'k8s/base/mongo.yaml';

/**
 * Whether a parsed YAML value is a mapping, so its keys can be read.
 * @param value - anything a YAML parse returns.
 * @returns true for a non-null, non-array object.
 */
const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The container images of one Kubernetes document's pod template: `spec.template.spec.containers[].image`.
 * A Service, or any document without that path, gives none.
 * @param document - one parsed YAML document, unchecked.
 * @returns the image strings found.
 */
const containerImages = (document: unknown): string[] => {
    const template =
        isRecord(document) && isRecord(document.spec) ? document.spec.template : undefined;
    const podSpec = isRecord(template) ? template.spec : undefined;
    const list = isRecord(podSpec) ? podSpec.containers : undefined;
    if (!Array.isArray(list)) return [];
    return list.flatMap((container: unknown) =>
        isRecord(container) && typeof container.image === 'string' ? [container.image] : []
    );
};

/**
 * The version tag of every `mongo` container image across the documents of one Kubernetes manifest.
 * @param file - manifest path, relative to the repo root.
 * @returns one tag per mongo container.
 */
const k8sMongoTags = (file: string): string[] =>
    parseAllDocuments(readFileSync(path.join(REPO_ROOT, file), 'utf8'))
        .flatMap((document) => containerImages(document.toJS()))
        .filter((image) => /(?:^|\/)mongo:/.test(image))
        .map((image) => /:([^@]+)@/.exec(image)?.[1] ?? '');

/** The tests' pin. */
const pin = (
    JSON.parse(readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')) as {
        config: { mongodbMemoryServer: { version: string } };
    }
).config.mongodbMemoryServer.version;

describe('compose MongoDB version', () => {
    const tags = COMPOSE_FILES.flatMap((file) => mongoTags(file));

    it('finds at least one mongo image to compare', () => {
        expect(tags.length).toBeGreaterThan(0);
    });

    it('finds both mongo containers of the Kubernetes base', () => {
        // The StatefulSet and the init Job: a count of 2 is what proves the parse reached both.
        expect(k8sMongoTags(K8S_FILE)).toHaveLength(2);
    });

    it(`${K8S_FILE} runs the version the tests run`, () => {
        for (const tag of k8sMongoTags(K8S_FILE)) {
            expect(tag).toBe(pin);
        }
    });

    it.each(COMPOSE_FILES)('%s runs the version the tests run', (file) => {
        for (const tag of mongoTags(file)) {
            expect(tag).toBe(pin);
        }
    });
});
