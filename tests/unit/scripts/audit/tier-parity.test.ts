/**
 * `scripts/audit/tier-parity/tier-parity.ts`: the tier branches of a real temp git repo, compared
 * outside `src/modules/`, minus the counted prefixes and the allow-list.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
    formatReport,
    loadConfig,
    tierParity,
    type TierParityConfig
} from '../../../../scripts/audit/tier-parity/tier-parity';
import { gitEnvironment } from '../../../../scripts/git-base';

/** The throwaway repo of a case. */
let repo = '';

/**
 * Runs git in the temp repo.
 *
 * @param args - the `git` arguments
 */
const git = (...args: string[]): void => {
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], {
        cwd: repo,
        env: gitEnvironment(),
        stdio: 'ignore'
    });
};

/**
 * Writes files and commits them on the current branch.
 *
 * @param files - repo-relative path → content
 */
const commit = (files: Record<string, string>): void => {
    for (const [file, text] of Object.entries(files)) {
        mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
        writeFileSync(path.join(repo, file), text);
    }
    git('add', '.');
    git('commit', '-q', '-m', 'c');
};

/** Two tiers; the config of a case is this plus its own entries. */
const BASE: TierParityConfig = {
    tiers: [
        { name: 'empty', ref: 'empty' },
        { name: 'core', ref: 'core' }
    ],
    counted: ['notes/'],
    allowed: []
};

beforeEach(() => {
    repo = mkdtempSync(path.join(tmpdir(), 'tier-parity-'));
    git('init', '-q', '-b', 'empty');
    commit({ 'src/kernel/a.ts': 'a', 'src/modules/notes/n.ts': 'n', 'notes/x.md': 'x' });
    git('checkout', '-q', '-b', 'core');
});

afterEach(() => {
    rmSync(repo, { recursive: true, force: true });
});

describe('tierParity', () => {
    it('finds nothing when only a module differs', () => {
        commit({ 'src/modules/notes/n.ts': 'changed' });
        const [report] = tierParity(repo, BASE);
        expect(report?.unexplained).toEqual([]);
    });

    it('lists a shared file that differs', () => {
        commit({ 'src/kernel/a.ts': 'changed' });
        const [report] = tierParity(repo, BASE);
        expect(report?.unexplained).toEqual(['src/kernel/a.ts']);
    });

    it('lists a file only one tier has', () => {
        commit({ 'src/kernel/new.ts': 'n' });
        const [report] = tierParity(repo, BASE);
        expect(report?.unexplained).toEqual(['src/kernel/new.ts']);
    });

    it('counts a file under a counted prefix without listing it', () => {
        commit({ 'notes/x.md': 'changed' });
        const [report] = tierParity(repo, BASE);
        expect(report).toMatchObject({ counted: 1, unexplained: [] });
    });

    it('explains a difference by an allow-list entry and keeps its reason', () => {
        commit({ 'src/kernel/a.ts': 'changed' });
        const [report] = tierParity(repo, {
            ...BASE,
            allowed: [{ between: ['empty', 'core'], path: 'src/kernel/', reason: 'why' }]
        });
        expect(report).toMatchObject({
            unexplained: [],
            allowed: [{ path: 'src/kernel/a.ts', reason: 'why' }]
        });
    });

    it('does not apply an entry written for another pair', () => {
        commit({ 'src/kernel/a.ts': 'changed' });
        const [report] = tierParity(repo, {
            ...BASE,
            allowed: [{ between: ['core', 'shop'], path: 'src/kernel/a.ts', reason: 'why' }]
        });
        expect(report?.unexplained).toEqual(['src/kernel/a.ts']);
    });

    it('names an allow-list entry that no difference needs any more', () => {
        const [report] = tierParity(repo, {
            ...BASE,
            allowed: [{ between: ['empty', 'core'], path: 'src/kernel/a.ts', reason: 'why' }]
        });
        expect(report?.staleEntries).toEqual(['src/kernel/a.ts']);
    });

    it('throws when a tier branch is missing', () => {
        expect(() =>
            tierParity(repo, { ...BASE, tiers: [...BASE.tiers, { name: 'shop', ref: 'nope' }] })
        ).toThrow();
    });
});

describe('formatReport', () => {
    it('prints each unexplained file under its pair', () => {
        commit({ 'src/kernel/a.ts': 'changed' });
        expect(formatReport(tierParity(repo, BASE))).toContain('## empty → core');
        expect(formatReport(tierParity(repo, BASE))).toContain('`src/kernel/a.ts`');
    });
});

describe('loadConfig', () => {
    it('accepts the repo config', () => {
        const config = loadConfig('scripts/audit/tier-parity/tier-parity.yaml');
        expect(config.tiers.length).toBeGreaterThanOrEqual(2);
        expect(config.allowed.every(({ reason }) => reason.length > 0)).toBe(true);
    });
});
