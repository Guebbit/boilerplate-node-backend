#!/usr/bin/env tsx
/**
 * CLI for the cross-repo contract check — `npm run check:pairing`.
 *
 * Wired into `ci.yml` (which checks the sibling out first and passes `FRONTEND_PATH`) and into
 * `npm run complete`. The frontend runs the mirror image of it, against `BACKEND_PATH`.
 *
 * Exit codes are the interface:
 *   0  identical — or the sibling is absent and this is a developer's machine
 *   1  the contracts have forked, or a shared file is missing on one side
 *   2  the sibling checkout could not be found and we are somewhere that should have one
 *
 * `2` is separate from `1` because it is an environment problem, not a contract problem. A missing
 * sibling is lenient locally and fatal under `CI` — the one place leniency could hide a real fork.
 *
 * @see docs/build/pairing-and-ports.md#keeping-the-pair-in-step
 */
import { existsSync } from 'node:fs';
import { compareAuditTwin, formatAuditTwinProblems } from './audit-twin';
import { DEFAULT_FRONTEND_PATH, resolveFrontendPath } from './paired-frontend-path';
import {
    compareSharedFiles,
    formatSharedFileProblems,
    SHARED_FILES,
    THIS_REPO
} from './spec-identity';

/** The frontend checkout to compare against: the shell's `FRONTEND_PATH`, `.env`'s, or the default. */
const siblingRoot = resolveFrontendPath();

// No frontend checkout: skip (exit 0) on a developer machine, fail (exit 2) under CI.
if (!existsSync(siblingRoot)) {
    const message =
        `\n[spec-identity] No checkout found at ${siblingRoot}.\n` +
        `  This check compares ${SHARED_FILES.length} shared files against the paired frontend.\n` +
        `  Clone it beside this repo as ${DEFAULT_FRONTEND_PATH}, or set FRONTEND_PATH in .env.\n`;

    if (process.env.CI) {
        console.error(
            `${message}  CI is set, so this is a misconfigured workflow rather than a\n` +
                `  half-cloned pair: ci.yml checks the sibling out itself and passes FRONTEND_PATH.\n`
        );
        process.exit(2);
    }

    console.warn(`${message}  SKIPPED — the shared contract files were not compared.\n`);
    process.exit(0);
}

/** One verdict per shared file: identical, forked, or missing on a side. */
const comparisons = compareSharedFiles(siblingRoot);

/** The human-readable report of every non-identical file, or empty when the pair agrees. */
const problems = formatSharedFileProblems(comparisons, siblingRoot);

// Any drift fails the check.
if (problems) {
    console.error(`\n[spec-identity] ${problems}\n`);
    process.exit(1);
}

/** The audit twin files (RULES.md, check-clean.ts), compared in the same run. */
const twinProblems = formatAuditTwinProblems(compareAuditTwin(siblingRoot), siblingRoot);

if (twinProblems) {
    console.error(`\n[spec-identity] ${twinProblems}\n`);
    process.exit(1);
}

// Everything matched.
console.log(
    `[spec-identity] ${SHARED_FILES.length} shared files and the audit twin files identical to ${siblingRoot} (as ${THIS_REPO}).`
);
