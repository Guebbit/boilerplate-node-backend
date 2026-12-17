#!/usr/bin/env tsx
/**
 * Rebuild every generated artifact: `npm run regenerate`.
 *
 * Writes:    mostly gitignored (`api.generated/`, every `*.generated.ts`, the three bundles). The committed
 *            exceptions are the shared-rules schemas, the authorization keys, the two Prometheus alert
 *            files, the crontab and the docs tables the doc steps rewrite.
 * `--check`: verifies instead of writing; the first half of `npm run check:contracts`.
 * `--install`: the steps flagged `install` only, never the paired-repo hand-over; what `postinstall`
 *            runs, so `npm install` and `regenerate` share one list.
 * When:      after changing anything a generator reads (a module's `openapi.yaml` or
 *            `asyncapi.yaml`, `shared/contracts/asyncapi.workers.yaml`, a `probes.ts`). Usually
 *            automatic: `.husky/pre-commit` runs it with `--no-sync`, then refuses a commit whose
 *            committed generated files are stale (`npm run check:generated`). It never stages.
 * Order:     a script, not a `&&` chain, because the order is not obvious. {@link STEPS} is the
 *            chain and each step's `because` says what it must follow. The constraint behind most
 *            of it: the app's own models import `@api/schemas.zod`, so `api.generated/` must exist before
 *            anything that imports a module's code runs. The client collections read
 *            `scenarios/subjects.ts`, are not committed, and are not a step.
 *
 * @see docs/build/regenerating.md#the-one-command
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolveFrontendPath, DEFAULT_FRONTEND_PATH } from './pairing/paired-frontend-path';
import { REPO_ROOT } from './modules-on-disk';
import { hasFlag } from './cli';
import { pruneStrayGenerated } from './prune-stray-generated';

/** `--no-sync` regenerates without touching the paired repo. */
const skipSync = hasFlag('no-sync');

/** `--check` verifies instead: every step that can, run with `--check`; nothing written. */
const checkOnly = process.argv.includes('--check');

/**
 * Set by `.husky/pre-commit` on its `complete:light:gates` line (inline, never exported): the hook has just regenerated, so the
 * `--check` half would rebuild every artifact a third time to learn nothing.
 */
const skipCheck = checkOnly && process.env.SKIP_REGENERATE_CHECK === '1';

/** `--install` runs only the steps `npm install` needs (`postinstall`), and hands nothing over. */
const installOnly = hasFlag('install');

/** One entry in the {@link STEPS} chain. */
interface Step {
    /** The step's name in the progress report. */
    name: string;
    /** The command and its arguments; `tsx` and the npm scripts resolve from `node_modules/.bin`. */
    command: readonly [string, ...string[]];
    /** Whether the command takes `--check`, and so runs under {@link checkOnly}. */
    checks: boolean;
    /** Whether `npm install` runs it (`--install`): what the app and the tests need to boot. */
    install: boolean;
    /** What it produces, and why it sits where it does. One line, shown as the run proceeds. */
    because: string;
}

/**
 * The chain, in the only order that works. See the header for the dependency it encodes.
 */
const STEPS: readonly Step[] = [
    {
        name: 'module registry',
        command: ['tsx', 'scripts/docs/generate-module-registry.ts'],
        checks: true,
        install: true,
        because:
            'src/modules.generated.ts, from the module folders on disk — it reads only module.yaml, and the app, the docs generators and the tests below import it'
    },
    {
        name: 'scenario registries',
        command: ['tsx', 'scripts/docs/generate-scenario-registries.ts'],
        checks: true,
        install: true,
        because:
            'the scenario, fixture and doubles registries (scenarios/*.generated.ts), from the scenario files on disk — first, since a strip leaves them naming deleted files and everything below that boots the app imports them'
    },
    {
        name: 'authorization bundle',
        command: ['tsx', 'scripts/contracts/authorization-bundle.ts'],
        checks: true,
        install: true,
        because:
            'shared/authorization-keys.generated.yaml, from one fragment per module — read by kernel/permissions.ts at boot, so this runs before anything below that boots the app to read docs off it'
    },
    {
        name: 'authorization roles',
        command: ['tsx', 'scripts/contracts/authorization-roles-bundle.ts'],
        checks: true,
        install: true,
        because:
            "shared/rules/authorization-roles.generated.yaml, from the root file and every module's authorization-roles.yaml — read by kernel/permissions.ts at boot, and the shared-rules step below imports the kernel"
    },
    {
        name: 'frontend links',
        command: ['tsx', 'scripts/contracts/frontend-links-bundle.ts'],
        checks: true,
        install: true,
        because:
            "shared/rules/frontend-links.generated.yaml, from the root file and every module's frontend-links.yaml — the shared-rules step below reads it, and the frontend gets it by sync"
    },
    {
        name: 'cookies',
        command: ['tsx', 'scripts/contracts/cookies-bundle.ts'],
        checks: true,
        install: true,
        because:
            "shared/rules/cookies.generated.yaml, from the root file and every module's cookies.yaml — the shared-rules step below reads it, and the frontend gets it by sync"
    },
    {
        name: 'personas',
        command: ['tsx', 'scripts/contracts/personas-bundle.ts'],
        checks: true,
        install: true,
        because:
            "shared/scenarios/personas.generated.yaml and scenarios/persona-names.generated.ts, from the root file and every module's personas.yaml — the shared-rules step below imports scenarios/personas-schema.ts, which imports the names"
    },
    {
        name: 'gen:permission-vocabulary',
        command: ['npm', 'run', 'gen:permission-vocabulary'],
        checks: false,
        install: true,
        because:
            'api.generated/permission-vocabulary.ts, from shared/authorization-keys.generated.yaml — kernel/permissions.ts imports it, and the bundler below loads the kernel, so it must exist before the first bundle on a clean checkout'
    },
    {
        name: 'shared rules',
        command: ['tsx', 'scripts/contracts/generate-shared-rule-schemas.ts'],
        checks: true,
        install: true,
        because:
            'shared/rules/schemas/*.generated.schema.json (the PHP twin validates with them) and every committed *.generated.ts built from a rules file — the kernel imports audit-actions.generated.ts, and the bundler below loads the kernel, so it must exist before the first bundle on a clean checkout'
    },
    {
        name: 'contracts:bundle',
        command: ['tsx', 'scripts/contracts/build-bundles.ts'],
        checks: true,
        install: true,
        because: 'openapi.yaml and the two asyncapi bundles, from the per-module sources'
    },
    {
        name: 'gen:api',
        command: ['npm', 'run', 'gen:api'],
        checks: false,
        install: true,
        because:
            'api.generated/ — the typed client, zod schemas and error codes from openapi.yaml, and the permission actions from shared/authorization-keys.generated.yaml; the app itself imports them'
    },
    {
        name: 'gen:asyncapi',
        command: ['npm', 'run', 'gen:asyncapi'],
        checks: false,
        install: true,
        because: 'src/types/asyncapi.generated.ts, from the full asyncapi.yaml'
    },
    {
        name: 'module graph',
        command: ['tsx', 'scripts/docs/generate-module-graph.ts'],
        checks: true,
        install: false,
        because:
            "docs/modules/start.md's module graph, read off the real imports by dependency-cruiser"
    },
    {
        name: 'role matrix',
        command: ['tsx', 'scripts/docs/generate-role-matrix.ts'],
        checks: true,
        install: false,
        because:
            "docs/understand/authorization.md's role matrix, asked of the permission evaluator rather than restated"
    },
    {
        name: 'dependency map',
        command: ['tsx', 'scripts/docs/generate-dependency-map.ts'],
        checks: true,
        install: false,
        because:
            "docs/reference/package-dependencies.md's tables, read off package.json and who actually imports each package"
    },
    {
        name: 'rate-limit budgets',
        command: ['tsx', 'scripts/docs/generate-rate-limit-budgets.ts'],
        checks: true,
        install: false,
        because:
            "docs/understand/security.md's rate-limit budget table, read off every module's own manifest"
    },
    {
        name: 'scheduled jobs',
        command: ['tsx', 'scripts/docs/generate-jobs.ts'],
        checks: true,
        install: false,
        because:
            "docker/crontab and the jobs table in docs/reference/ops.md, from every module's declared jobs"
    },
    {
        name: 'alert rules',
        command: ['tsx', 'scripts/contracts/alert-rules-bundle.ts'],
        checks: true,
        install: false,
        because:
            "docker/observability/prometheus.alert-rules.yaml and its test file, from the root files and every module's alerts.yaml and alerts.test.yaml — nothing at boot reads them"
    },
    {
        name: 'audit actions',
        command: ['tsx', 'scripts/docs/generate-audit-actions.ts'],
        checks: true,
        install: false,
        because:
            "the audit action table, read off every module's audit.ts and its call sites' target types"
    }
];

/**
 * Run one command, inheriting stdio so its own output is the progress report.
 *
 * @param command - the executable and its arguments
 */
const run = ([file, ...arguments_]: readonly [string, ...string[]]): void => {
    execFileSync(file, arguments_, { cwd: REPO_ROOT, stdio: 'inherit' });
};

/** The steps this run takes: all of them, or under `--check` / `--install` the ones that apply. */
const steps = checkOnly
    ? STEPS.filter((step) => step.checks)
    : installOnly
      ? STEPS.filter((step) => step.install)
      : STEPS;

if (skipCheck) {
    console.info('[regenerate] --check skipped (pre-commit already regenerated)');
    process.exit(0);
}

// A branch switch leaves gitignored generated files this tier no longer writes; drop them first, since
// they break the steps below.
if (!checkOnly) {
    for (const file of pruneStrayGenerated(REPO_ROOT))
        console.info(`[regenerate] removed stray ${file}`);
}

// Run every step in order, announcing each with the reason it exists.
for (const [index, step] of steps.entries()) {
    console.info(
        `\n[regenerate] ${index + 1}/${steps.length + (installOnly ? 0 : 1)}  ${step.name}`
    );
    console.info(`             ${step.because}`);
    run(checkOnly ? [...step.command, '--check'] : step.command);
}

/**
 * The paired repo, last, because it can only be handed files this run has already rebuilt.
 *
 * Skipped rather than fatal when the sibling is not on disk — a solo clone has to be able to
 * regenerate, which is the same reason the spec-identity check skips instead of failing. `npm run
 * sync:frontend` on its own still fails loudly, so nothing is lost by being lenient here.
 */
const handOver = (): void => {
    console.info(`\n[regenerate] ${steps.length + 1}/${steps.length + 1}  sync:frontend`);
    if (skipSync) {
        console.info('             skipped (--no-sync)');
    } else if (existsSync(resolveFrontendPath())) {
        console.info('             hand the backend-owned files to the paired frontend');
        run(['npm', 'run', 'sync:frontend']);
    } else {
        console.info(
            `             skipped — no checkout at ${resolveFrontendPath()}\n` +
                `             (expected at ${DEFAULT_FRONTEND_PATH}, or set FRONTEND_PATH in .env)`
        );
    }
    // The closing line, worded for whether the frontend was touched.
    console.info(
        skipSync
            ? '\n[regenerate] Done. `npm run check:contracts` verifies the result. Nothing was handed to the ' +
                  'paired frontend — run `npm run regenerate` without --no-sync when you mean to.'
            : '\n[regenerate] Done. `npm run check:contracts` verifies the result; over in the frontend, ' +
                  '`npm run regenerate` rebuilds its client from the specs this just handed over.'
    );
};

// A verification run writes nothing and an install run never touches the paired repo.
if (checkOnly) console.info('\n[regenerate] Done. Every checked artifact matches its sources.');
else if (installOnly) console.info('\n[regenerate] Done. The install-time artifacts are built.');
else handOver();
