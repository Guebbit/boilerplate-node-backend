// citation-fixture: the docs/… strings in this file are checker inputs, not citations
/**
 * `scripts/docs/repo-references.ts` — the tracked-file set every reference check resolves against.
 *
 * `gitEnvironment`: a nested `git` call inside the pre-commit hook inherits the hook's
 *                   `GIT_DIR`/`GIT_WORK_TREE`/`GIT_INDEX_FILE` and reads the WRONG repo; this
 *                   strips them before every such call.
 * `trackedTargets`: what a citation may resolve to — and what it may not.
 * `allowed`:        the paths a clean checkout legitimately lacks.
 */
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import {
    allowed,
    gitEnvironment,
    resolves,
    trackedTargets
} from '../../../../scripts/docs/repo-references';
import { setProcessEnvironment } from '@tests/environment';

/** `execFile` without blocking the event loop. */
const run = promisify(execFile);

describe('gitEnvironment', () => {
    it('strips GIT_DIR, GIT_WORK_TREE and GIT_INDEX_FILE, simulating a hook environment', () => {
        setProcessEnvironment({ GIT_DIR: '/repo/.git' });
        setProcessEnvironment({ GIT_WORK_TREE: '/repo' });
        setProcessEnvironment({ GIT_INDEX_FILE: '/repo/.git/index' });

        const environment = gitEnvironment();

        expect(environment.GIT_DIR).toBeUndefined();
        expect(environment.GIT_WORK_TREE).toBeUndefined();
        expect(environment.GIT_INDEX_FILE).toBeUndefined();
    });

    it('leaves every other variable untouched', () => {
        setProcessEnvironment({ GIT_DIR: '/repo/.git' });

        const environment = gitEnvironment();

        expect(environment.PATH).toBe(process.env.PATH);
    });
});

describe('trackedTargets', () => {
    /** A scratch repo, so the case controls exactly which files git tracks. */
    let root: string;

    beforeEach(async () => {
        root = await mkdtemp(path.join(os.tmpdir(), 'repo-references-'));
        // git: an empty repo, then stage files — `ls-files` lists the index, no commit needed.
        await run('git', ['init', '--quiet'], { cwd: root, env: gitEnvironment() });
        for (const file of ['src/kept.ts', '.2brain/llm-wiki/src/gone.ts.md']) {
            await mkdir(path.dirname(path.join(root, file)), { recursive: true });
            await writeFile(path.join(root, file), '');
        }
        await run('git', ['add', '.'], { cwd: root, env: gitEnvironment() });
    });

    afterEach(() => rm(root, { recursive: true, force: true }));

    it('resolves a tracked source file', () => {
        expect(resolves(trackedTargets(root).targets, 'src/kept.ts')).toBe(true);
    });

    it('does not let a `.2brain` mirror page vouch for a source file that is gone', () => {
        expect(resolves(trackedTargets(root).targets, 'src/gone.ts')).toBe(false);
    });

    it('does not resolve a file deleted from the tree but not yet staged', async () => {
        await rm(path.join(root, 'src/kept.ts'));

        expect(resolves(trackedTargets(root).targets, 'src/kept.ts')).toBe(false);
    });
});

describe('allowed', () => {
    it('accepts a path under an allowlisted prefix, and the directory itself', () => {
        expect(allowed('tmp/reports/mutation.json')).toBe(true);
        expect(allowed('tmp/reports')).toBe(true);
    });

    it('accepts a directory on the way to an allowlisted prefix', () => {
        expect(allowed('docs/.vitepress')).toBe(true);
    });

    it('accepts a generated file whichever tail of its path is spelled', () => {
        expect(allowed('jobs.generated.ts')).toBe(true);
    });

    it('refuses a path that is neither allowlisted nor on the way to one', () => {
        expect(allowed('src/gone.ts')).toBe(false);
        expect(allowed('docs/gone')).toBe(false);
    });
});
