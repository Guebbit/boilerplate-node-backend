/**
 * `docker/backup/common.sh` — the time limit of a scheduled job's steps.
 *
 * A step over the limit is stopped, restic's dead lock is removed and the job fails; every other
 * failure keeps its own exit code; and nothing outside a job, a restore above all, has a limit.
 * The script is sourced by real bash, with a real `timeout`; `restic` and `rclone` are stand-ins.
 * The forced stop and its child programs need the backup image: `docker/backup/drill.sh`.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** The script under test, by absolute path. */
const COMMON = path.resolve(__dirname, '../../../../docker/backup/common.sh');

/** `restic` and `rclone` here: notes its arguments, then does what the case says (`unlock` does nothing). */
const STAND_IN = `#!/usr/bin/env bash
printf '%s %s\\n' "\${0##*/}" "$*" >>"$CALLS"
[ "$1" = unlock ] || eval "$DOES"
`;

/** One rclone step, as `backup.sh` writes it; the secret file is the sandbox's own. */
const RCLONE_STEP = 's3_rclone http://media key "$KEY" sync';

/** Where this case's programs, their call log and the secret file live. */
let sandbox: string;

beforeEach(() => {
    sandbox = mkdtempSync(path.join(tmpdir(), 'backup-limit-'));
    for (const name of ['restic', 'rclone'])
        writeFileSync(path.join(sandbox, name), STAND_IN, { mode: 0o755 });
    writeFileSync(path.join(sandbox, 'key'), 'secret');
    writeFileSync(path.join(sandbox, 'calls'), '');
    // The image has GNU's `timeout` as `gnutimeout`; on most machines it is the plain `timeout`.
    const found = spawnSync('bash', ['-c', 'command -v gnutimeout || command -v timeout'], {
        encoding: 'utf8'
    });
    symlinkSync(found.stdout.trim(), path.join(sandbox, 'gnutimeout'));
});

afterEach(() => {
    rmSync(sandbox, { recursive: true, force: true });
});

/**
 * Sources `common.sh` in bash and runs one line.
 *
 * @param line - the shell to run
 * @param does - what `restic` and `rclone` do when called, as shell
 * @param limit - the value of `BACKUP_STEP_TIMEOUT`
 */
const run = (line: string, does: string, limit: string) => {
    const calls = path.join(sandbox, 'calls');
    const { status, stdout, stderr } = spawnSync('bash', ['-c', `source "${COMMON}"; ${line}`], {
        env: {
            PATH: `${sandbox}:${process.env.PATH ?? ''}`,
            CALLS: calls,
            KEY: path.join(sandbox, 'key'),
            DOES: does,
            BACKUP_STEP_TIMEOUT: limit
        },
        encoding: 'utf8'
    });
    return {
        status,
        log: stdout + stderr,
        calls: readFileSync(calls, 'utf8').trim().split('\n')
    };
};

describe('a step of a scheduled job', () => {
    it('is stopped over the limit, its lock removed, and the job fails', () => {
        const result = run('run_job upkeep restic_run prune', 'sleep 20', '0.3s');

        expect(result.status).toBe(124);
        expect(result.calls).toEqual(['restic --retry-lock 10m prune', 'restic unlock']);
        expect(result.log).toContain('restic stopped (exit 124)');
        expect(result.log).toContain('upkeep: FAILED (exit 124)');
    });

    it('is stopped when it copies the images too', () => {
        const result = run(`run_job backup ${RCLONE_STEP}`, 'sleep 20', '0.3s');

        expect(result.status).toBe(124);
        expect(result.log).toContain('rclone stopped (exit 124)');
    });

    it('is stopped when it opens the repository, which is asked once', () => {
        const result = run('run_job backup ensure_repository', 'sleep 20', '0.3s');

        expect(result.status).toBe(124);
        expect(result.calls).toEqual(['restic cat config', 'restic unlock']);
    });

    it('still creates a repository that does not exist', () => {
        const result = run('run_job backup ensure_repository', '[ "$1" = init ] || exit 10', '10s');

        expect(result.status).toBe(0);
        expect(result.calls).toEqual(['restic cat config', 'restic init']);
    });

    it('keeps its own exit code when it fails by itself, and unlocks nothing', () => {
        const result = run('run_job upkeep restic_run check', 'exit 11', '10s');

        expect(result.status).toBe(11);
        expect(result.calls).toEqual(['restic --retry-lock 10m check']);
    });

    it('has no limit when the knob is 0', () => {
        expect(run('run_job upkeep restic_run check', 'sleep 0.5', '0').status).toBe(0);
    });
});

describe('a step outside a scheduled job, as in a restore', () => {
    it.each([
        ['restic', 'restic_run restore'],
        ['rclone', RCLONE_STEP]
    ])('has no limit: %s', (_name, step) => {
        const result = run(step, 'sleep 0.5; echo finished', '0.1s');

        expect(result.status).toBe(0);
        expect(result.log).toContain('finished');
    });
});
