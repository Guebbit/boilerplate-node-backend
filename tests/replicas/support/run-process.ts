/**
 * @module
 * Runs one of this folder's plain scripts as its own process against the rig's stores, and
 * resolves once it exited 0. What a cron container's job is, to the copies: it shares nothing with
 * them but Mongo and Redis.
 *
 * @see docs/build/replicas-testing.md#the-multi-copy-suite
 */
import { spawn } from 'node:child_process';
import { REPO_ROOT } from '@tests/paths';

/** How long a script gets to connect, write and exit. */
const SCRIPT_TIMEOUT_MS = 60_000;

/**
 * Runs `node --import tsx <script> ...args` from the repository root.
 *
 * @param env - the copies' environment, so the script reaches the same Mongo and Redis
 * @param script - the script's path under the repository root
 * @param args - its command-line arguments
 * @throws {Error} when the script exits non-zero (rejects, with its output)
 */
export const runSupportProcess = (
    env: Record<string, string | undefined>,
    script: string,
    args: readonly string[]
): Promise<void> =>
    new Promise((resolve, reject) => {
        const child = spawn('node', ['--import', 'tsx', script, ...args], {
            cwd: REPO_ROOT,
            env,
            stdio: ['ignore', 'pipe', 'pipe'],
            timeout: SCRIPT_TIMEOUT_MS
        });
        const output: string[] = [];
        child.stdout.on('data', (chunk: Buffer) => output.push(String(chunk)));
        child.stderr.on('data', (chunk: Buffer) => output.push(String(chunk)));
        child.on('error', reject);
        child.on('exit', (code) =>
            code === 0
                ? resolve()
                : reject(new Error(`${script} exited ${String(code)}:\n${output.join('')}`))
        );
    });
