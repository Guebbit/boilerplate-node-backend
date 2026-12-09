/**
 * `scripts/audit/check-clean.ts` — the tripwire that tells an audit run whether it wrote outside
 * its report folder. Each case builds a real temp git repo, so the git views are the real ones.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { diffSnapshots, snapshotFile, snapshotRepo } from '../../../../scripts/audit/check-clean';
import { gitEnvironment } from '../../../../scripts/git-base';

/** The run folder, relative to the repo root. */
const RUN = 'tmp/reports/audit-2026-01-01-0000/spec-drift';

/** A fresh repo with one commit, and `tmp/` plus the generated outputs ignored like the real one. */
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
 * Writes a file in the temp repo, creating its folder.
 *
 * @param file - repo-relative path
 * @param text - the content
 */
const write = (file: string, text = 'x'): void => {
    mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
    writeFileSync(path.join(repo, file), text);
};

/**
 * What the tripwire would report if `change` ran between the two snapshots.
 *
 * @param change - the write under test
 * @returns the reported rows
 */
const reportAfter = (change: () => void): string[] => {
    const before = snapshotRepo(repo);
    change();
    return diffSnapshots(before, snapshotRepo(repo), RUN);
};

beforeEach(() => {
    repo = mkdtempSync(path.join(tmpdir(), 'tripwire-'));
    git('init', '-q', '-b', 'main');
    write('.gitignore', 'tmp/\nopenapi.yaml\n*.generated.ts\nnode_modules/\n');
    write('a.txt');
    git('add', '.');
    git('commit', '-q', '-m', 'init');
});

afterEach(() => {
    rmSync(repo, { recursive: true, force: true });
});

describe('check-clean', () => {
    it('reports nothing when nothing changed', () => {
        expect(reportAfter(() => undefined)).toEqual([]);
    });

    it('does not flag a file written inside the run folder', () => {
        expect(reportAfter(() => write(`${RUN}/orders.findings.md`))).toEqual([]);
    });

    it('flags a file touched outside the run folder', () => {
        const rows = reportAfter(() => write('a.txt', 'changed'));
        expect(rows.join('\n')).toContain('a.txt');
    });

    it('flags a new untracked file', () => {
        expect(reportAfter(() => write('new.txt')).join('\n')).toContain('new.txt');
    });

    it('flags a new branch', () => {
        expect(reportAfter(() => git('branch', 'sneaky')).join('\n')).toContain(
            'refs/heads/sneaky'
        );
    });

    it('flags a new commit', () => {
        const rows = reportAfter(() => {
            write('b.txt');
            git('add', 'b.txt');
            git('commit', '-q', '-m', 'second');
        });
        expect(rows.some((row) => row.startsWith('+ head:'))).toBe(true);
    });

    it('flags a stash', () => {
        const rows = reportAfter(() => {
            write('a.txt', 'dirty');
            git('stash');
        });
        expect(rows.some((row) => row.startsWith('+ stash:'))).toBe(true);
    });

    it('flags a rewritten gitignored generated output', () => {
        write('openapi.yaml', 'v1');
        const rows = reportAfter(() => write('openapi.yaml', 'v2'));
        expect(rows.join('\n')).toContain('openapi.yaml');
    });

    it('flags a rewritten gitignored *.generated.ts under src', () => {
        write('src/app/x.generated.ts', 'v1');
        const rows = reportAfter(() => write('src/app/x.generated.ts', 'v2'));
        expect(rows.join('\n')).toContain('src/app/x.generated.ts');
    });

    it('flags a second edit to a tracked file that was already dirty', () => {
        write('a.txt', 'first edit');
        const rows = reportAfter(() => write('a.txt', 'second edit'));
        expect(rows.join('\n')).toContain('a.txt');
    });

    it('flags a second edit to an untracked file', () => {
        write('new.txt', 'one');
        const rows = reportAfter(() => write('new.txt', 'two'));
        expect(rows.join('\n')).toContain('new.txt');
    });

    it('flags a change to another run folder in the report root', () => {
        write('tmp/reports/audit-2025-12-31-0000/spec-drift/old.md', 'v1');
        const rows = reportAfter(() =>
            write('tmp/reports/audit-2025-12-31-0000/spec-drift/old.md', 'v2')
        );
        expect(rows.join('\n')).toContain('audit-2025-12-31-0000');
    });

    it('does not look inside other ignored folders', () => {
        write('node_modules/pkg/index.js', 'v1');
        expect(reportAfter(() => write('node_modules/pkg/index.js', 'v2'))).toEqual([]);
    });

    it('keeps the snapshots of two repos with the same directory name apart', () => {
        expect(snapshotFile('run', '/be/slot-4')).not.toBe(snapshotFile('run', '/fe/slot-4'));
    });
});
