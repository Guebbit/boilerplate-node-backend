/**
 * @module
 * One TCP probe from a throwaway pod inside the rig's namespace, for the drill's NetworkPolicy checks.
 *
 * Why not `kubectl run -i --rm`: its attach can lose the pod's output when the pod finishes before
 * the stream is attached, and then exits 0 with nothing printed. Nine probes run at once, so it
 * happened. Here the pod runs detached, its phase is polled, and its log is read afterwards.
 *
 * @see docs/build/kubernetes-testing.md
 */
import { retryUntil } from '@tests/eventually';

/** Runs kubectl against the rig and resolves with its stdout, see `drill.ts`. */
export type Kubectl = (arguments_: string[]) => Promise<string>;

/** Seconds a connection attempt may hang before the probe calls it dropped. */
const PROBE_TIMEOUT_S = 5;

/** How the pod's end is awaited. */
export interface ProbeTiming {
    /** How often the pod's phase is read. */
    pollMs: number;
    /** How long the pod may take to finish: image start plus the probe's own timeout, with room to spare. */
    deadlineMs: number;
}

/** What the drill uses; a test passes a short one. */
const DEFAULT_TIMING: ProbeTiming = { pollMs: 500, deadlineMs: 60_000 };

/** What to probe and as whom. */
export interface ProbeSpec {
    /** The pod's name suffix, unique per probe. */
    name: string;
    /** The `app.kubernetes.io/name` the pod carries: it decides which allow rules match. */
    role: string;
    /** An image with `node` in it (the app's own, already loaded on the node). */
    image: string;
    /** `host:port` to connect to. */
    target: string;
}

/**
 * Opens one TCP connection from a throwaway pod and says what happened.
 * A NetworkPolicy drops the packets silently, so a blocked target is a timeout, not a refusal.
 * The pod is deleted whatever happened.
 *
 * @param kubectl - runs kubectl against the rig
 * @param spec - what to probe and as whom
 * @param timing - how often the phase is read and how long the pod may take
 * @returns `OPEN`, `TIMEOUT` or `ERROR <code>`
 * @throws {Error} when the pod ends `Failed`, never ends (the message names its last phase), or ends `Succeeded` with an empty log: the
 *   message carries the phase and the log, so a probe that did not run is never read as a verdict
 */
export const probeFrom = (
    kubectl: Kubectl,
    spec: ProbeSpec,
    timing = DEFAULT_TIMING
): Promise<string> => {
    const [host, port] = spec.target.split(':', 2);
    const pod = `netpol-probe-${spec.name}`;
    // Node's net.connect with a socket timeout: https://nodejs.org/api/net.html#netconnectoptions-connectlistener
    // Every outcome prints its verdict and exits 0, so only a pod that could not start ends Failed.
    const script = `const s=require('node:net').connect({host:'${host}',port:${port},timeout:${String(PROBE_TIMEOUT_S * 1000)}});s.on('connect',()=>{console.log('OPEN');process.exit(0)});s.on('timeout',()=>{console.log('TIMEOUT');process.exit(0)});s.on('error',(e)=>{console.log('ERROR '+e.code);process.exit(0)})`;

    /** The pod's phase once it has ended, else a rejection the poll retries. */
    const ended = (): Promise<string> =>
        kubectl(['get', `pod/${pod}`, '-o', 'jsonpath={.status.phase}']).then((phase) =>
            phase === 'Succeeded' || phase === 'Failed'
                ? phase
                : Promise.reject(new Error(`pod ${pod} is ${phase || 'not reported yet'}`))
        );

    return kubectl([
        'run',
        pod,
        '--restart=Never',
        `--image=${spec.image}`,
        // The image is on the node already; the node has no registry for `localhost/…`.
        '--image-pull-policy=Never',
        `--labels=app.kubernetes.io/name=${spec.role}`,
        // The namespace enforces Pod Security `restricted` (k8s/base/namespace.yaml), which refuses a bare
        // `kubectl run` pod. Same user as the app's own pods (k8s/base/app.yaml). The container's name is
        // the pod's; `strategic` merges the container by that name, where the default `merge` would
        // replace the whole list and drop the image.
        // https://kubernetes.io/docs/concepts/security/pod-security-standards/#restricted
        '--override-type=strategic',
        `--overrides=${JSON.stringify({
            spec: {
                securityContext: {
                    runAsNonRoot: true,
                    runAsUser: 1000,
                    seccompProfile: { type: 'RuntimeDefault' }
                },
                containers: [
                    {
                        name: pod,
                        securityContext: {
                            allowPrivilegeEscalation: false,
                            capabilities: { drop: ['ALL'] }
                        }
                    }
                ]
            }
        })}`,
        '--command',
        '--',
        'node',
        '-e',
        script
    ])
        .then(() => retryUntil(ended, timing.deadlineMs, timing.pollMs))
        .then((phase) =>
            // The log is read for both phases: a Failed pod's log says why.
            kubectl(['logs', `pod/${pod}`]).then((log) => {
                const verdict = log.trim().split('\n').at(-1) ?? '';
                if (phase === 'Succeeded' && verdict !== '') return verdict;
                throw new Error(`probe pod ${pod} ended ${phase}, log: ${log.trim() || '(empty)'}`);
            })
        )
        .finally(() =>
            // `--ignore-not-found`: a pod that never got created is nothing to clean up.
            kubectl(['delete', `pod/${pod}`, '--ignore-not-found', '--wait=false']).then(
                () => undefined
            )
        );
};
