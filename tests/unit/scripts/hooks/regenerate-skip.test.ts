/**
 * `scripts/regenerate-artifacts.ts --check` under `SKIP_REGENERATE_CHECK=1`: the pre-commit hook's
 * way of not rebuilding what it just rebuilt.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';

/** The repo root: the script under test lives here. */
const root = path.resolve(__dirname, '../../../..');

describe('regenerate --check with SKIP_REGENERATE_CHECK=1', () => {
    it('exits 0 at once and says it skipped', () => {
        const result = spawnSync('npx', ['tsx', 'scripts/regenerate-artifacts.ts', '--check'], {
            cwd: root,
            encoding: 'utf8',
            env: { ...process.env, SKIP_REGENERATE_CHECK: '1' }
        });

        expect(result.status).toBe(0);
        expect(result.stdout).toContain('--check skipped');
        expect(result.stdout).not.toContain('1/');
    });
});
