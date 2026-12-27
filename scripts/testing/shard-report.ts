/**
 * @module
 * What `run-suite.ts` makes of how each shard ended, and the run's last line. A file of its own
 * because the runner runs on import, so a test cannot load it.
 *
 * @see docs/build/weak-machines.md#when-a-shard-fails
 */

/**
 * How one shard ended. `failed` is jest's exit 1, mostly a red test; `crashed` means some of its
 * files may never have run; `interrupted` (Ctrl-C) ends the whole run.
 */
export type ShardOutcome = 'passed' | 'failed' | 'crashed' | 'interrupted';

/** One shard that ran, by jest's `--shard=k/total` number. */
export interface ShardResult {
    shard: number;
    outcome: ShardOutcome;
}

/**
 * Reads a jest child's `close` arguments. SIGINT and SIGTERM, or their `128 + signal` exit codes,
 * are somebody stopping the run; any other ending but 0 and 1 is a crash (134 = out of heap,
 * SIGKILL = the out-of-memory killer).
 *
 * @param code the exit code, null after a signal death
 * @param signal the signal that ended the child, or null
 * @returns how the shard ended
 */
export const shardOutcome = (code: number | null, signal: NodeJS.Signals | null): ShardOutcome => {
    if (signal === 'SIGINT' || signal === 'SIGTERM' || code === 130 || code === 143)
        return 'interrupted';
    if (code === 0) return 'passed';

    return code === 1 ? 'failed' : 'crashed';
};

/**
 * The run's exit code and last line, naming every shard that failed or crashed.
 *
 * @param suiteName the layer that ran
 * @param total jest's shard count for the layer; more than `results` holds in a `JEST_SHARD` slice
 * @param results every shard this run started, in order
 * @param slice the `JEST_SHARD` selector; a layer with fewer shards than slices leaves some empty
 * @returns 0 when all passed, 130 when interrupted, else 1, and the line
 */
export const runReport = (
    suiteName: string,
    total: number,
    results: readonly ShardResult[],
    slice?: { index: number; count: number }
): { exitCode: number; line: string } => {
    if (slice && results.length === 0)
        return {
            exitCode: 0,
            line: `[test] ${suiteName}: no shard for slice ${slice.index}/${slice.count}, the layer has only ${total}`
        };

    const bad = results
        .filter(({ outcome }) => outcome === 'failed' || outcome === 'crashed')
        .map(({ shard, outcome }) =>
            outcome === 'crashed' ? `${shard} (crashed, incomplete)` : String(shard)
        );
    const stopped = results.find(({ outcome }) => outcome === 'interrupted');

    if (stopped) {
        const before = bad.length > 0 ? `; failed before it: ${bad.join(', ')}` : '';

        return {
            exitCode: 130,
            line: `[test] ${suiteName}: INTERRUPTED at shard ${stopped.shard}/${total}, nothing after it ran${before}`
        };
    }

    if (bad.length === 0)
        return {
            exitCode: 0,
            line: `[test] ${suiteName}: ${results.length} of ${total} shard(s) passed`
        };

    const partial = results.length < total ? ` in this slice of ${total}` : '';

    return {
        exitCode: 1,
        line: `[test] ${suiteName}: ${bad.length} of ${results.length} shard(s)${partial} FAILED: ${bad.join(', ')}`
    };
};
