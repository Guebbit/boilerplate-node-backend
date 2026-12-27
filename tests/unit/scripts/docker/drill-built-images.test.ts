/**
 * `docker/drill-lib.sh` and `k8s/rig.sh` — removing what a drill's builds made, and nothing else.
 *
 * Only the images a build committed are removed, children first, without pruning; a cached image was
 * there before and stays, as does one with a name. A signal ends the script after the build, never half
 * way through it.
 * The script is sourced by real bash; the engine is a stand-in that notes how it was called.
 */
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** The script under test, by absolute path. */
const LIB = path.resolve(__dirname, '../../../../docker/drill-lib.sh');

/** A build log as podman writes it: two new images, a cached one, and lines that only look alike. */
const LOG = `STEP 1/4: FROM docker.io/library/alpine:latest
STEP 2/4: RUN echo cached
--> Using cache ${'a'.repeat(64)}
--> ${'a'.repeat(12)}
STEP 3/4: RUN echo new
--> ${'b'.repeat(12)}
--> node
STEP 4/4: LABEL drill=one
--> ${'c'.repeat(12)}
${'c'.repeat(64)}
`;

/** The engine: notes its arguments, and says `image inspect` found a name for the id in `$NAMED`. */
const STAND_IN = `#!/usr/bin/env bash
echo "$*" >>"$CALLS"
if [ "$1 $2" = 'image inspect' ] && [ "\${!#}" = "\${NAMED:-}" ]; then echo node@sha256:0; fi
`;

/** Where this case's engine, its call log and the build log live. */
let sandbox: string;

beforeEach(() => {
    sandbox = mkdtempSync(path.join(tmpdir(), 'drill-images-'));
    writeFileSync(path.join(sandbox, 'engine'), STAND_IN, { mode: 0o755 });
    writeFileSync(path.join(sandbox, 'calls'), '');
});

afterEach(() => {
    rmSync(sandbox, { recursive: true, force: true });
});

/** The environment the script runs in: the stand-in as `$ENGINE`. */
const env = () => ({
    ...process.env,
    ENGINE: path.join(sandbox, 'engine'),
    CALLS: path.join(sandbox, 'calls'),
    BUILD_LOG: path.join(sandbox, 'built.log')
});

/**
 * Sources the library in bash, with `pipefail` as the drills have it, and runs one line.
 *
 * @param line - the shell to run
 * @param named - the image id the stand-in reports a name for
 */
const run = (line: string, named = '') =>
    spawnSync('bash', ['-c', `set -euo pipefail; . "${LIB}"; ${line}`], {
        env: { ...env(), NAMED: named },
        encoding: 'utf8'
    });

/** What the stand-in engine was asked to remove, one call per line. */
const removals = () =>
    readFileSync(path.join(sandbox, 'calls'), 'utf8')
        .split('\n')
        .filter((call) => call.startsWith('rmi'));

describe('the images a drill built', () => {
    it('are removed newest first without pruning, and a cached one is left', () => {
        writeFileSync(path.join(sandbox, 'built.log'), LOG);

        expect(run('drill_remove_built "$BUILD_LOG"').status).toBe(0);
        expect(removals()).toEqual([
            `rmi --no-prune ${'c'.repeat(12)}`,
            `rmi --no-prune ${'b'.repeat(12)}`
        ]);
    });

    it('keep one that has a name, as the base a `FROM`-only stage prints', () => {
        writeFileSync(path.join(sandbox, 'built.log'), LOG);

        expect(run('drill_remove_built "$BUILD_LOG"', 'b'.repeat(12)).status).toBe(0);
        expect(removals()).toEqual([`rmi --no-prune ${'c'.repeat(12)}`]);
    });

    it('are none when no build ran', () => {
        expect(run('drill_remove_built "$BUILD_LOG"').status).toBe(0);
        expect(removals()).toEqual([]);
    });
});

describe('a drill build', () => {
    it('keeps its output in the log across builds, and fails when the build fails', () => {
        const result = run(
            'drill_build "$BUILD_LOG" echo one; drill_build "$BUILD_LOG" bash -c "echo two; exit 3"'
        );

        expect(result.status).toBe(3);
        expect(result.stdout).toBe('one\ntwo\n');
        expect(readFileSync(path.join(sandbox, 'built.log'), 'utf8')).toBe('one\ntwo\n');
    });

    it.each(['SIGINT', 'SIGHUP', 'SIGTERM'] as const)(
        'runs to its end through a %s, and the script stops after it',
        async (signal) => {
            // `detached`: a process group of its own, which the signal below goes to, as a terminal's does.
            const script = spawn(
                'bash',
                [
                    '-c',
                    `set -euo pipefail; . "${LIB}"; trap 'exit 130' HUP INT TERM
                 drill_build "$BUILD_LOG" bash -c 'echo started; sleep 1; echo ended'
                 echo "not reached"`
                ],
                { env: env(), detached: true }
            );
            let output = '';
            script.stdout.on('data', (chunk: Buffer) => {
                // It printed, so it was spawned and has a pid.
                if (output === '') process.kill(-script.pid!, signal);
                output += chunk.toString();
            });

            const status = await new Promise((resolve) => script.on('close', resolve));

            expect(status).toBe(130);
            expect(output).toBe('started\nended\n');
            expect(readFileSync(path.join(sandbox, 'built.log'), 'utf8')).toBe('started\nended\n');
        }
    );
});

describe('a drill cleanup', () => {
    it('runs to its end through a Ctrl-C, even one the engine listens for', async () => {
        // As podman does: it takes SIGINT back although the script ignores it, and stops.
        const engine = `process.on('SIGINT', () => process.exit(1)); console.log('removing');
            setTimeout(() => console.log('removed'), 1000);`;
        const script = spawn(
            'bash',
            [
                '-c',
                `set -euo pipefail; . "${LIB}"
                 remove() { "${process.execPath}" -e "$ENGINE_CODE"; }
                 cleanup() { trap '' INT; drill_apart remove; }
                 trap cleanup EXIT`
            ],
            { env: { ...env(), ENGINE_CODE: engine }, detached: true }
        );
        let output = '';
        script.stdout.on('data', (chunk: Buffer) => {
            // It printed, so it was spawned and has a pid.
            if (output === '') process.kill(-script.pid!, 'SIGINT');
            output += chunk.toString();
        });

        await new Promise((resolve) => script.on('close', resolve));

        expect(output).toBe('removing\nremoved\n');
    });
});

/**
 * Runs a copy of `rig.sh down` in the sandbox, so its state directory is not this checkout's.
 *
 * @param imageLabel - the `rig` label under the tag
 * @param stayed - what `kind` and the engine still list afterwards; `silent`: `kind` answers nothing
 */
const rigDown = (
    imageLabel: string,
    stayed: { cluster?: string; container?: string; silent?: boolean } = {}
) => {
    for (const script of ['k8s/rig.sh', 'docker/drill-lib.sh'])
        cpSync(path.resolve(__dirname, '../../../..', script), path.join(sandbox, script));
    mkdirSync(path.join(sandbox, 'tmp/k8s-rig'), { recursive: true });
    writeFileSync(path.join(sandbox, 'tmp/k8s-rig/label'), 'mine\n');
    // The engine reports `imageLabel` as the `rig` label under the tag; `kind` deletes nothing.
    const engine = `#!/usr/bin/env bash
echo "$*" >>"$CALLS"
if [ "$1 $2" = 'image inspect' ]; then echo ${imageLabel}; fi
if [ "$1" = ps ]; then echo '${stayed.container ?? ''}'; fi
`;
    writeFileSync(path.join(sandbox, 'podman'), engine, { mode: 0o755 });
    const kind = `#!/usr/bin/env bash
if [ "$1 $2" = 'get clusters' ]; then echo '${stayed.cluster ?? ''}'; exit ${stayed.silent ? 1 : 0}; fi
`;
    writeFileSync(path.join(sandbox, 'kind'), kind, { mode: 0o755 });
    return spawnSync('bash', [path.join(sandbox, 'k8s/rig.sh'), 'down'], {
        env: {
            ...env(),
            CONTAINER_ENGINE: 'podman',
            PATH: `${sandbox}:${process.env.PATH ?? ''}`
        },
        encoding: 'utf8'
    });
};

describe('the rig going down', () => {
    it('takes the image tag its own build made', () => {
        expect(rigDown('mine').status).toBe(0);
        expect(removals()).toEqual(['rmi --no-prune localhost/boilerplate-app:rig']);
    });

    it("leaves the tag when another checkout's build is under it", () => {
        expect(rigDown('theirs').status).toBe(0);
        expect(removals()).toEqual([]);
    });

    it('says removed once neither the cluster nor its node container is listed', () => {
        expect(rigDown('mine').stdout).toContain('boilerplate-rig removed');
    });

    it.each([
        [{ cluster: 'boilerplate-rig' }, 'cluster boilerplate-rig'],
        [{ container: 'boilerplate-rig-control-plane' }, 'container boilerplate-rig-control-plane']
    ])('names what stayed, and does not say removed: %o', (stayed, named) => {
        const result = rigDown('mine', stayed);

        expect(result.status).toBe(1);
        expect(result.stderr).toContain(`still there: ${named}`);
        expect(result.stdout).not.toContain('removed');
    });

    it('says it cannot tell, and not removed, when kind does not answer', () => {
        const result = rigDown('mine', { silent: true });

        expect(result.status).toBe(1);
        expect(result.stderr).toContain('cannot tell whether');
        expect(result.stdout).not.toContain('removed');
    });
});
