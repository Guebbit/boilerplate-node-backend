#!/usr/bin/env tsx
/**
 * Copy every backend-owned shared file into the paired frontend — `npm run sync:frontend`.
 *
 * Two files are produced here and held byte-identical over there, one of them named differently
 * on the other side. The list and the per-side paths both come from `SHARED_FILES`, so a file added
 * there is synced without touching this script.
 *
 * Every shared file is backend-owned, which is why this script may write at all: the frontend's
 * copy is an output, so a difference has one correct resolution. Files the two repos merely keep
 * identical for convenience are not on the list and are nobody's to overwrite.
 *
 * @see docs/build/pairing-and-ports.md#the-shared-file-list-and-what-earns-a-place-on-it
 */

import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { SHARED_FILES, hashFile, THIS_REPO } from './spec-identity';
import { resolveFrontendPath, DEFAULT_FRONTEND_PATH } from './paired-frontend-path';
import { writesIntoMainFromWorktree } from './linked-worktree';
import { hasFlag } from '../cli';

/** `--dry`: report what would be copied, and write nothing on either side. */
const dryRun = hasFlag('dry');

/** `--forced`: copy every shared file, even one that already hashes identical over there. */
const forcedRun = hasFlag('forced');

/**
 * Always on, except under `--dry`, which promises to write nothing — over there least of all.
 * See the regeneration step below for why this is not a flag and not conditional on a copy.
 */
const regenerate = !dryRun;

/**
 * Stops the run with a message on stderr and exit code 1.
 *
 * @param message - what went wrong, and what to do about it
 * @returns never — the process exits
 */
const fail = (message: string): never => {
    console.error(message);
    process.exit(1);
};

/* ── The sibling checkout ─────────────────────────────────────────────────────────────────────── */

/** Where the copy lands: the shell's `FRONTEND_PATH`, then `.env`'s, then the sibling default. */
const frontendRoot = resolveFrontendPath();

// No frontend checkout: nothing to copy into, so stop.
if (!existsSync(frontendRoot))
    fail(
        `[sync] No checkout found at ${frontendRoot}.\n` +
            `  Expected the frontend beside this repo (${DEFAULT_FRONTEND_PATH}), or FRONTEND_PATH set in .env.`
    );

/**
 * A linked worktree never writes into the frontend's MAIN checkout.
 *
 * Frontend main takes a contract only from backend main, right after the merge it mirrors.
 * A branch's contract landing there first leaves the two mains disagreeing, and other sessions
 * syncing on top of it. A lane syncs into its own paired frontend worktree instead.
 * `--dry` writes nothing, so it may still look.
 *
 * @see docs/build/pairing-and-ports.md#worktrees-sync-into-their-own-pair
 */
if (!dryRun && writesIntoMainFromWorktree(process.cwd(), frontendRoot))
    fail(
        `[sync] Refusing to write into ${frontendRoot}: it is the frontend's main checkout, and this\n` +
            `  is a linked worktree. Frontend main takes a contract only from backend main.\n` +
            `  Either point FRONTEND_PATH (in this worktree's .env, or the shell) at the paired\n` +
            `  frontend worktree, or sync from backend main once this branch has merged.`
    );

/* ── Never copy something this repo has not rebuilt ───────────────────────────────────────────── */

/**
 * The gates that prove every backend-owned file matches the sources it is built from.
 *
 * Run before a single byte moves, because the whole point of the copy is that the frontend receives
 * what this repo's sources say — not what was left on disk after someone edited a module and did
 * not re-bundle.
 */
const STALENESS_GATES = [
    { label: 'the contract bundles', argv: ['scripts/contracts/build-bundles.ts', '--check'] }
] as const;

// Run each gate before a byte moves; the first failure stops the sync.
for (const gate of STALENESS_GATES) {
    try {
        /**
         * Runs the gate as a child process; it throws on a non-zero exit.
         * stdio [stdin, stdout, stderr]: only stderr is kept, since it carries the gate's reason.
         * https://nodejs.org/api/child_process.html#child_processexecfilesyncfile-args-options
         */
        execFileSync('npx', ['tsx', ...gate.argv], { stdio: ['ignore', 'ignore', 'pipe'] });
    } catch (error) {
        // Node types a caught value as `unknown`; execFileSync's own error carries the piped stderr.
        const details = (error as { stderr?: Buffer }).stderr?.toString() ?? '';
        fail(
            `[sync] Refusing to copy: ${gate.label} do not match their sources.\n` +
                details.trimEnd() +
                `\n  Nothing was written. Rebuild first, then run this again.`
        );
    }
}

/* ── The copy ─────────────────────────────────────────────────────────────────────────────────── */

/** What happened to one shared file. */
interface Outcome {
    /** Its path on this side, as `SHARED_FILES` spells it. */
    from: string;
    /** Its path on the frontend side, as `SHARED_FILES` spells it. */
    to: string;
    /** `missing-here` is fatal below; the other three are reported. */
    state: 'copied' | 'already-identical' | 'would-copy' | 'missing-here';
}

/** Every shared file, copied unless it already matches (or `--dry` holds the write back). */
const outcomes: Outcome[] = SHARED_FILES.map((shared) => {
    const from = path.resolve(process.cwd(), shared[THIS_REPO]);
    const to = path.join(frontendRoot, shared.frontend);

    if (!existsSync(from))
        return { from: shared.backend, to: shared.frontend, state: 'missing-here' };

    if (!forcedRun && existsSync(to) && hashFile(from) === hashFile(to))
        return { from: shared.backend, to: shared.frontend, state: 'already-identical' };

    if (dryRun) return { from: shared.backend, to: shared.frontend, state: 'would-copy' };

    // A shared file may live in a directory the frontend has not created yet.
    mkdirSync(path.dirname(to), { recursive: true });
    copyFileSync(from, to);
    return { from: shared.backend, to: shared.frontend, state: 'copied' };
});

/* ── The report ───────────────────────────────────────────────────────────────────────────────── */

/**
 * The outcomes in one state.
 *
 * @param state - the state to keep
 * @returns the matching outcomes, in `SHARED_FILES` order
 */
const of = (state: Outcome['state']): Outcome[] => outcomes.filter((item) => item.state === state);

/**
 * Formats outcomes as indented `from -> to` pairs for the console.
 *
 * @param items - the outcomes to list
 * @returns one two-line entry per outcome
 */
const list = (items: Outcome[]): string =>
    items.map(({ from, to }) => `    ${from}\n      -> ${to}`).join('\n');

/** Declared shared, absent here: a broken build or a stale list, and fatal either way. */
const missing = of('missing-here');

// A declared-shared file that is absent here is fatal.
if (missing.length > 0)
    fail(
        `[sync] These are declared shared but do not exist here:\n${list(missing)}\n` +
            `  Either build them or remove them from SHARED_FILES.`
    );

/** What this run changed over there, or would have without `--dry`. */
const moved = [...of('copied'), ...of('would-copy')];

// Report what was (or would have been) copied.
console.info(
    moved.length === 0
        ? `[sync] Every backend-owned file already matches ${frontendRoot}.`
        : `[sync] ${dryRun ? 'Would copy' : 'Copied'} ${moved.length} file(s) to ${frontendRoot}:\n${list(moved)}`
);

/**
 * Both repos generate typed clients FROM the files just copied, and those outputs live only in
 * their own repo — so the frontend is not in sync until it has regenerated. Left undone, it ships a
 * client for the previous contract, which type-checks over there and announces nothing.
 *
 * UNCONDITIONAL, and deliberately not gated on `moved.length`. A copy is not the only thing that
 * leaves that client stale: switching which backend this pair points at lands a frontend whose
 * `openapi.yaml` already matches the new one byte-for-byte — nothing to copy — while its
 * `contracts/rest.generated/*` is still the client generated from the PREVIOUS backend's contract. Gated on
 * a copy, this step skipped and the run reported success over a client for another API. Running it
 * when nothing moved costs one no-op regeneration; skipping it when something has silently drifted
 * costs a suite that tests the wrong contract.
 *
 * Not a flag either, for the same reason it was gated wrong: an opt-in that the one script meant to
 * leave the two repos consistent has to be reminded to use is a gap waiting for the run that
 * forgets it.
 */
if (regenerate) {
    console.info(`\n[sync] Regenerating in ${frontendRoot} — npm run regenerate`);
    try {
        /**
         * Inherited stdio, deliberately: this is another repo's build talking, and summarising it
         * would hide the one thing a reader needs — which of ITS steps failed. `cwd` is the only
         * thing that makes this the frontend's npm rather than this repo's.
         */
        execFileSync('npm', ['run', 'regenerate'], { cwd: frontendRoot, stdio: 'inherit' });
    } catch {
        fail(
            `\n[sync] The files were copied, but ${frontendRoot} failed to regenerate.\n` +
                `  That repo's build, not this one's — check its dependencies are installed.\n` +
                `  The copy stands; finish by hand over there:\n` +
                `    cd ${frontendRoot}\n` +
                `    npm run regenerate\n` +
                `    npm run check:pairing`
        );
    }
} else
    console.info(
        `\n[sync] --dry: skipped \`npm run regenerate\` in ${frontendRoot}.\n` +
            `  A real run always does it, whether or not anything was copied.`
    );

/**
 * A copied file that still hashes differently means something rewrote it mid-run.
 *
 * Placed AFTER the regeneration step on purpose, so it covers that too: the frontend's `regenerate`
 * ends in `prettier:fix`, and a shared document reformatted by it would fork the two repos while
 * every check on this side still passed. Its `.prettierignore` excludes the REST contract for
 * exactly that reason — this is what would notice if that ever stopped being true.
 */
if (!dryRun)
    for (const shared of SHARED_FILES) {
        const from = path.resolve(process.cwd(), shared[THIS_REPO]);
        const to = path.join(frontendRoot, shared.frontend);
        if (readFileSync(from).equals(readFileSync(to))) continue;
        fail(
            `[sync] ${shared.frontend} still differs after copying.\n` +
                `  Nothing but the regeneration ran in between — check that repo's` +
                ` .prettierignore still excludes it.`
        );
    }
