/**
 * The `@deprecated`, `as never` and `module.exports` bans of `eslint.config.ts`, checked LIVE
 * against the real flat config: `no-restricted-syntax` replaces, never merges, between blocks, so a
 * block that drops one from its list looks exactly like a clean run.
 *
 * Spawned as the real `eslint` binary, for the reason `self-barrel-import.test.ts` gives, against
 * one probe under `src/`, one under `scripts/` and one among the tests.
 */
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from '@tests/paths';

/** One of each refused thing, in this order. */
const SOURCE = [
    '/** @deprecated gone. */',
    'export const claimed: string = 2 as never;',
    '',
    '/** Shared. */',
    'module.exports = claimed;',
    ''
].join('\n');

/** A part of the `@deprecated` refusal's message. */
const DEPRECATED = expect.stringContaining('not deprecated');

/** A part of the `as never` refusal's message. */
const AS_NEVER = expect.stringContaining('`as never`');

/** A part of the `module.exports` refusal's message. */
const MODULE_EXPORTS = expect.stringContaining('`module.exports`');

/** Unique per run, so two runs never share a probe file. */
const RUN = randomUUID();

/** The probe under `src/`, relative to the repo root. */
const IN_SOURCE = `src/modules/notes/__refused-syntax-probe-${RUN}.ts`;

/** The probe under `scripts/`. */
const IN_SCRIPTS = `scripts/__refused-syntax-probe-${RUN}.ts`;

/** The probe among the tests. */
const IN_TESTS = `tests/unit/__refused-syntax-probe-${RUN}.ts`;

/** Every probe this file writes and removes. */
const PROBES = [IN_SOURCE, IN_SCRIPTS, IN_TESTS];

/** What each probe was refused for, by its path: one lint run for all three. */
let refusals: Map<string, string[]>;

/** Runs the real `eslint` CLI over the probes and keeps the two rules these bans report under. */
const lintProbes = (): Promise<Map<string, string[]>> =>
    new Promise((resolve, reject) => {
        execFile(
            path.join(REPO_ROOT, 'node_modules', '.bin', 'eslint'),
            ['--format', 'json', ...PROBES],
            { cwd: REPO_ROOT, encoding: 'utf8' },
            // A finding exits non-zero, which is the case under test.
            (_error, stdout) => {
                try {
                    const results = JSON.parse(stdout) as {
                        filePath: string;
                        messages: { ruleId: string | null; message: string }[];
                    }[];
                    resolve(
                        new Map(
                            results.map(({ filePath, messages }) => [
                                path.relative(REPO_ROOT, filePath),
                                messages
                                    .filter(
                                        ({ ruleId }) =>
                                            ruleId === 'no-restricted-syntax' ||
                                            ruleId === 'jsdoc/check-tag-names'
                                    )
                                    .map(({ message }) => message)
                            ])
                        )
                    );
                } catch (parseError) {
                    reject(
                        parseError instanceof Error ? parseError : new Error(String(parseError))
                    );
                }
            }
        );
    });

beforeAll(async () => {
    for (const probe of PROBES) writeFileSync(path.join(REPO_ROOT, probe), SOURCE);
    refusals = await lintProbes();
});

afterAll(() => {
    for (const probe of PROBES) rmSync(path.join(REPO_ROOT, probe), { force: true });
});

describe('refused syntax', () => {
    it.each([IN_SOURCE, IN_SCRIPTS])('refuses all three in %s', (probe) => {
        expect(refusals.get(probe)).toEqual([DEPRECATED, AS_NEVER, MODULE_EXPORTS]);
    });

    it('lets a test file cast to never, and refuses the other two', () => {
        expect(refusals.get(IN_TESTS)).toEqual([DEPRECATED, MODULE_EXPORTS]);
    });
});
