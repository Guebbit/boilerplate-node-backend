/**
 * `scenarios/run-live.ts`'s own gates, through the real entry point: it mounts an unauthenticated
 * control surface over real services, so a refused condition must stop the PROCESS, before it
 * connects to anything.
 *
 * Async:    spawned asynchronously, for the reason `./apply.test.ts` gives (a blocked event loop
 *           stalls the shared `mongod`'s log pipe).
 * Process:  a real process, not an import: importing the entry would boot it.
 * Unit twin: `tests/unit/scenarios/live-guards.test.ts` covers each condition's logic by call.
 *
 * @see docs/build/demo-profile.md#the-live-entry
 */

import { execFile } from 'node:child_process';
import path from 'node:path';
import { REPO_ROOT } from '@tests/paths';

/** The tsx binary the entry is run with. */
const TSX_BIN = path.join(REPO_ROOT, 'node_modules', '.bin', 'tsx');

/** Module load and the refusal, for real. */
const REFUSAL_TIMEOUT_MS = 60_000;

/** What the entry did: its exit status and everything it printed. */
interface EntryResult {
    /** Exit code, or `null` when a signal ended it. */
    status: number | null;
    /** Everything it wrote to stdout and stderr. */
    output: string;
}

/** The conditions of an allowed start, all three of which the case below breaks at once. */
const ALLOWED = { NODE_ENV: 'development', NODE_E2E_RUN: '1', NODE_HOST: '127.0.0.1' };

/**
 * Runs `scenarios/run-live.ts` for real with `env` over a clean slate of the three guarded variables.
 *
 * @param env - the guarded variables to set; `undefined` removes one
 */
const runLive = (env: Record<string, string | undefined>): Promise<EntryResult> =>
    new Promise((resolve, reject) => {
        const merged = { ...process.env, ...ALLOWED, ...env };
        const child = execFile(
            TSX_BIN,
            ['scenarios/run-live.ts'],
            {
                cwd: REPO_ROOT,
                encoding: 'utf8',
                env: Object.fromEntries(
                    Object.entries(merged).filter(([, value]) => value !== undefined)
                )
            },
            // A non-zero exit is the case under test; `close` below carries the status.
            () => undefined
        );

        let output = '';
        child.stdout?.on('data', (chunk: string) => (output += chunk));
        child.stderr?.on('data', (chunk: string) => (output += chunk));
        child.on('error', reject);
        child.on('close', (status) => {
            resolve({ status, output });
        });
    });

describe('scenarios/run-live.ts', () => {
    it(
        'refuses to start on a deployment that is not an e2e run and not on loopback, naming all three',
        async () => {
            const result = await runLive({
                NODE_ENV: 'production',
                NODE_E2E_RUN: '0',
                NODE_HOST: '0.0.0.0'
            });

            expect(result.status).not.toBe(0);
            expect(result.output).toContain('live entry refused to start');
            expect(result.output).toContain('NODE_ENV');
            expect(result.output).toContain('NODE_E2E_RUN');
            expect(result.output).toContain('NODE_HOST');
        },
        REFUSAL_TIMEOUT_MS
    );
});
