import { probeFrom, type Kubectl } from '../../../k8s/probe';

/** What the fake cluster answers for one probe pod. */
interface FakePod {
    /** Phases `kubectl get` reports in turn; the last one repeats. */
    phases: string[];
    /** What `kubectl logs` prints. */
    log: string;
}

/**
 * A kubectl that records every call and answers like a cluster would for one pod.
 *
 * @param pod - how the pod behaves
 */
const fakeKubectl = (pod: FakePod) => {
    const calls: string[][] = [];
    let polled = 0;
    const run: Kubectl = (arguments_) => {
        calls.push(arguments_);
        switch (arguments_[0]) {
            case 'get': {
                const phase = pod.phases[Math.min(polled, pod.phases.length - 1)] ?? '';
                polled++;
                return Promise.resolve(phase);
            }
            case 'logs': {
                return Promise.resolve(pod.log);
            }
            default: {
                return Promise.resolve('');
            }
        }
    };
    return { run, calls };
};

/** A probe of the cron role towards mongo, the shape the drill uses. */
const spec = {
    name: 'x-0',
    role: 'cron',
    image: 'localhost/app:rig',
    target: 'mongo:27017'
};

/** Polls every millisecond and gives a pod 50 ms, so a stuck one fails fast. */
const fast = { pollMs: 1, deadlineMs: 50 };

describe('probeFrom', () => {
    it('runs the pod detached, waits for it to end, reads its log and deletes it', () => {
        const kubectl = fakeKubectl({ phases: ['Pending', 'Running', 'Succeeded'], log: 'OPEN\n' });

        return probeFrom(kubectl.run, spec, fast).then((verdict) => {
            expect(verdict).toBe('OPEN');
            expect(kubectl.calls.map(([verb]) => verb)).toEqual([
                'run',
                'get',
                'get',
                'get',
                'logs',
                'delete'
            ]);
            expect(kubectl.calls[0]).not.toContain('-i');
            expect(kubectl.calls[0]).not.toContain('--rm');
            expect(kubectl.calls[0]).toContain('--labels=app.kubernetes.io/name=cron');
        });
    });

    it('creates a pod the restricted Pod Security level admits', () => {
        const kubectl = fakeKubectl({ phases: ['Succeeded'], log: 'OPEN\n' });

        return probeFrom(kubectl.run, spec, fast).then(() => {
            const overrides = kubectl.calls[0]?.find((argument) =>
                argument.startsWith('--overrides=')
            );
            const pod: unknown = JSON.parse(overrides?.slice('--overrides='.length) ?? '{}');

            expect(pod).toMatchObject({
                spec: {
                    securityContext: {
                        runAsNonRoot: true,
                        seccompProfile: { type: 'RuntimeDefault' }
                    },
                    containers: [
                        {
                            name: 'netpol-probe-x-0',
                            securityContext: {
                                allowPrivilegeEscalation: false,
                                capabilities: { drop: ['ALL'] }
                            }
                        }
                    ]
                }
            });
        });
    });

    it('returns the last log line, so a probe that printed a warning first still has its verdict', () => {
        const kubectl = fakeKubectl({ phases: ['Succeeded'], log: 'warning\nTIMEOUT\n' });

        return expect(probeFrom(kubectl.run, spec, fast)).resolves.toBe('TIMEOUT');
    });

    it('reports a pod that ends Failed with its phase and log, never as empty output', () => {
        const kubectl = fakeKubectl({ phases: ['Running', 'Failed'], log: 'node: not found' });

        return expect(probeFrom(kubectl.run, spec, fast))
            .rejects.toThrow(/ended Failed, log: node: not found/u)
            .then(() => {
                expect(kubectl.calls.at(-1)?.[0]).toBe('delete');
            });
    });

    it('refuses an empty log after Succeeded and still deletes the pod', () => {
        const kubectl = fakeKubectl({ phases: ['Succeeded'], log: '' });

        return expect(probeFrom(kubectl.run, spec, fast))
            .rejects.toThrow(/ended Succeeded, log: \(empty\)/u)
            .then(() => {
                expect(kubectl.calls.at(-1)).toContain('--ignore-not-found');
            });
    });

    it('gives up on a pod that never ends, naming its last phase, and still deletes it', () => {
        const kubectl = fakeKubectl({ phases: ['Pending', 'Running'], log: '' });

        return expect(probeFrom(kubectl.run, spec, fast))
            .rejects.toThrow(/is Running/u)
            .then(() => {
                expect(kubectl.calls.at(-1)?.[0]).toBe('delete');
                expect(kubectl.calls.some(([verb]) => verb === 'logs')).toBe(false);
            });
    });
});
