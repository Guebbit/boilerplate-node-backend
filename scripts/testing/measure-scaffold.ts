#!/usr/bin/env tsx
/**
 * `npm run measure:scaffold`: does a freshly scaffolded module pass the repo's own gate?
 *
 * Copies the checkout to a scratch directory, runs `scaffold:module` there, then runs what a
 * developer would run next and reports each result. Report-only: it takes minutes, so it is not in
 * the commit gate. Run it after changing anything under `scripts/scaffold/`, or a shared file the
 * scaffolder touches (the roles YAML, the conformance fixture).
 *
 * The unit tests under `tests/unit/scripts/scaffold/` cover the pure half. This covers what only a
 * whole checkout can: the generated code compiles and lints, its own tests pass, no other
 * cross-cutting rule objects, and the docs build.
 *
 * @see docs/build/module-scaffolder.md#how-it-is-checked
 */

import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { assembleScratchCopy, runIn } from './scratch-copy';
import { REPO_ROOT } from '../modules-on-disk';

/** Under the OS temp directory: `fs.cpSync` refuses a destination inside its own source. */
const SCRATCH = path.join(os.tmpdir(), 'scaffold-measure');

/** The module scaffolded in the copy: a hyphenated plural exercises every casing. */
const PROBE = 'measure-probes';

/** A second module with the other switches, so the `--no-audit` templates compile too. */
const QUIET = 'quiet-things';

/** Both scaffolded folders, for the checks that name paths. */
const FOLDERS = [PROBE, QUIET].map((name) => `src/modules/${name}`);

/**
 * The jest config's ignore list, which a `--testPathIgnorePatterns` on the command line replaces.
 * The cast names the one key read from that plain CommonJS file.
 */
const { testPathIgnorePatterns } = createRequire(__filename)(
    path.join(REPO_ROOT, 'jest.config.js')
) as {
    testPathIgnorePatterns: readonly string[];
};

/** One command run against the scratch tree. */
interface Check {
    /** What the step is called in the output. */
    label: string;
    /** The program to run. */
    command: string;
    /** Its arguments. */
    args: readonly string[];
    /** True when a NON-zero exit is the passing answer (the idempotent refusal). */
    expectFailure?: boolean;
}

/** The scaffold itself, then the checks a developer runs next, then the refusal on a repeat. */
const CHECKS: readonly Check[] = [
    {
        label: 'scaffold:module',
        command: 'npx',
        args: ['tsx', 'scripts/scaffold/scaffold-module.ts', PROBE]
    },
    {
        label: 'scaffold:module --no-audit --tier shop',
        command: 'npx',
        args: [
            'tsx',
            'scripts/scaffold/scaffold-module.ts',
            QUIET,
            '--no-audit',
            '--tier',
            'shop',
            '--entity',
            'QuietThing'
        ]
    },
    { label: 'ts-check', command: 'npm', args: ['run', 'ts-check'] },
    {
        label: 'lint (module, scripts, tests)',
        command: 'npx',
        args: ['eslint', '--max-warnings', '0', ...FOLDERS, 'tests/cross-cutting']
    },
    {
        label: 'prettier',
        command: 'npx',
        args: [
            'prettier',
            '--check',
            ...FOLDERS,
            `docs/modules/${PROBE}.md`,
            `docs/modules/${QUIET}.md`
        ]
    },
    { label: "the modules' own tests", command: 'npx', args: ['jest', ...FOLDERS] },
    {
        label: 'module graph is current',
        command: 'npx',
        args: ['tsx', 'scripts/docs/generate-module-graph.ts', '--check']
    },
    // That test keeps hand-written lists and asks a person to decide for each new route, so a
    // generated module fails it on purpose. It is on the tiers that have personal tokens.
    {
        label: 'test:cross-cutting',
        command: 'npm',
        args: [
            'run',
            'test:cross-cutting',
            '--',
            ...[...testPathIgnorePatterns, 'what-a-personal-token-reaches'].map(
                (pattern) => `--testPathIgnorePatterns=${pattern}`
            )
        ]
    },
    { label: 'docs:build', command: 'npm', args: ['run', 'docs:build'] },
    {
        label: 'a second scaffold is refused',
        command: 'npx',
        args: ['tsx', 'scripts/scaffold/scaffold-module.ts', PROBE, '--no-regenerate'],
        expectFailure: true
    }
];

/**
 * Run one check.
 * @param check - what to run
 * @returns whether it gave the answer it should
 */
const run = (check: Check): boolean => {
    console.info(`\n[scaffold-measure] ${check.label}`);
    return runIn(SCRATCH, check.command, check.args) !== (check.expectFailure ?? false);
};

// Copy the repo to a scratch directory; every check runs there, never in this checkout.
assembleScratchCopy(REPO_ROOT, SCRATCH);

/** Each check with whether it gave the answer it should. */
const results = CHECKS.map((check) => ({ check, passed: run(check) }));

// The summary: a header, then one PASS/FAIL line per check.
console.info('\n[scaffold-measure] summary — report-only, not a merge gate:');

for (const { check, passed } of results)
    console.info(`  ${passed ? 'PASS' : 'FAIL'}  ${check.label}`);

/** Whether every check gave the answer it should. */
const allPassed = results.every((result) => result.passed);

// The verdict line; the exit code below carries the same answer.
console.info(
    allPassed
        ? '\n[scaffold-measure] a scaffolded module passes these checks untouched.'
        : '\n[scaffold-measure] see the failing command(s) above.'
);
// `exitCode`, not `exit()`: lets pending output flush. CI runs this report-only, never as a gate.
process.exitCode = allPassed ? 0 : 1;
