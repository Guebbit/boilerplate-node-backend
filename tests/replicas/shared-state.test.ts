/**
 * @module
 * Two pieces of state that must live in the stores, not in a copy: the rate-limit budget and the
 * idempotency ledger. (The empty tier has no session: the admin key carries none.) Each is invisible to a one-process test, because one
 * process cannot tell a shared counter from a private one.
 *
 * Every case ends on a control that fails when the rig is broken: the proxy's spread shows at
 * least two copies answered, or the assertion is about a second copy by name, so "shared" cannot
 * be the answer of a single copy doing all the work.
 *
 * @see docs/build/replicas-testing.md#the-multi-copy-suite
 */

import { containerEngineAvailable } from '@tests/container-engine';
import { startRedis, type TestRedis } from './support/redis';
import { ADMIN_KEY, call, jsonHeaders } from './support/client';
import { BOOT_TIMEOUT_MS, withReplicas } from './support/copies';

/** Copies behind the proxy. */
const COPIES = 3;

/** Copies boot one after another, each within its own deadline; the margin covers a Redis pull. */
jest.setTimeout(COPIES * BOOT_TIMEOUT_MS + 120_000);

/** A note body the contract accepts: the write two copies race on. */
const NOTE = { title: 'Raced', body: 'Sent to two copies with one Idempotency-Key' };

/**
 * Counters live under a prefix unique per run: a shared Redis remembers, and a second run inside
 * the window would start against a budget the first had already spent.
 */
const keyPrefix = () => `replicas-test-${String(process.pid)}-${String(Date.now())}`;

describe('state shared by every copy', () => {
    let redis: TestRedis;

    beforeAll(() => {
        if (!containerEngineAvailable() && !process.env.NODE_TEST_REDIS_URL)
            throw new Error(
                'The replicas suite needs a Redis. Start one and set NODE_TEST_REDIS_URL, or make ' +
                    'a container engine available (CONTAINER_ENGINE, default podman). It refuses to ' +
                    'skip: a shared budget nobody checked is what it exists for.'
            );
        return startRedis().then((started) => {
            redis = started;
        });
    });

    afterAll(() => redis.stop());

    it('spends one rate-limit budget across every copy', () => {
        const limit = 5;
        const burst = 30;
        return withReplicas(
            {
                count: COPIES,
                env: {
                    NODE_RATE_LIMIT_REDIS_URL: redis.url,
                    NODE_RATE_LIMIT_REDIS_PREFIX: keyPrefix(),
                    NODE_RATE_LIMIT_MAX: String(limit),
                    NODE_RATE_LIMIT_WINDOW_MS: '60000'
                }
            },
            (replicas) =>
                Promise.all(
                    Array.from({ length: burst }, () =>
                        call(`http://127.0.0.1:${String(replicas.proxy.port)}`, '/').then(
                            (answer) => answer.status
                        )
                    )
                ).then((statuses) => {
                    expect(statuses.filter((status) => status === 200)).toHaveLength(limit);
                    expect(statuses.filter((status) => status === 429)).toHaveLength(burst - limit);
                    // The control: one copy doing all the work also spends exactly one budget.
                    expect(replicas.proxy.servedBy().size).toBeGreaterThanOrEqual(2);
                })
        );
    });

    it('runs one write once when the same Idempotency-Key reaches two copies at once', () =>
        withReplicas({ count: COPIES, env: { NODE_ADMIN_KEY: ADMIN_KEY } }, (replicas) => {
            const bearer = ADMIN_KEY;
            return Promise.resolve().then(async () => {
                const send = (index: number) =>
                    call(replicas.direct(index), '/notes', {
                        method: 'POST',
                        headers: {
                            ...jsonHeaders(bearer),
                            'idempotency-key': 'same-key-on-two-copies'
                        },
                        body: JSON.stringify(NOTE)
                    });
                const [first, second] = await Promise.all([send(0), send(1)]);

                // One ran (201, not a replay); the other either replayed it or was told it is in flight.
                const executed = [first, second].filter(
                    (answer) => answer.status === 201 && !answer.replayed
                );
                expect(executed).toHaveLength(1);
                const other = executed[0] === first ? second : first;
                expect(other.replayed || other.status === 409).toBe(true);

                // The side effect: one note, not two.
                const list = await call(replicas.direct(2), '/notes', {
                    headers: jsonHeaders(bearer)
                });
                // Narrowing: the contract's list answer carries `items`.
                const { items } = list.body as { items: unknown[] };
                expect(items).toHaveLength(1);
            });
        }));
});
