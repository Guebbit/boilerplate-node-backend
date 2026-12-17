#!/usr/bin/env tsx
/**
 * @module
 * The rig's drill: a rolling restart of `app` under steady traffic, then a drain `retry:` on
 * observability's stream.
 * Run by `k8s/rig.sh drill` against the kind cluster `rig.sh up` made; exits 1 when a check fails.
 *
 * Checks:  no request fails during the restart; every old pod exits 0 inside its grace period with
 *          no forced-exit log line; each old pod leaves the Service's ready endpoints well before
 *          it stops; a stream held on an old pod gets the drain `retry:` (observability's stream,
 *          opened by an account the drill grants the operator role in Mongo); a pod with no allow
 *          rule cannot open a connection to app, mongo or cache, while the worker, worker-heavy
 *          and cron labels still reach mongo and cache (NetworkPolicy, k8s/base/networkpolicy.yaml).
 * Reuses:  the replicas suite's client, stream reader and `grant-role.ts` (`tests/replicas/support`).
 *
 * @see docs/build/kubernetes-testing.md
 */
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import http from 'node:http';
import { retryUntil } from '@tests/eventually';
import { call, jsonHeaders, signUpAndLogIn } from '../tests/replicas/support/client';
import { openEventStream } from '../tests/replicas/support/event-stream';
import { runSupportProcess } from '../tests/replicas/support/run-process';
import { bootableEnvironment } from '@tests/spawned-app';
import { probeFrom } from './probe';

/** Where the rig lives, from `rig.sh`. */
const KUBECONFIG = process.env.RIG_KUBECONFIG ?? '';

/** The kubectl context of the rig: every call names it, so the drill can never reach another cluster. */
const CONTEXT = process.env.RIG_CONTEXT ?? '';

/** The namespace the stack runs in. */
const NAMESPACE = process.env.RIG_NAMESPACE ?? 'boilerplate';

/** The host port the edge answers on. */
const EDGE = `http://127.0.0.1:${process.env.RIG_PORT ?? '3072'}`;

/** `terminationGracePeriodSeconds` of `app` (k8s/base/app.yaml), as milliseconds. */
const GRACE_MS = 30_000;

/** Requests in flight at once during the restart, each followed by a short pause. */
const LOADERS = 4;

/** Pause between one loader's requests. */
const LOADER_PAUSE_MS = 20;

/** A pod must leave the ready endpoints at least this long before its container exits. */
const MIN_DRAIN_GAP_MS = 1000;

/** How often the Service's endpoints are sampled. */
const ENDPOINT_SAMPLE_MS = 250;

/**
 * Prints a line to stdout: this is a command-line tool, and its output is the product.
 *
 * @param line - what to print
 */
const say = (line: string): void => {
    process.stdout.write(`${line}\n`);
};

/** One verdict of the drill. */
interface Check {
    /** What was checked. */
    name: string;
    /** Whether it held. */
    ok: boolean;
    /** The numbers behind the verdict. */
    detail: string;
}

/** What a pod's watch has shown so far. */
interface PodRecord {
    /** The last exit code seen on its container, when it has terminated. */
    exitCode?: string;
    /** When that exit was seen (ms since the epoch). */
    exitAt?: number;
    /** When a sample first saw the pod outside the ready endpoints, after seeing it inside. */
    droppedAt?: number;
    /** Everything its log stream printed. */
    log: string;
}

/** How many requests the idle-gap phase sends on its one connection. */
const IDLE_GAP_REQUESTS = 10;

/** The pause between them: just above the app's 5 s keep-alive, so the app closes the connection each time. */
const IDLE_GAP_MS = 5200;

/**
 * Runs kubectl against the rig and resolves with its stdout.
 *
 * @param arguments_ - kubectl arguments after the context flags
 */
const kubectl = (arguments_: string[]): Promise<string> =>
    new Promise((resolve, reject) => {
        execFile(
            'kubectl',
            ['--kubeconfig', KUBECONFIG, '--context', CONTEXT, '-n', NAMESPACE, ...arguments_],
            { maxBuffer: 64 * 1024 * 1024 },
            (error, stdout, stderr) => {
                if (error)
                    reject(
                        new Error(`kubectl ${arguments_.join(' ')}: ${stderr || error.message}`)
                    );
                else resolve(stdout);
            }
        );
    });

/**
 * Starts a long-running kubectl and hands each stdout line to `onLine`.
 *
 * @param arguments_ - kubectl arguments after the context flags
 * @param onLine - called with every complete stdout line
 * @returns the child, so the caller can kill it
 */
const kubectlStream = (arguments_: string[], onLine: (line: string) => void): ChildProcess => {
    const child = spawn(
        'kubectl',
        ['--kubeconfig', KUBECONFIG, '--context', CONTEXT, '-n', NAMESPACE, ...arguments_],
        { stdio: ['ignore', 'pipe', 'ignore'] }
    );
    let pending = '';
    child.stdout.on('data', (chunk: Buffer) => {
        const lines = (pending + String(chunk)).split('\n');
        pending = lines.pop() ?? '';
        for (const line of lines) onLine(line);
    });
    return child;
};

/**
 * The names of the app pods that are Running and Ready now.
 *
 * @returns pod names, oldest first
 */
const readyPods = (): Promise<string[]> =>
    kubectl([
        'get',
        'pods',
        '-l',
        'app.kubernetes.io/name=app',
        '--sort-by=.metadata.creationTimestamp',
        '-o',
        String.raw`jsonpath={range .items[?(@.status.containerStatuses[0].ready==true)]}{.metadata.name}{"\n"}{end}`
    ]).then((out) => out.split('\n').filter((name) => name !== ''));

/**
 * The pods behind the `app` Service that are ready, from its EndpointSlices.
 *
 * @returns pod names
 */
const readyEndpoints = (): Promise<Set<string>> =>
    kubectl([
        'get',
        'endpointslices',
        '-l',
        'kubernetes.io/service-name=app',
        '-o',
        String.raw`jsonpath={range .items[*].endpoints[?(@.conditions.ready==true)]}{.targetRef.name}{"\n"}{end}`
    ]).then((out) => new Set(out.split('\n').filter((name) => name !== '')));

/**
 * Forwards a random local port to a pod's port, so a request reaches THAT pod and no other.
 *
 * @param pod - the pod name
 * @param remotePort - the port in the pod: 3000 for the app, 27017 for mongo
 * @returns the base URL and the child to kill
 */
const portForward = (
    pod: string,
    remotePort: number
): Promise<{ base: string; child: ChildProcess }> =>
    new Promise((resolve, reject) => {
        const child = kubectlStream(
            ['port-forward', '--address', '127.0.0.1', `pod/${pod}`, `:${String(remotePort)}`],
            (line) => {
                // kubectl prints "Forwarding from 127.0.0.1:<port> -> <remote port>" once it is listening.
                const port = /127\.0\.0\.1:(\d+) ->/.exec(line)?.[1];
                if (port) resolve({ base: `http://127.0.0.1:${port}`, child });
            }
        );
        child.on('error', reject);
        child.on('exit', () =>
            reject(new Error(`port-forward to ${pod} ended before it listened`))
        );
    });

/**
 * One line for a failed request: the time, then the first 200 characters of what it says.
 *
 * @param what - the status and body, or the reason no answer came
 */
const failureLine = (what: string): string => `${new Date().toISOString()} ${what.slice(0, 200)}`;

/**
 * An error and its cause: fetch reports every network failure as "fetch failed" and keeps the reason
 * (`ECONNRESET`, `UND_ERR_SOCKET`) in `cause`.
 *
 * @param error - whatever the request rejected with
 */
const describeError = (error: unknown): string => {
    if (!(error instanceof Error)) return String(error);
    const { cause } = error;
    if (cause === undefined) return error.message;
    const code = cause instanceof Error && 'code' in cause ? ` ${String(cause.code)}` : '';
    return `${error.message} (cause: ${cause instanceof Error ? cause.message : JSON.stringify(cause)}${code})`;
};

/** What the steady traffic saw, and the handle to stop it. */
interface Traffic {
    /** Status of every answered request. */
    statuses: number[];
    /** Requests that got no answer at all. */
    errors: unknown[];
    /** One line per request that was not a 2xx: when, and what came back (or why nothing did). */
    failures: string[];
    /** Stops the loaders and resolves once the last request is done. */
    stop: () => Promise<void>;
}

/**
 * Sends `GET /` through the edge from several loaders until stopped.
 *
 * @param base - the edge's base URL
 */
const startTraffic = (base: string): Traffic => {
    const statuses: number[] = [];
    const errors: unknown[] = [];
    const failures: string[] = [];
    let running = true;
    const loop = (): Promise<void> =>
        running
            ? call(base, '/')
                  .then(
                      (answer) => {
                          statuses.push(answer.status);
                          if (answer.status < 200 || answer.status >= 300)
                              failures.push(
                                  failureLine(
                                      `${String(answer.status)} ${JSON.stringify(answer.body)}`
                                  )
                              );
                      },
                      (error: unknown) => {
                          errors.push(error);
                          failures.push(failureLine(`no answer: ${describeError(error)}`));
                      }
                  )
                  .then(() => new Promise((done) => setTimeout(done, LOADER_PAUSE_MS)))
                  .then(loop)
            : Promise.resolve();
    const loaders = Array.from({ length: LOADERS }, loop);
    return {
        statuses,
        errors,
        failures,
        stop: () => {
            running = false;
            return Promise.all(loaders).then(() => undefined);
        }
    };
};

/**
 * Watches what the cluster does to the old pods: their exit codes, their logs and the moment each
 * leaves the ready endpoints. Everything lands in `records`.
 *
 * @param oldPods - pods that exist before the restart
 * @param records - filled in as events arrive
 * @returns the children to kill and the endpoint sampler's stop function
 */
const watchOldPods = (
    oldPods: string[],
    records: Map<string, PodRecord>
): { children: ChildProcess[]; stopSampling: () => void } => {
    for (const pod of oldPods) records.set(pod, { log: '' });
    const children = oldPods.map((pod) =>
        kubectlStream(['logs', '-f', '--tail=0', `pod/${pod}`], (line) => {
            const record = records.get(pod);
            if (record) record.log += `${line}\n`;
        })
    );
    // One line per pod update (kubectl pads the columns with spaces): name, then the container's exit code once it has terminated.
    children.push(
        kubectlStream(
            [
                'get',
                'pods',
                '-l',
                'app.kubernetes.io/name=app',
                '--watch',
                '-o',
                String.raw`jsonpath={.metadata.name}{"\t"}{.status.containerStatuses[0].state.terminated.exitCode}{"\n"}`
            ],
            (line) => {
                const [pod, exitCode] = line.trim().split(/\s+/, 2);
                const record = records.get(pod);
                if (!record || !exitCode) return;
                record.exitCode = exitCode;
                record.exitAt = Date.now();
            }
        )
    );
    const seenReady = new Set<string>();
    let sampling = true;
    const sample = (): Promise<void> =>
        sampling
            ? readyEndpoints()
                  .then((ready) => {
                      for (const pod of ready) seenReady.add(pod);
                      for (const pod of seenReady) {
                          const record = records.get(pod);
                          if (record?.droppedAt === undefined && record && !ready.has(pod))
                              record.droppedAt = Date.now();
                      }
                  })
                  .catch(() => undefined)
                  .then(() => new Promise((done) => setTimeout(done, ENDPOINT_SAMPLE_MS)))
                  .then(sample)
            : Promise.resolve();
    sample().catch(() => undefined);
    return {
        children,
        stopSampling: () => {
            sampling = false;
        }
    };
};

/**
 * Compares what happened to each old pod with what the rollout promises.
 *
 * @param records - what the watchers saw
 */
const checkOldPods = (records: Map<string, PodRecord>): Check[] => {
    const rows = [...records];
    const badExit = rows.filter(([, record]) => record.exitCode !== '0').map(([pod]) => pod);
    const forced = rows
        .filter(([, record]) => record.log.includes('Graceful shutdown timeout'))
        .map(([pod]) => pod);
    const gaps = rows.map(([pod, record]) => ({
        pod,
        gap: (record.exitAt ?? NaN) - (record.droppedAt ?? NaN)
    }));
    const late = gaps.filter(({ gap }) => !(gap >= MIN_DRAIN_GAP_MS));
    return [
        {
            name: `every old pod exits 0 inside the ${String(GRACE_MS / 1000)} s grace period`,
            ok: badExit.length === 0,
            detail:
                badExit.length === 0
                    ? `${String(rows.length)} pods, all exit 0`
                    : `not 0: ${badExit.join(', ')}`
        },
        {
            name: 'no old pod logs "Graceful shutdown timeout"',
            ok: forced.length === 0,
            detail: forced.length === 0 ? 'none' : `forced: ${forced.join(', ')}`
        },
        {
            name: `each old pod leaves the ready endpoints ≥ ${String(MIN_DRAIN_GAP_MS)} ms before it exits`,
            ok: late.length === 0,
            detail: gaps.map(({ pod, gap }) => `${pod}: ${String(gap)} ms`).join('; ')
        }
    ];
};

/**
 * The NetworkPolicy checks: a pod that matches no allow rule is dropped at app, mongo and cache,
 * and the worker, worker-heavy and cron labels still reach mongo and cache (so the probe itself works).
 * Run after the restart: a pod labelled `app` would join the Service's endpoints. The `worker`,
 * `worker-heavy` and `cron` labels join no Service the drill uses.
 */
const checkNetworkPolicy = async (): Promise<Check[]> => {
    const image = await kubectl([
        'get',
        'deployment/app',
        '-o',
        'jsonpath={.spec.template.spec.containers[0].image}'
    ]).then((out) => out.trim());
    const stamp = Date.now().toString(36);
    const cases = [
        { role: 'netpol-stranger', target: 'app:3000', expected: 'TIMEOUT' },
        { role: 'netpol-stranger', target: 'mongo:27017', expected: 'TIMEOUT' },
        { role: 'netpol-stranger', target: 'cache:6379', expected: 'TIMEOUT' },
        { role: 'worker', target: 'mongo:27017', expected: 'OPEN' },
        { role: 'worker', target: 'cache:6379', expected: 'OPEN' },
        { role: 'worker-heavy', target: 'mongo:27017', expected: 'OPEN' },
        { role: 'worker-heavy', target: 'cache:6379', expected: 'OPEN' },
        { role: 'cron', target: 'mongo:27017', expected: 'OPEN' },
        { role: 'cron', target: 'cache:6379', expected: 'OPEN' }
    ];
    return Promise.all(
        cases.map(({ role, target, expected }, index) =>
            probeFrom(kubectl, { name: `${stamp}-${String(index)}`, role, image, target }).then(
                (got): Check => ({
                    name: `a ${role} pod reaching ${target}: ${expected}`,
                    ok: got === expected,
                    detail: `got ${got}`
                }),
                (error: unknown): Check => ({
                    name: `a ${role} pod reaching ${target}: ${expected}`,
                    ok: false,
                    detail: String(error)
                })
            )
        )
    );
};

/**
 * The proxy must not send a request down a connection the app has just closed for being idle.
 * Ten requests on ONE keep-alive connection to the edge, each after a pause longer than the app's
 * keep-alive: a proxy that reuses its closed upstream connection answers 502 to one of them.
 */
const checkIdleGaps = async (): Promise<Check[]> => {
    const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
    const failures: string[] = [];
    const get = (): Promise<void> =>
        new Promise((resolve) => {
            http.get(EDGE, { agent }, (response) => {
                const chunks: Buffer[] = [];
                response.on('data', (chunk: Buffer) => chunks.push(chunk));
                response.on('end', () => {
                    const status = response.statusCode ?? 0;
                    if (status < 200 || status >= 300)
                        failures.push(
                            failureLine(`${String(status)} ${Buffer.concat(chunks).toString()}`)
                        );
                    resolve();
                });
            }).on('error', (error) => {
                failures.push(failureLine(`no answer: ${describeError(error)}`));
                resolve();
            });
        });
    say(`${String(IDLE_GAP_REQUESTS)} requests on one connection, ${String(IDLE_GAP_MS)} ms apart`);
    for (let sent = 0; sent < IDLE_GAP_REQUESTS; sent++) {
        // Sequential on purpose: the gap between two requests is what the phase tests.
        if (sent > 0) await new Promise((done) => setTimeout(done, IDLE_GAP_MS));
        await get();
    }
    agent.destroy();
    return [
        {
            name: `no request failed after ${String(IDLE_GAP_MS)} ms idle gaps on one keep-alive connection`,
            ok: failures.length === 0,
            detail: `${String(IDLE_GAP_REQUESTS)} requests, failed: ${String(failures.length)}${
                failures.length > 0 ? `; ${failures.slice(0, 5).join(' | ')}` : ''
            }`
        }
    ];
};

/** Prints the verdicts and returns the exit code. */
const report = (checks: Check[]): number => {
    for (const { name, ok, detail } of checks)
        say(`${ok ? 'PASS' : 'FAIL'}  ${name}\n      ${detail}`);
    return checks.every(({ ok }) => ok) ? 0 : 1;
};

/** The whole drill; resolves the verdicts. */
const drill = async (): Promise<Check[]> => {
    const cleanups: (() => unknown)[] = [];
    try {
        const name = `rig-${Date.now().toString(36)}`;
        say(`signing ${name} up and in through the edge ${EDGE}`);
        const { bearer, cookie } = await signUpAndLogIn(EDGE, name);

        // The drain stream is observability's, read by an operator; sign-up only makes a customer, so
        // the account is granted the role in Mongo, as an operator's seed would (grant-role.ts).
        const me = await call(EDGE, '/account', { headers: jsonHeaders(bearer) });
        // Narrowing: the account contract answers its own `id`.
        const { id } = me.body as { id: string };
        const mongo = await portForward('mongo-0', 27_017);
        await runSupportProcess(
            bootableEnvironment({
                // Only a valid value for the boot check: grant-role never listens.
                port: 3000,
                // `api` is the database name of k8s/base/app.env; one member, so a direct connection.
                dbUri: `mongodb://127.0.0.1:${new URL(mongo.base).port}/api?directConnection=true`
            }),
            'tests/replicas/support/grant-role.ts',
            [id, 'operator', 'platform']
        ).finally(() => mongo.child.kill());

        const oldPods = await readyPods();
        say(`old pods: ${oldPods.join(', ')}`);
        const records = new Map<string, PodRecord>();
        const watchers = watchOldPods(oldPods, records);
        cleanups.push(() => {
            watchers.stopSampling();
            for (const child of watchers.children) child.kill();
        });

        // A stream held on ONE old pod through the restart (port-forward names the pod).
        const held = await portForward(oldPods[0], 3000);
        cleanups.push(() => held.child.kill());
        const heldStream = await openEventStream(held.base, '/observability/events', cookie);
        cleanups.push(() => heldStream.close());

        const traffic = startTraffic(EDGE);
        say('kubectl rollout restart deployment/app, under steady traffic');
        await kubectl(['rollout', 'restart', 'deployment/app'])
            .then(() => kubectl(['rollout', 'status', 'deployment/app', '--timeout=360s']))
            .finally(() => traffic.stop());
        // The old pods finish terminating after the rollout reports done.
        await retryUntil(
            () =>
                [...records.values()].every((record) => record.exitCode !== undefined)
                    ? Promise.resolve()
                    : Promise.reject(
                          new Error(
                              `an old pod has not exited yet: ${JSON.stringify([...records].map(([pod, record]) => [pod, record.exitCode, record.droppedAt, record.log.length]))}`
                          )
                      ),
            GRACE_MS + 30_000,
            500
        );
        watchers.stopSampling();

        const checks: Check[] = [
            {
                name: 'no request failed during the restart (every answer 2xx, no reset connection)',
                ok:
                    traffic.errors.length === 0 &&
                    traffic.statuses.length > 100 &&
                    traffic.statuses.every((status) => status >= 200 && status < 300),
                detail: `${String(traffic.statuses.length)} requests, non-2xx: ${String(
                    traffic.statuses.filter((status) => status < 200 || status >= 300).length
                )}, no answer: ${String(traffic.errors.length)}${
                    traffic.failures.length > 0
                        ? `; first failures: ${traffic.failures.slice(0, 5).join(' | ')}`
                        : ''
                }`
            },
            ...(await checkIdleGaps()),
            ...checkOldPods(records)
        ];

        await retryUntil(
            () =>
                heldStream.received().includes('retry:')
                    ? Promise.resolve()
                    : Promise.reject(new Error('no retry: frame yet')),
            10_000,
            100
        ).then(
            () =>
                checks.push({
                    name: 'a stream held on an old pod got the drain retry:',
                    ok: true,
                    detail: heldStream.received().trim().split('\n').slice(-2).join(' | ')
                }),
            () =>
                checks.push({
                    name: 'a stream held on an old pod got the drain retry:',
                    ok: false,
                    detail: `received: ${heldStream.received()}`
                })
        );

        checks.push(...(await checkNetworkPolicy()));
        return checks;
    } finally {
        await Promise.allSettled(cleanups.map((cleanup) => cleanup()));
    }
};

drill()
    .then((checks) => {
        process.exitCode = report(checks);
    })
    .catch((error: unknown) => {
        process.stderr.write(
            `DRILL ABORTED: ${error instanceof Error ? error.message : String(error)}\n`
        );
        process.exitCode = 1;
    });
