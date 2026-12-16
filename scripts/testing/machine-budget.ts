/**
 * @module
 * How hard the test runners may push THIS machine — the one place that decides it.
 *
 * Reads:  `MemAvailable`, then the caller's declared per-unit cost — never `os.totalmem()`, which
 *         sizes for RAM this machine may not actually have free right now.
 * Owns:   worker counts, per-process heap caps, and shard counts.
 * Beaten: by an explicit environment variable — a number the operator sets is a fact about their
 *         machine that no heuristic here should second-guess. The one exception: `JEST_WORKERS` is
 *         clamped to what the budget feeds (`workerCount`), or a stale value brings the OOM back.
 *
 * @see docs/build/weak-machines.md#start-here-—-the-two-mechanisms
 */

import { existsSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseEnv } from 'node:util';

/**
 * Memory a new workload can actually claim, in MB.
 *
 * `process.availableMemory()` is libuv's own answer: `MemAvailable` on Linux, which counts the
 * reclaimable page cache that `os.freemem()` (`MemFree`) leaves out, and the cgroup limit inside a
 * container, which a `/proc/meminfo` parse would miss.
 * https://nodejs.org/api/process.html#processavailablememory
 *
 * @returns available memory in MB, never above the machine's total
 */
export const availableMemoryMb = (): number => {
    const totalMb = Math.floor(os.totalmem() / 1024 / 1024);
    const availableMb = Math.floor(process.availableMemory() / 1024 / 1024);

    return Math.max(1, Math.min(availableMb, totalMb));
};

/**
 * Reads `.env` WITHOUT merging it into the environment.
 *
 * `parseEnv` rather than `process.loadEnvFile()`, for the same reason `jest.config.js` gives: the
 * latter merges into `process.env`, and this script hands its environment to every jest it spawns.
 * The app's real rate limits would then land before `tests/support/setup-environment.ts` can raise them, and
 * the concurrency suites would answer 429 to their own fixtures. Only the sizing knobs below are
 * ever taken out of the result.
 *
 * @returns the file's variables, or `{}` when there is no `.env` — the normal case in CI
 */
const readEnvironmentFile = (): NodeJS.Dict<string> => {
    const environmentFile = path.resolve(__dirname, '..', '..', '.env');
    // Checked rather than caught: a checkout without a `.env` is ordinary, not exceptional.
    return existsSync(environmentFile) ? parseEnv(readFileSync(environmentFile, 'utf8')) : {};
};

/**
 * `.env`'s contents, read once — every knob below consults it, so re-reading per lookup would
 *  make this module's cost grow with the number of knobs rather than stay flat.
 */
const environmentFileValues = readEnvironmentFile();

/**
 * One sizing knob, from the real environment first and then `.env`.
 *
 * A variable exported for a single run beats the file, so a one-off can go lower without editing
 * anything: `JEST_WORKERS=1 npm run test:integration`.
 *
 * @param name the variable to read
 * @returns its positive-integer value, or undefined when unset, empty or nonsense
 */
export const environmentKnob = (name: string): number | undefined =>
    positiveInteger(process.env[name] ?? environmentFileValues[name]);

/** A positive integer from the environment, or undefined when unset, empty or nonsense. */
export const positiveInteger = (value: string | undefined): number | undefined => {
    const parsed = Number(value?.trim());
    return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
};

/**
 * Headroom left unclaimed for the OS, the container stack (Mongo/Redis/RabbitMQ) and an editor.
 * Subtracted before anything else is sized, so every number below is spending memory the rest of
 * the machine is not already using.
 */
const OS_RESERVE_MB = 2048;

/**
 * What one jest process costs before it has run a single test file: the runner itself plus the
 * in-process `mongod` that `tests/support/global-setup.ts` starts for the run.
 *
 * Measured 2026-09-15 on the 19-file shard below — see {@link PER_FILE_RETENTION_MB}.
 */
export const PROCESS_BASELINE_MB = 1100;

/**
 * What each executed test FILE leaves behind in a jest process that does not recycle.
 *
 * Measured 2026-09-15: `--shard=1/4 --runInBand` over the integration layer ran 19 files and peaked
 * at 2407 MB RSS, so the 19 files added ~1.3 GB above {@link PROCESS_BASELINE_MB}. Jest gives every
 * file a fresh module registry but the process keeps what that registry allocated, which is why a
 * whole layer in one process reaches Node's heap ceiling and dies.
 *
 * This is the constant that makes sharding necessary rather than decorative.
 */
export const PER_FILE_RETENTION_MB = 70;

/**
 * The spending limit for one jest process, in MB.
 *
 * Sequential shards mean only one such process is live at a time, so it may claim what the machine
 * has spare — bounded by {@link MAX_SHARD_PEAK_MB}, which says why.
 *
 * @param override an explicit cap in MB, which wins outright
 * @returns the per-process budget in MB
 */
export const processBudgetMb = (override?: number): number => {
    if (override) return override;
    return Math.max(MIN_PROCESS_BUDGET_MB, availableMemoryMb() - OS_RESERVE_MB);
};

/**
 * The floor for {@link processBudgetMb}. Below this a jest process cannot hold the runner plus one
 * test file, so a smaller number would not buy a passing run — it would buy a slower failing one.
 */
export const MIN_PROCESS_BUDGET_MB = PROCESS_BASELINE_MB + PER_FILE_RETENTION_MB;

/**
 * The most one shard process may be allowed to reach, in MB.
 *
 * This is a GUARD RAIL, not a target, and the distinction is the whole point of the number. A
 * budget derived from momentarily-free memory would size one enormous shard on an idle machine and
 * hand back exactly the unbounded run that does not finish — so something has to cap it.
 *
 * It is set high enough that a machine with real headroom runs a layer in ONE shard and pays no
 * sharding overhead at all: at 8 GB a shard may hold ~101 files, more than any layer here has, so
 * `--shard` is not passed and the run is what it always was. Sharding only begins where the
 * machine cannot hold the layer, which is the only place it earns its wall-clock cost.
 *
 * A memory-constrained machine does NOT rely on this ceiling — it sets `JEST_PROCESS_BUDGET_MB`
 * below it explicitly. Measured figures are on the page below.
 *
 * @see docs/build/weak-machines.md#the-depth-knobs
 */
export const MAX_SHARD_PEAK_MB = 8192;

/**
 * What one shard process is actually sized for: the budget, capped by the guard rail.
 *
 * @param budgetMb the result of {@link processBudgetMb}
 * @returns the per-shard target in MB
 */
export const shardTargetMb = (budgetMb: number): number =>
    Math.max(MIN_PROCESS_BUDGET_MB, Math.min(budgetMb, MAX_SHARD_PEAK_MB));

/**
 * How many test files one jest process may execute before it must exit and hand over to the next
 * shard.
 *
 * @param targetMb the per-shard target from {@link shardTargetMb}
 * @returns a file count of at least one
 */
export const filesPerShard = (targetMb: number): number =>
    Math.max(1, Math.floor((targetMb - PROCESS_BASELINE_MB) / PER_FILE_RETENTION_MB));

/**
 * How many sequential jest processes a layer needs.
 *
 * @param fileCount how many test files the layer matches
 * @param perShard the result of {@link filesPerShard}
 * @returns a shard count of at least one, never more than the file count
 */
export const shardCount = (fileCount: number, perShard: number): number => {
    if (fileCount <= 0) return 1;
    return Math.max(1, Math.min(fileCount, Math.ceil(fileCount / perShard)));
};

/**
 * Clamps an explicit `JEST_SHARDS` override to what the layer can actually run.
 *
 * Jest splits `fileCount` files evenly across `--shard=i/N`; an override above the file count
 * leaves at least one shard empty, and an empty shard prints "No tests found" and exits non-zero —
 * so a request for MORE parallelism than a small layer has files must not turn into a failing run.
 * `fileCount <= 0` (jest could not be asked) clamps to 1 for the same reason {@link shardCount}
 * does: one shard runs whatever is really there instead of dividing by zero.
 *
 * @param override the raw `JEST_SHARDS` value
 * @param fileCount how many files the layer matches
 * @returns a shard count of at least one, never more than the file count
 */
export const clampShards = (override: number, fileCount: number): number =>
    fileCount > 0 ? Math.max(1, Math.min(override, fileCount)) : 1;

/**
 * Parses `JEST_SHARD=<i>/<n>`: the one slice of a layer THIS process runs, for a CI matrix job.
 *
 * Distinct from `JEST_SHARDS` (a count the wrapper loops over in one process): here several
 * machines each take one slice, so nothing loops. `i` is 1-based, as in jest's `--shard=i/n`.
 *
 * @param value the raw variable
 * @returns the slice, or undefined when unset, empty or not `i/n` with 1 <= i <= n
 */
export const parseShardSelector = (
    value: string | undefined
): { index: number; count: number } | undefined => {
    const match = /^(\d+)\/(\d+)$/.exec(value?.trim() ?? '');
    if (!match) return undefined;

    const index = Number(match[1]);
    const count = Number(match[2]);

    return index >= 1 && index <= count ? { index, count } : undefined;
};

/**
 * Which of a layer's jest shards one matrix job runs, so no job exceeds the memory-driven shard size.
 *
 * The layer needs `memoryShards` processes to stay inside the heap (see {@link shardCount}). Split
 * over `count` jobs, each job runs `ceil(memoryShards / count)` of them: the layer becomes
 * `count x per` jest shards, and job `index` takes every `count`-th one starting at `index`, so
 * every shard runs exactly once across the jobs.
 *
 * @param selector this job's slice, from {@link parseShardSelector}
 * @param memoryShards the shard count the layer needs on one machine
 * @param fileCount how many files the layer matches; caps the total so no shard runs empty
 * @returns the total shard count for jest's `--shard=k/total`, and the 1-based `k` values this job runs
 */
export const sliceShards = (
    selector: { index: number; count: number },
    memoryShards: number,
    fileCount: number
): { total: number; mine: number[] } => {
    const total = clampShards(selector.count * Math.ceil(memoryShards / selector.count), fileCount);
    const mine: number[] = [];
    for (let shard = selector.index; shard <= total; shard += selector.count) mine.push(shard);

    return { total, mine };
};

/**
 * `--workerIdleMemoryLimit`: a worker is recycled between files once it holds more than this.
 * Above a warm worker's steady state, so it is a backstop for a leak, not a routine restart.
 */
export const RECYCLE_LIMIT_MB = 1024;

/**
 * What one parallel worker must be budgeted: the memory it may keep between files, plus the cold
 * peak one file can add. jest recycles only after a file ends, so the peak inside a file (ts-jest
 * compiling from a cold cache) is never bounded by {@link RECYCLE_LIMIT_MB}.
 *
 * @param peakMb measured cold peak of ONE worker
 * @returns the per-worker budget in MB
 */
export const workerFootprintMb = (peakMb: number): number => RECYCLE_LIMIT_MB + peakMb;

/**
 * How many parallel workers a pool may run, bounded by cores AND by memory.
 *
 * The memory half is what jest's own `logical CPUs - 1` default misses: this workload is bounded by
 * RAM, so on a many-core machine the core count alone authorises a pool the memory cannot feed.
 * An explicit override wins unless it would give a worker less than its {@link workerFootprintMb}:
 * then it is clamped to what the budget feeds, with one line saying so.
 *
 * @param options.peakMb measured cold peak cost of ONE worker
 * @param options.cpuReserve cores left for everything that is not a worker
 * @param options.budgetMb the memory the pool may spend, from {@link processBudgetMb}
 * @param options.override an explicit count
 * @returns a worker count of at least one
 */
export const workerCount = ({
    peakMb,
    cpuReserve,
    budgetMb,
    override
}: {
    peakMb: number;
    cpuReserve: number;
    budgetMb: number;
    override?: number;
}): number => {
    // At least one, or a low-memory container would compute zero and run nothing.
    const ramCap = Math.max(1, Math.floor(budgetMb / workerFootprintMb(peakMb)));

    if (override) {
        const clamped = Math.min(override, ramCap);
        if (clamped < override)
            console.warn(
                `[test] JEST_WORKERS=${override} would give a worker under ${workerFootprintMb(peakMb)} MB ` +
                    `(budget ${budgetMb} MB); running ${clamped}`
            );
        return clamped;
    }

    return Math.max(1, Math.min(os.cpus().length - cpuReserve, ramCap));
};

/**
 * V8's old-space cap for ONE spawned jest process, in MB.
 *
 * Pinned rather than left to Node, which derives its ceiling from TOTAL system RAM — so the same
 * suite gets a longer runway on a bigger machine, which is how a retention problem stays invisible
 * on the box most able to survive it.
 *
 * `workers` divides the budget: a serialized layer runs one in-band process and gets the whole
 * thing (the default), but a parallel layer runs `workers` of these processes AT ONCE, so handing
 * each the full budget would let them jointly claim `workers` times what the machine actually has
 * — the worker count is already sized to fit inside that same budget, so dividing it back out is
 * what recovers the one-worker share it was sized for.
 *
 * @param budgetMb the spending limit to divide — {@link shardTargetMb}'s result for a serialized
 *   layer, or the unclamped {@link processBudgetMb} for a parallel one
 * @param workers how many of this budget's processes run at once; 1 spends the whole thing
 * @returns the value for `--max-old-space-size`
 */
export const heapCapMb = (budgetMb: number, workers = 1): number => Math.floor(budgetMb / workers);
