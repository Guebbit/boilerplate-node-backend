/**
 * `scripts/pairing/audit-twin.ts`: the audit rules and the tripwire are the same in both repos.
 * Driven against two temp roots, so it needs no sibling checkout.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
    AUDIT_TWIN_FILES,
    PER_REPO_MARKER,
    compareAuditTwin,
    formatAuditTwinProblems
} from '../../../../scripts/pairing/audit-twin';

/** The two throwaway repo roots of a case. */
let roots: string[] = [];

/**
 * Builds a root holding every twin file, with some overrides.
 *
 * @param overrides - file → content, replacing the default content
 * @returns the absolute path of the new root
 */
const makeRoot = (overrides: Record<string, string | null> = {}): string => {
    const root = mkdtempSync(path.join(tmpdir(), 'audit-twin-'));
    roots.push(root);
    for (const file of AUDIT_TWIN_FILES) {
        const content = file in overrides ? overrides[file] : `# ${file}\n- a rule\n`;
        if (content === null) continue;
        mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        writeFileSync(path.join(root, file), content);
    }
    return root;
};

afterEach(() => {
    for (const root of roots) rmSync(root, { recursive: true, force: true });
    roots = [];
});

describe('compareAuditTwin', () => {
    it('finds nothing when both repos hold the same files', () => {
        expect(compareAuditTwin(makeRoot(), makeRoot())).toEqual([]);
    });

    it('names a RULES.md that differs', () => {
        const problems = compareAuditTwin(
            makeRoot({ 'scripts/audit/RULES.md': 'one\n' }),
            makeRoot({ 'scripts/audit/RULES.md': 'two\n' })
        );
        expect(problems).toEqual([{ file: 'scripts/audit/RULES.md', status: 'drift' }]);
    });

    it('names a check-clean.ts that differs', () => {
        const problems = compareAuditTwin(
            makeRoot({ 'scripts/audit/check-clean.ts': 'a\n' }),
            makeRoot({ 'scripts/audit/check-clean.ts': 'b\n' })
        );
        expect(problems).toEqual([{ file: 'scripts/audit/check-clean.ts', status: 'drift' }]);
    });

    it('ignores a RULES.md line that carries the per-repo marker', () => {
        const problems = compareAuditTwin(
            makeRoot({ 'scripts/audit/RULES.md': `- Folder: tmp ${PER_REPO_MARKER}\n- same\n` }),
            makeRoot({ 'scripts/audit/RULES.md': `- Folder: reports ${PER_REPO_MARKER}\n- same\n` })
        );
        expect(problems).toEqual([]);
    });

    it('reports a file absent on either side', () => {
        const absent = { 'scripts/audit/check-clean.ts': null };
        // the first argument is the sibling, the second this repo
        expect(compareAuditTwin(makeRoot(absent), makeRoot())).toEqual([
            { file: 'scripts/audit/check-clean.ts', status: 'missing-there' }
        ]);
        expect(compareAuditTwin(makeRoot(), makeRoot(absent))).toEqual([
            { file: 'scripts/audit/check-clean.ts', status: 'missing-here' }
        ]);
    });
});

describe('formatAuditTwinProblems', () => {
    it('is empty when there is nothing wrong', () => {
        expect(formatAuditTwinProblems([], '/x')).toBe('');
    });

    it('names each file and its status', () => {
        const message = formatAuditTwinProblems(
            [{ file: 'scripts/audit/RULES.md', status: 'drift' }],
            '/x'
        );
        expect(message).toContain('scripts/audit/RULES.md: drift');
    });
});
