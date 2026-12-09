import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PERSONA_NAMES_FILE } from '../../../scripts/contracts/personas-assembly';
import { SCENARIO_REGISTRY_FILES } from '../../../scripts/scaffold/scenario-registry';
import { pruneStrayGenerated } from '../../../scripts/prune-stray-generated';

describe('pruneStrayGenerated', () => {
    let root: string;
    /** The environment without git's own variables, set while a hook runs: kept, the scratch repo's commands act on the real one. */
    const cleanEnvironment = Object.fromEntries(
        Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))
    );

    /**
     * Write a file in the scratch repo.
     * @param file - path relative to the scratch root
     */
    const touch = (file: string) => {
        mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        writeFileSync(path.join(root, file), 'x');
    };

    beforeEach(() => {
        root = mkdtempSync(path.join(os.tmpdir(), 'prune-'));
        execFileSync('git', ['init', '-q'], { cwd: root, env: cleanEnvironment });
        writeFileSync(path.join(root, '.gitignore'), '*.generated.ts\n');
        touch('src/modules/ghost/x.generated.ts');
        touch('src/modules/ghost/keep.ts');
        touch('src/modules/real/module.ts');
        touch('src/modules/real/jobs.generated.ts');
        touch('scenarios/ghost.generated.ts');
        touch('src/modules/nested/domain/y.generated.ts');
        touch('scenarios/scenarios.generated.ts');
        touch('scenarios/other.ts');
        touch('src/modules/ghost/tracked.generated.ts');
        execFileSync('git', ['add', '-f', 'src/modules/ghost/tracked.generated.ts'], {
            cwd: root,
            env: cleanEnvironment
        });
    });

    afterEach(() => rmSync(root, { recursive: true, force: true }));

    it('removes ignored strays and keeps owned, tracked and non-generated files', () => {
        expect(pruneStrayGenerated(root).toSorted()).toEqual([
            'scenarios/ghost.generated.ts',
            'src/modules/ghost/x.generated.ts',
            'src/modules/nested/domain/y.generated.ts'
        ]);
        expect(existsSync(path.join(root, 'src/modules/nested'))).toBe(false);
        expect(existsSync(path.join(root, 'src/modules/ghost/tracked.generated.ts'))).toBe(true);
        expect(existsSync(path.join(root, 'src/modules/ghost/keep.ts'))).toBe(true);
        expect(existsSync(path.join(root, 'src/modules/real/jobs.generated.ts'))).toBe(true);
        expect(existsSync(path.join(root, 'scenarios/scenarios.generated.ts'))).toBe(true);
        expect(existsSync(path.join(root, 'scenarios/other.ts'))).toBe(true);
    });

    it('keeps every file the generators write', () => {
        const owned = [...SCENARIO_REGISTRY_FILES, PERSONA_NAMES_FILE];
        for (const file of owned) touch(file);
        expect(pruneStrayGenerated(root)).not.toEqual(expect.arrayContaining(owned));
        expect(owned.filter((file) => !existsSync(path.join(root, file)))).toEqual([]);
    });
});
