/**
 * `scripts/pairing/spec-identity.ts` — the cross-repo contract check.
 *
 * Two separate things are worth testing here, and only one of them is the comparison logic:
 *
 *  1. **The logic**, against fixtures on a temp directory. It has to work when the sibling
 *     checkout is absent, which is the state of every CI runner that has not checked it out and
 *     of every copy of this boilerplate cloned on its own — so it is driven against synthetic
 *     roots rather than the real neighbouring repo. A test that needed the sibling present would
 *     be the one thing that cannot run where the check matters most.
 *
 *  2. **The real pair**, when the sibling actually is beside this checkout. That case is
 *     conditional on purpose: it is the live assertion that the two repos agree today, and it is
 *     the only one that would notice a fork introduced by hand. Where the sibling is missing it
 *     reports as skipped rather than passing quietly, because a check that silently evaporates is
 *     worse than one that is visibly absent.
 *
 * The fixtures are built from `SHARED_FILES` rather than from a hardcoded list, so a file added
 * to the check is covered by every case below without touching this file — and, more to the
 * point, cannot be added *without* being covered.
 */
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
    SHARED_FILES,
    compareSharedFiles,
    formatSharedFileProblems,
    hashFile,
    sharedFileProblems,
    type RepoRole
} from '../../../../scripts/pairing/spec-identity';
import { expectWarning } from '@tests/expect-warning';
import { resolveFrontendPath } from '../../../../scripts/pairing/paired-frontend-path';

/** Builds a throwaway repo root holding the named files with the given contents. */
const makeRoot = (files: Record<string, string>): string => {
    const root = mkdtempSync(path.join(tmpdir(), 'spec-identity-'));
    for (const [name, contents] of Object.entries(files)) {
        mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
        writeFileSync(path.join(root, name), contents);
    }
    return root;
};

/**
 * Every shared file as one side spells it, with contents keyed by the pair's *index*.
 *
 * Indexed rather than named because the two sides do not agree on names: the seed identities live
 * at different paths, so contents keyed by path would differ between the repos and every pair
 * would read as forked. What must match is the bytes, not the filename.
 */
const sharedFiles = (role: RepoRole, suffix = ''): Record<string, string> =>
    Object.fromEntries(
        SHARED_FILES.map((shared, index) => [shared[role], `shared-${index} contents${suffix}`])
    );

/**
 * The three contract files, as named constants, spelled the way THIS repo spells them.
 *
 * Declared rather than written inline because a filename is not an identifier: `'openapi.yaml'` as
 * a literal object key trips the naming-convention lint rule in every fixture, while a computed
 * key built from a variable does not. `sharedFilesWith` and `withoutFile` exist for the same
 * reason — they are the only two shapes a fixture needs.
 *
 * Only two of them are same-path: the async contract is `asyncapi.public.yaml` here and
 * `asyncapi.yaml` in the frontend, so it can key a fixture on THIS side only. Fixtures that need
 * to write the sibling's copy use `CROSS_PATH` instead.
 */
const OPENAPI = 'openapi.yaml';

/** The public async contract file name. */
const ASYNCAPI = 'asyncapi.public.yaml';

/** Kept identical by convention, deliberately NOT shared — the negative case below. */
const CONVENIENCE = 'shared/contracts/spectral.yaml';

/** `sharedFiles(role)` with one entry replaced. */
const sharedFilesWith = (
    role: RepoRole,
    file: string,
    contents: string
): Record<string, string> => ({ ...sharedFiles(role), [file]: contents });

/** `sharedFiles(role)` with one entry removed. */
const withoutFile = (role: RepoRole, file: string): Record<string, string> => {
    const files = sharedFiles(role);
    delete files[file];
    return files;
};

/** The role of the repo under test. */
const HERE: RepoRole = 'backend';

/** The role of its paired repo. */
const THERE: RepoRole = 'frontend';

/** A pair whose paths differ between the repos — the case a same-path check could not express. */
const CROSS_PATH = SHARED_FILES.find(({ backend, frontend }) => backend !== frontend)!;

/** Temp roots the cases created, removed after each case. */
const roots: string[] = [];

/** Writes the given files to a fresh temp root and returns it. */
const root = (files: Record<string, string>) => {
    const created = makeRoot(files);
    roots.push(created);
    return created;
};

afterAll(() => {
    for (const created of roots) rmSync(created, { recursive: true, force: true });
});

describe('SHARED_FILES', () => {
    it('covers both halves of the contract', () => {
        const backendPaths = new Set(SHARED_FILES.map(({ backend }) => backend));

        expect(backendPaths).toContain(OPENAPI);
        expect(backendPaths).toContain(ASYNCAPI);
        expect(backendPaths).toContain('shared/authorization-keys.generated.yaml');
        expect(backendPaths).toContain('shared/rules/frontend-links.generated.yaml');
        expect(backendPaths).toContain('shared/rules/cookies.generated.yaml');
        expect(backendPaths).toContain('scenarios/support/tls/webhook-sink-ca.pem');
        expect(backendPaths).toContain('scenarios/support/tls/webhook-sink-cert.pem');
        expect(backendPaths).toContain('scenarios/support/tls/webhook-sink-key.pem');
        /**
         * And nothing else. Eight files, all produced here, which is what makes a fork answerable
         * at all. (The demo dataset left the list with the frontend's MSW mocks: the demo profile
         * seeds from this repo's own fixtures, so there is no second copy left to compare.)
         */
        expect(backendPaths.size).toBe(8);
    });

    it('excludes anything either repo regenerates from a file already in the list', () => {
        /**
         * A generated output carries no fact the list does not compare already: the shared half of
         * the spec is compared, and so is the generator that reads it. Listing an output buys
         * nothing and costs a manual copy per contract change. It also needs no freshness check of
         * its own: the file is gitignored and never committed, regenerated by postinstall and the
         * pre-commit hook before anything else runs — and the two outputs legitimately differ
         * anyway, this repo's carrying the queue payloads the frontend's does not.
         */
        const backendPaths = new Set(SHARED_FILES.map(({ backend }) => backend));

        expect(backendPaths).not.toContain('src/types/asyncapi.generated.ts');
    });

    it('holds at least one pair whose paths differ between the repos', () => {
        /**
         * Guards the reason the list is pairs at all: if this ever became empty, the structure
         * could quietly collapse back to single names, and the async contract's cross-path pair
         * (`asyncapi.public.yaml` here, `asyncapi.yaml` there) would go unrepresentable.
         */
        expect(CROSS_PATH).toBeDefined();
        expect(CROSS_PATH.backend).not.toBe(CROSS_PATH.frontend);
    });

    it('lists no file twice on either side', () => {
        const backendPaths = SHARED_FILES.map(({ backend }) => backend);
        const frontendPaths = SHARED_FILES.map(({ frontend }) => frontend);

        expect(new Set(backendPaths).size).toBe(backendPaths.length);
        expect(new Set(frontendPaths).size).toBe(frontendPaths.length);
    });
});

describe('compareSharedFiles', () => {
    it('reports every shared file as matching when the two copies are identical', () => {
        /**
         * Note the two roots are built with DIFFERENT path sets — backend spelling here, frontend
         * spelling there — which is the whole point of the pair structure.
         */
        const here = root(sharedFiles(HERE));
        const there = root(sharedFiles(THERE));

        const comparisons = compareSharedFiles(there, here, HERE);

        expect(comparisons).toHaveLength(SHARED_FILES.length);
        expect(comparisons.every(({ status }) => status === 'match')).toBe(true);
        expect(sharedFileProblems(comparisons)).toEqual([]);
    });

    it('matches a cross-path pair across its two different names', () => {
        // `asyncapi.public.yaml` here, `asyncapi.yaml` there.
        const here = root(sharedFiles(HERE));
        const there = root(sharedFiles(THERE));

        const comparison = compareSharedFiles(there, here, HERE).find(
            ({ file }) => file === CROSS_PATH.backend
        );

        expect(comparison?.status).toBe('match');
        expect(comparison?.siblingFile).toBe(CROSS_PATH.frontend);
    });

    it('reports a cross-path pair as forked when only one side changed', () => {
        /**
         * The bug these pairs exist to catch: a contract or a seed fixture edited in one repo only.
         * Both suites stay green — each is consistent with its own copy — and only this notices.
         */
        const here = root(sharedFiles(HERE));
        const there = root({
            ...sharedFiles(THERE),
            [CROSS_PATH.frontend]: 'edited on one side only'
        });

        const drifted = compareSharedFiles(there, here, HERE).filter(
            ({ status }) => status === 'drift'
        );

        expect(drifted.map(({ file }) => file)).toEqual([CROSS_PATH.backend]);
    });

    it('reports a one-byte difference as a fork', () => {
        // The whole point: a spec that still parses, still lints, and no longer agrees.
        const here = root(sharedFiles(HERE));
        const there = root(sharedFilesWith(THERE, OPENAPI, 'shared-0 contents '));

        const drifted = compareSharedFiles(there, here, HERE).filter(
            ({ status }) => status === 'drift'
        );

        expect(drifted.map(({ file }) => file)).toEqual([OPENAPI]);
        expect(drifted[0]?.ours).not.toBe(drifted[0]?.theirs);
    });

    it('says nothing about a file the two repos merely keep identical', () => {
        /**
         * The Spectral ruleset was on the list once, as a hand-maintained mirror. It is convenience, not
         * necessity: two repos linting under rulesets that have drifted apart break nothing
         * silently — one job is simply stricter, and it says so. A gate that cannot resolve what it
         * reports is a gate people learn to skip, so the membership rule is now "produced here,
         * copied there", and this is the case that holds the line.
         */
        const here = root({ ...sharedFiles(HERE), [CONVENIENCE]: 'one ruleset' });
        const there = root({ ...sharedFiles(THERE), [CONVENIENCE]: 'a different ruleset' });

        expect(sharedFileProblems(compareSharedFiles(there, here, HERE))).toEqual([]);
    });

    it('distinguishes a missing sibling checkout from a forked contract', () => {
        /**
         * Every file `missing-there` is what an unchecked-out sibling looks like, and it wants a
         * different message from "your specs disagree". Reported, never thrown.
         */
        const here = root(sharedFiles(HERE));
        const there = root({});

        const comparisons = compareSharedFiles(there, here, HERE);

        expect(comparisons.every(({ status }) => status === 'missing-there')).toBe(true);
        expect(comparisons.every(({ theirs }) => theirs === undefined)).toBe(true);
    });

    it('reports a file deleted on this side', () => {
        const here = root(withoutFile(HERE, OPENAPI));
        const there = root(sharedFiles(THERE));

        const comparisons = compareSharedFiles(there, here, HERE);

        expect(comparisons.find(({ file }) => file === OPENAPI)?.status).toBe('missing-here');
    });

    it('does not throw when neither side has anything', () => {
        expect(() => compareSharedFiles(root({}), root({}), HERE)).not.toThrow();
    });
});

describe('hashFile', () => {
    it('gives identical contents the same digest and different contents a different one', () => {
        const a = root({ [OPENAPI]: 'same' });
        const b = root({ [OPENAPI]: 'same' });
        const c = root({ [OPENAPI]: 'other' });

        expect(hashFile(path.join(a, OPENAPI))).toBe(hashFile(path.join(b, OPENAPI)));
        expect(hashFile(path.join(a, OPENAPI))).not.toBe(hashFile(path.join(c, OPENAPI)));
    });
});

describe('formatSharedFileProblems', () => {
    it('says nothing when there is nothing wrong', () => {
        const here = root(sharedFiles(HERE));
        const there = root(sharedFiles(THERE));

        expect(formatSharedFileProblems(compareSharedFiles(there, here, HERE), there)).toBe('');
    });

    it('names the forked file and both digests', () => {
        /**
         * A same-path pair, so one constant names the file in both roots. The cross-path case has
         * its own test below.
         */
        const here = root(sharedFiles(HERE));
        const there = root(sharedFilesWith(THERE, OPENAPI, 'forked'));

        const message = formatSharedFileProblems(compareSharedFiles(there, here, HERE), there);

        expect(message).toContain(OPENAPI);
        expect(message).toContain('FORKED');
        // Both digests, so the message can be pasted into an issue and mean something later.
        expect(message).toContain(hashFile(path.join(here, OPENAPI)));
        expect(message).toContain(hashFile(path.join(there, OPENAPI)));
    });

    it('names both paths when a cross-path pair forks', () => {
        /**
         * "asyncapi.yaml is forked" would send the reader to one of two files with no way to
         * tell which repo the other one is in.
         */
        const here = root(sharedFiles(HERE));
        const there = root({ ...sharedFiles(THERE), [CROSS_PATH.frontend]: 'forked' });

        const message = formatSharedFileProblems(compareSharedFiles(there, here, HERE), there);

        expect(message).toContain(CROSS_PATH.backend);
        expect(message).toContain(CROSS_PATH.frontend);
    });

    it('tells the reader what to do about it', () => {
        const here = root(sharedFiles(HERE));
        const there = root(sharedFilesWith(THERE, OPENAPI, 'forked'));
        const message = formatSharedFileProblems(compareSharedFiles(there, here, HERE), there);

        expect(message).toContain('npm run gen:api');
        /**
         * Four of the eight are assembled from per-module fragments in the backend, so "copy
         * whichever side is right" is the wrong instruction for them: the fix is to re-bundle
         * there and copy the result. A message that omitted that invites a hand-edit the next
         * `contracts:bundle` silently reverts.
         */
        expect(message).toContain('npm run contracts:bundle');
    });
});

/**
 * The live pair.
 *
 * Conditional on the sibling being checked out, because a clone with only this repo is a normal
 * way to work — but NOT silently. A `describe.skip` reads as green, and the one guard that would
 * have caught a forked contract is exactly the guard nobody notices going missing.
 *
 * So the absence is asserted rather than assumed: it says so out loud, and it FAILS wherever
 * someone pointed `FRONTEND_PATH` at a checkout that is not there — having named the path is the
 * claim that the check can run.
 *
 * It does not fail on `CI` alone. The pipeline's cross-repo guard is the `spec-identity` job, which
 * checks the sibling out itself, passes `FRONTEND_PATH`, runs the spec-identity CLI and
 * fails with "Could not check out the paired frontend" when the sibling is unreachable. That job is
 * this question's one home; asserting it a second time from a job that clones one repo only made
 * `test-unit` fail for something it was never given the means to check.
 */
const siblingRoot = resolveFrontendPath();

/** Whether the paired repo is checked out next to this one. */
const siblingPresent = existsSync(siblingRoot);

/** Whether someone named a checkout, and so expects these cases to actually run. */
const siblingExpected = Boolean(process.env.FRONTEND_PATH?.trim());

describe(`the paired frontend at ${siblingRoot}`, () => {
    it('is checked out, or this suite is knowingly incomplete', () => {
        if (siblingPresent) return;

        const message = `Shared-contract checks skipped: no sibling repo at ${siblingRoot}.`;
        if (!siblingExpected) {
            // The fail-on-warning guard fails a case that warns unannounced; this one warns on purpose.
            expectWarning(/Shared-contract checks skipped/);
            // eslint-disable-next-line no-console -- the skip warning must reach a terminal that has no logger configured
            console.warn(`⚠️  ${message}`);
        }
        expect(siblingExpected ? message : '').toBe('');
    });

    (siblingPresent ? it : it.skip)('carries byte-identical copies of every shared file', () => {
        const comparisons = compareSharedFiles(siblingRoot);

        // eslint-disable-next-line jest/no-standalone-expect -- `(cond ? it : it.skip)` is a test the rule cannot see; the expect is inside it
        expect(formatSharedFileProblems(comparisons, siblingRoot)).toBe('');
    });
});
