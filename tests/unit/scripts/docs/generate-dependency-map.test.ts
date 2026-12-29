/**
 * `scripts/docs/generate-dependency-map.ts` — a dependency nobody described stops it. Run as
 * `regenerate` runs it, against a scratch copy of the repo's shape.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REPO_ROOT } from '../../../support/paths';

/** The script and everything it imports from this repo. */
const SCRIPT_FILES = [
    'scripts/docs/generate-dependency-map.ts',
    'scripts/docs/dependency-groups.ts',
    'scripts/docs/marker-block.ts',
    'scripts/modules-on-disk.ts',
    'scripts/cli.ts',
    'scripts/fail-script.ts'
];

/** The root configs the script reads by name. */
const ROOT_CONFIGS = [
    'eslint.config.ts',
    'orval.config.ts',
    'jest.config.js',
    'jest.config.replicas.js',
    'jest.config.broker.js',
    'jest.config.storage.js',
    '.dependency-cruiser.cjs'
];

/** The generated page before a first run: both marker pairs, both empty. */
const PAGE = ['runtime', 'dev']
    .map((half) => `<!-- dependency-map:${half}:start -->\n<!-- dependency-map:${half}:end -->\n`)
    .join('\n');

describe('generate-dependency-map: a dependency without a group', () => {
    let root: string;

    /** Write one file of the scratch repo. */
    const write = (file: string, content: string) => {
        mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        writeFileSync(path.join(root, file), content);
    };

    /** Run the scratch copy of the script over a manifest with these runtime dependencies. */
    const run = (...dependencies: string[]) => {
        write(
            'package.json',
            JSON.stringify({
                dependencies: Object.fromEntries(dependencies.map((name) => [name, '1.0.0'])),
                // `marker-block.ts` imports it, so the scan would call it undeclared.
                devDependencies: { prettier: '1.0.0' }
            })
        );
        return spawnSync(
            path.join(REPO_ROOT, 'node_modules/.bin/tsx'),
            [path.join(root, 'scripts/docs/generate-dependency-map.ts')],
            { encoding: 'utf8' }
        );
    };

    beforeEach(() => {
        root = mkdtempSync(path.join(os.tmpdir(), 'dependency-map-'));
        for (const file of SCRIPT_FILES) {
            mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
            copyFileSync(path.join(REPO_ROOT, file), path.join(root, file));
        }
        for (const file of ROOT_CONFIGS) write(file, '');
        for (const folder of ['src', 'scenarios']) mkdirSync(path.join(root, folder));
        symlinkSync(path.join(REPO_ROOT, 'node_modules'), path.join(root, 'node_modules'));
        write('docs/reference/package-dependencies.md', PAGE);
    });

    afterEach(() => rmSync(root, { recursive: true, force: true }));

    it('stops, naming the package and the file to add it to', () => {
        const result = run('nobody-described-this');
        expect(result.stderr).toContain('nobody-described-this');
        expect(result.stderr).toContain('scripts/docs/dependency-groups.ts');
        expect(result.stderr).toContain('npm uninstall');
        expect(result.status).toBe(1);
    });

    it('passes when one module alone imports it', () => {
        write('src/modules/notes/uses-it.ts', "import { it } from 'one-owner';\n");
        const result = run('one-owner');
        expect(result.stderr).toBe('');
        expect(result.status).toBe(0);
    });
});
