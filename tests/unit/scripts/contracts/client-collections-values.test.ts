/**
 * The values the generated API client collection puts in a request: the foundation's table, then
 * what each `scenarios/values/<module>.ts` adds under it (`client-collections-bundle.ts`).
 *
 * Asked through `collectionContent`, the one door the loader sits behind. The repo root is a
 * scratch tree holding a one-path contract and, when a case wants them, two values files, and no
 * module has probes, so what is in the document is what the loader found.
 */
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { SUBJECTS } from '../../../../scenarios/subjects';

/** The scratch roots made so far, removed after the run. */
const roots: string[] = [];

/**
 * A one-path contract: the request body asks for `sampleName` and `email`, which the values decide.
 * The root document owns the path, so no module folder is needed.
 */
const ROOT_CONTRACT = `openapi: 3.1.0
info: { title: Scratch, version: '1' }
paths:
    /samples:
        post:
            operationId: createSample
            requestBody:
                required: true
                content:
                    application/json:
                        schema:
                            type: object
                            required: [sampleName, email]
                            properties:
                                sampleName: { type: string }
                                email: { type: string }
            responses:
                '201': { description: Created }
`;

/**
 * The modules-on-disk helpers, with the repo root moved to a scratch tree and no module on disk.
 * Everything else of the real file stays.
 */
jest.mock('../../../../scripts/modules-on-disk', () => {
    const actual = jest.requireActual<typeof import('../../../../scripts/modules-on-disk')>(
        '../../../../scripts/modules-on-disk'
    );
    const fs = jest.requireActual<typeof import('node:fs')>('node:fs');
    const os = jest.requireActual<typeof import('node:os')>('node:os');
    const nodePath = jest.requireActual<typeof import('node:path')>('node:path');
    const root = fs.mkdtempSync(nodePath.join(os.tmpdir(), 'collection-values-'));
    fs.mkdirSync(nodePath.join(root, 'shared', 'contracts'), { recursive: true });
    return { ...actual, __esModule: true, REPO_ROOT: root, modulesWith: () => [] };
});

/**
 * Loads the bundle afresh (the loader remembers what it found) and fills the scratch root.
 * @param files - the values files to write, by name
 */
const collection = async (files: Record<string, string>): Promise<string> => {
    jest.resetModules();
    const { REPO_ROOT } = await import('../../../../scripts/modules-on-disk');
    roots.push(REPO_ROOT);
    writeFileSync(path.join(REPO_ROOT, 'shared', 'contracts', 'openapi.root.yaml'), ROOT_CONTRACT);
    writeFileSync(path.join(REPO_ROOT, 'openapi.yaml'), ROOT_CONTRACT);
    const folder = path.join(REPO_ROOT, 'scenarios', 'values');
    if (Object.keys(files).length > 0) mkdirSync(folder, { recursive: true });
    for (const [name, text] of Object.entries(files)) writeFileSync(path.join(folder, name), text);
    const { collectionContent } =
        await import('../../../../scripts/contracts/client-collections-bundle');
    return collectionContent('bruno');
};

afterAll(() => {
    for (const root of roots) rmSync(root, { recursive: true, force: true });
});

describe('the collection values', () => {
    it('merges the files in name order, a later one winning, under the foundation’s own values', async () => {
        const document = await collection({
            'b.ts': "export const collectionValues = { byProperty: { sampleName: 'from-b' } };",
            'a.ts': "export const collectionValues = { byProperty: { sampleName: 'from-a', email: 'module@example.test' } };",
            // Not a values file: only `.ts` files are read.
            'notes.md': 'sampleName: from-a-note'
        });

        expect(document).toContain('from-b');
        expect(document).not.toContain('from-a');
        // The foundation answers `email` itself, and a module cannot take it over.
        expect(document).toContain(SUBJECTS.user.email);
        expect(document).not.toContain('module@example.test');
    });

    it('gives only the foundation’s values when there is no values folder', async () => {
        const document = await collection({});

        expect(existsSync(path.join(roots.at(-1) ?? '', 'scenarios', 'values'))).toBe(false);
        expect(document).toContain('createSample');
        expect(document).toContain(SUBJECTS.user.email);
        expect(document).not.toContain('from-b');
    });
});
