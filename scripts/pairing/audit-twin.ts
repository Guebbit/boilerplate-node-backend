/**
 * The audit twin check: `scripts/audit/RULES.md`, `scripts/audit/check-clean.ts` and the workflow
 * parse step are the same in both repos, so one changed on one side cannot silently fork.
 *
 * Own file, not a `SHARED_FILES` entry: that list holds what this repo PRODUCES and copies across,
 * and these two are authored on either side. RULES.md is compared without the lines marked
 * `<!-- per-repo -->` (the report root, the mutation commands): those are the only places the
 * repos may differ.
 *
 * The frontend carries a byte-identical copy of this file.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** The audit files both repos keep the same. */
export const AUDIT_TWIN_FILES = [
    'scripts/audit/RULES.md',
    'scripts/audit/check-clean.ts',
    'scripts/ci/check-workflows.mts'
] as const;

/** The marker that takes a line of RULES.md out of the comparison. */
export const PER_REPO_MARKER = '<!-- per-repo -->';

/** What comparing one twin file found. */
export interface AuditTwinProblem {
    /** The path, the same in both repos. */
    file: string;
    /** Which copy is absent, or both exist and the compared text differs. */
    status: 'drift' | 'missing-here' | 'missing-there';
}

/**
 * The text two copies are compared on: the whole file, minus the per-repo lines of a Markdown one.
 *
 * @param text - the file's content
 * @returns the text to compare
 */
export const comparableText = (text: string): string =>
    text
        .split('\n')
        .filter((line) => !line.includes(PER_REPO_MARKER))
        .join('\n');

/**
 * Compares every audit twin file against the sibling checkout.
 *
 * @param siblingRoot - absolute path of the other repo's checkout
 * @param here - absolute path of this repo's root
 * @returns one entry per file that is not identical; empty when the pair agrees
 */
export const compareAuditTwin = (
    siblingRoot: string,
    here: string = process.cwd()
): AuditTwinProblem[] =>
    AUDIT_TWIN_FILES.flatMap((file): AuditTwinProblem[] => {
        const ours = path.join(here, file);
        const theirs = path.join(siblingRoot, file);
        if (!existsSync(ours)) return [{ file, status: 'missing-here' }];
        if (!existsSync(theirs)) return [{ file, status: 'missing-there' }];
        const same =
            comparableText(readFileSync(ours, 'utf8')) ===
            comparableText(readFileSync(theirs, 'utf8'));
        return same ? [] : [{ file, status: 'drift' }];
    });

/**
 * The failure message for the problems, empty when there are none.
 *
 * @param problems - the result of {@link compareAuditTwin}
 * @param siblingRoot - the sibling checkout, named in the message
 * @returns the message a human needs, or an empty string
 */
export const formatAuditTwinProblems = (
    problems: AuditTwinProblem[],
    siblingRoot: string
): string =>
    problems.length === 0
        ? ''
        : `Audit twin mismatch against ${siblingRoot}:\n` +
          problems.map(({ file, status }) => `  ${file}: ${status}`).join('\n') +
          `\n\n  RULES.md and check-clean.ts are the same in both repos. Make the change in both;\n` +
          `  a line that may differ carries the ${PER_REPO_MARKER} marker.`;
