#!/usr/bin/env tsx
/**
 * @module
 * `npm run test:order-random`: the integration, contract and fuzz layers in shuffled order, one
 * after another, all with the SAME seed.
 *
 * One layer at a time, through `run-suite.ts`, so each keeps its own memory-bounded shards: the
 * three in one process died on Node's heap ceiling. `--randomize` shuffles the tests inside a file,
 * never the files, so nothing is lost by sharding.
 * A red shard does not stop the next (`--keep-going`), nor does a red layer: a night reports every
 * test it broke, and exits red if any did.
 *
 * Extra arguments go to every layer. Pass `--seed=<n>` to reproduce a night; without one this picks
 * `Date.now()` in seconds and prints it first, so a run that dies midway still names its seed.
 *
 * @see docs/reference/tests.md#order-dependence
 */

import { spawnSync } from 'node:child_process';
import { REPO_ROOT } from '../modules-on-disk';

/** The layers shuffled, in the order they run. */
const LAYERS = ['integration', 'contract', 'fuzz'];

/** The caller's own arguments, handed to every layer. */
const passthrough = process.argv.slice(2);

/** The caller's `--seed=<n>`, or a fresh one: every layer must shuffle with the same seed. */
const seedArgument =
    passthrough.find((argument) => argument.startsWith('--seed=')) ??
    `--seed=${String(Math.floor(Date.now() / 1000))}`;

console.log(`[order-random] ${seedArgument}`);

/** The layers that exited non-zero, named so the summary says which to rerun. */
const red = LAYERS.filter((layer) => {
    /**
     * node:child_process `spawnSync`: run one layer to completion on this process's own stdio.
     * `--randomize` shuffles tests within a file; `--showSeed` prints the seed jest used.
     * https://jestjs.io/docs/cli#--randomize
     */
    const result = spawnSync(
        'npx',
        [
            'tsx',
            'scripts/testing/run-suite.ts',
            layer,
            '--keep-going',
            '--randomize',
            '--showSeed',
            ...passthrough.filter((argument) => argument !== seedArgument),
            seedArgument
        ],
        { cwd: REPO_ROOT, stdio: 'inherit' }
    );
    return result.status !== 0;
});

if (red.length > 0) {
    console.error(`[order-random] red: ${red.join(', ')} (${seedArgument})`);
    process.exit(1);
}
