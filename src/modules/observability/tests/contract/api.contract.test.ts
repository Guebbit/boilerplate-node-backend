/**
 * @module
 * Contract tests for /observability. Its three JSON endpoints answer shapes built field by
 * field (a hand-assembled health snapshot, a Prometheus-registry overview, an audit page) rather
 * than through a serializer other assertions already constrain — exactly the code that drifts
 * from a spec unnoticed. `GET /events` is an endless SSE stream, read here only up to its first
 * event; `stream.test.ts` owns what the frames say. Every route's refusals are checked too: a
 * 401/403 body is part of the contract a client codes against.
 */

import type { IncomingMessage } from 'node:http';
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs, loginCompleting } from '@tests/http';
import { setCookie } from '@tests/cookies';
import { createAdminUser, createUser, PLAIN_PASSWORD } from '@modules/users/tests/factories';
import { connection } from '@infrastructure/runtime/database';
import { leaseModel } from '@infrastructure/persistence/lease';
import { outboxEventModel } from '@kernel/outbox';
import { currentEnvironment } from '@infrastructure/config/store';
import { eventually } from '@tests/eventually';
import { auditLogService } from '@modules/audit-logs';
import { resolveFigures } from '@kernel/registry';
import { enabledModules } from '../../../../modules';
import { setFigures } from '../../services/figures';

setupTestDb();

/**
 * Read the audit page until the emitted entry has landed in it.
 *
 * The sink is fire-and-forget BY CONTRACT — `audit-logs`' `record()` returns `void` and swallows
 * its own failures, so that a Mongo hiccup cannot turn a rejected login into a 500. There is
 * therefore nothing to await between emitting an entry and reading it back, and a single read
 * would be a race that passes on a fast machine. Polling is what that design costs a test; the
 * alternative — making the sink awaitable — would trade a real production property for a tidier
 * spec.
 */
const pollUntilAudited = async (bearer: string, query: string) => {
    const read = () => api().get(`/observability/audit${query}`).set('Authorization', bearer);
    await eventually(() => read().then((response) => response.body?.items?.length > 0));
    return read();
};

describe('GET /observability/health', () => {
    it('matches the contract for an operator', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api().get('/observability/health').set('Authorization', bearer);

        expect(response.status).toBe(200);
    });

    it('reports the database state the process is actually in', async () => {
        /**
         * `setupTestDb()` has connected, so this is the one assertion that would fail if the
         * snapshot ever stopped reading a live connection and started reporting a constant —
         * which is what a hard-coded 'ready' would look like to every shape check.
         */
        const { bearer } = await authenticateAs('admin');

        const response = await api().get('/observability/health').set('Authorization', bearer);

        expect(connection.readyState).toBe(1);
        expect(response.body.dependencies.database.status).toBe('ready');
    });

    it('describes cache and queue in the same words as the database', async () => {
        /**
         * The point of one vocabulary: a reader does not need to know which of the three is a
         * document store and which is a broker to read the payload.
         *
         * WHICH value each reports is deliberately not asserted — that depends on the `.env` of
         * whoever is running the suite, and a test that demanded a reachable Redis would fail on a
         * laptop for a reason that has nothing to do with the contract. What must hold everywhere
         * is that all three speak the same four words, and that `status` is the honest fold of
         * them. `dependency-health.test.ts` pins the mapping itself, with the state controlled.
         */
        const { bearer } = await authenticateAs('admin');

        const response = await api().get('/observability/health').set('Authorization', bearer);

        const { dependencies, status } = response.body;
        const reported = [dependencies.database, dependencies.cache, dependencies.queue].map(
            (dependency: { status: string }) => dependency.status
        );

        for (const value of reported)
            expect(['ready', 'connecting', 'unavailable', 'disabled']).toContain(value);

        const serving = reported.every(
            (value: string) => value === 'ready' || value === 'disabled'
        );
        expect(status).toBe(serving ? 'ok' : 'degraded');
    });

    it('names the analytics provider AND whether it can deliver', async () => {
        /**
         * Two facts, and neither works alone. A bare boolean could not distinguish "PostHog is
         * unconfigured" from "this deployment uses Umami"; a bare name could not distinguish a
         * working provider from one that warned once at boot and has discarded every event since —
         * which is the most common analytics failure there is, on the endpoint whose stated job is
         * "which part is missing".
         */
        const { bearer } = await authenticateAs('admin');

        const response = await api().get('/observability/health').set('Authorization', bearer);

        const { analytics } = response.body.telemetry;
        expect(typeof analytics.provider).toBe('string');
        expect(typeof analytics.configured).toBe('boolean');
    });

    it("answers `queues` as an array, empty in this test environment's disabled RabbitMQ", async () => {
        /**
         * Never zero-filled by queue name (`ObservabilityHealthQueue`'s own contract): with no
         * broker configured here, `parkedCounts()` reaches none, so this proves the field's shape
         * — a seeded, non-empty case belongs to `queue.test.ts`, where the broker is mocked.
         */
        const { bearer } = await authenticateAs('admin');

        const response = await api().get('/observability/health').set('Authorization', bearer);

        expect(Array.isArray(response.body.queues)).toBe(true);
        expect(response.body.queues).toEqual([]);
    });

    it("reports a seeded lease's real outcome in `jobs`, not just an empty array", async () => {
        /**
         * Every other case in this file hits an empty `leases` collection, which proves the shape
         * is right but not that `jobHealth()` actually reads the collection — a hard-coded `[]`
         * would pass every assertion above too. A real document, written the same way `lease.ts`
         * itself would leave one behind, is what tells the two apart.
         */
        const lastSuccessAt = new Date('2026-01-01T00:00:00.000Z');
        await leaseModel.create({
            _id: 'observability-contract-test.seeded',
            owner: 'seed-owner',
            expiresAt: new Date(0),
            lastSuccessAt,
            lastError: 'temporary outage'
        });

        const { bearer } = await authenticateAs('admin');
        const response = await api().get('/observability/health').set('Authorization', bearer);

        const job = response.body.jobs.find(
            (candidate: { name: string }) => candidate.name === 'observability-contract-test.seeded'
        );
        expect(job).toBeDefined();
        expect(job.lastSuccessAt).toBe(lastSuccessAt.toISOString());
        expect(job.lastError).toBe('temporary outage');
    });

    it('counts the outbox rows still waiting and the rows parked, through `outbox`', async () => {
        /**
         * A pending and a dead row, written the way the relay leaves them: a hard-coded
         * `{ pending: 0, dead: 0 }` would pass the empty-collection cases, and only two different
         * numbers tell a swapped pair of counts from a right one.
         */
        const row = {
            name: 'note.published',
            payload: {},
            aggregateId: 'agg-1',
            // An hour ahead: a relay that runs meanwhile can never pick the pending row up.
            nextAttemptAt: new Date(Date.now() + 60 * 60 * 1000)
        };
        await outboxEventModel.create([
            { ...row, status: 'pending' },
            { ...row, status: 'dead', lastError: 'consumer down' },
            { ...row, status: 'dead', lastError: 'consumer down' }
        ]);

        const { bearer } = await authenticateAs('admin');
        const response = await api().get('/observability/health').set('Authorization', bearer);

        expect(response.body.outbox).toEqual({ pending: 1, dead: 2 });
    });
});

describe('GET /observability/metrics/overview', () => {
    it('matches the contract for an operator', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .get('/observability/metrics/overview')
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
    });

    it('answers a full shape even for counters no module in this build owns', async () => {
        /**
         * `readCounter` returns [] for an absent metric and the overview reports zero for that
         * row — which is what lets this module survive the deletion of the domains it reports on.
         * The contract requires the keys either way, so their absence would be a 500, not a
         * smaller body.
         */
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .get('/observability/metrics/overview')
            .set('Authorization', bearer);

        expect(typeof response.body.http.totalRequests).toBe('number');
        /**
         * `auth.*` is read out of counters `account` owns, by name. This suite has signed in, so
         * `loginSuccess` is a real count, not the zero an unread counter would give.
         */
        expect(response.body.auth.loginSuccess).toBeGreaterThan(0);
    });

    describe('the totals other modules add', () => {
        /** Every module in this build declares its own, so the answer is whatever they declare. */
        const declared = Object.keys(resolveFigures(enabledModules));

        afterEach(() => setFigures(resolveFigures(enabledModules)));

        it('answers each declared figure, in order, and no `business` block', async () => {
            const { bearer } = await authenticateAs('admin');

            const response = await api()
                .get('/observability/metrics/overview')
                .set('Authorization', bearer);

            expect(response.status).toBe(200);
            expect(response.body).not.toHaveProperty('business');
            // No module adds a total: the member is absent, never `[]`.
            const answered = response.body.figures as { key: string; value?: number }[] | undefined;
            expect(answered?.map(({ key }) => key)).toEqual(
                declared.length > 0 ? declared : undefined
            );
            for (const figure of answered ?? []) expect(typeof figure.value).toBe('number');
        });

        it('answers a figure that cannot be read as its key alone, and keeps answering', async () => {
            setFigures(
                resolveFigures([
                    {
                        name: 'broken',
                        figures: {
                            total: () => Promise.reject(new Error('mongod killed the query'))
                        },
                        personalData: 'none'
                    }
                ])
            );
            const { bearer } = await authenticateAs('admin');

            const response = await api()
                .get('/observability/metrics/overview')
                .set('Authorization', bearer);

            expect(response.status).toBe(200);
            expect(response.body.figures).toEqual([{ key: 'broken.total' }]);
            expect(typeof response.body.http.totalRequests).toBe('number');
        });
    });
});

describe('GET /observability/audit', () => {
    it('matches the contract for an empty log', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api().get('/observability/audit').set('Authorization', bearer);

        expect(response.status).toBe(200);
    });

    it('matches the contract for a log holding rows, narrowed by outcome', async () => {
        const { bearer } = await authenticateAs('admin');
        /**
         * A REAL failed login rather than a synthetic entry. `account/audit.ts` owns `auth.login`,
         * and `outcome: 'failure'` is what this filter narrows by — a test that drives the
         * endpoint that emits is worth more than one that writes the row it then reads.
         */
        await api().post('/account/login').send({ email: 'nobody@example.com', password: 'wrong' });

        const response = await pollUntilAudited(bearer, '?outcome=failure&pageSize=10');

        expect(response.status).toBe(200);
        expect(response.body.items.length).toBeGreaterThan(0);
        for (const entry of response.body.items) expect(entry.outcome).toBe('failure');
        /**
         * The page's own meta, not a bare count: `totalItems` is every failure matching the
         * filter, and `totalPages` is how many requests reach the rest of them.
         */
        expect(response.body.meta.totalItems).toBeGreaterThan(0);
        expect(response.body.meta.pageSize).toBe(10);
    });

    it('refuses a page size the contract does not allow', async () => {
        /**
         * `maximum: 100`, answered with a 422 rather than a quietly smaller page — this endpoint
         * pages, so an out-of-range page size is a broken request like anywhere else.
         */
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .get('/observability/audit?pageSize=5000')
            .set('Authorization', bearer);

        expect(response.status).toBe(422);
    });

    it('matches the error contract for an unparseable `since`', async () => {
        /**
         * The one input this endpoint validates itself: a bad date reaching Mongo as `Invalid
         * Date` filters nothing rather than erroring, so the page would look complete and be
         * wrong.
         */
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .get('/observability/audit?since=yesterday')
            .set('Authorization', bearer);

        expect(response.status).toBe(422);
    });

    it('narrows to the older incident when `until` is given', async () => {
        const { bearer } = await authenticateAs('admin');
        const incident = {
            actorUserId: 'user-1',
            actorRole: 'user' as const,
            actorScope: 'tenant' as const,
            action: 'security.forbidden' as const,
            outcome: 'failure' as const,
            level: 'warn' as const
        };
        // Instants from now, never fixed dates: the TTL index drops a row older than the retention.
        const hour = 60 * 60 * 1000;
        const older = new Date(Date.now() - 3 * hour);
        const until = new Date(Date.now() - 2 * hour);
        auditLogService.record({ ...incident, timestamp: older });
        auditLogService.record({ ...incident, timestamp: new Date(Date.now() - hour) });
        // The sink is fire-and-forget: wait until both rows are readable before narrowing.
        await eventually(() =>
            api()
                .get('/observability/audit?action=security.forbidden')
                .set('Authorization', bearer)
                .then((response) => response.body?.items?.length >= 2)
        );

        const response = await api()
            .get(`/observability/audit?action=security.forbidden&until=${until.toISOString()}`)
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toHaveLength(1);
        expect(response.body.items[0].timestamp).toBe(older.toISOString());
    });

    it('422s an unparseable `until`', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .get('/observability/audit?until=yesterday')
            .set('Authorization', bearer);

        expect(response.status).toBe(422);
    });

    it('422s a since filter that is date-only, missing the required time', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .get('/observability/audit?since=2026-01-01')
            .set('Authorization', bearer);

        expect(response.status).toBe(422);
    });

    it('422s an outcome outside success/failure instead of matching every row', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .get('/observability/audit?outcome=bogus')
            .set('Authorization', bearer);

        expect(response.status).toBe(422);
    });
});

/**
 * Reads an endless SSE response up to its first event, then hangs up — supertest would otherwise
 * wait for an end that never comes.
 */
const untilFirstEvent = (
    response: unknown,
    callback: (error: Error | null, body: string) => void
) => {
    // supertest hands its raw response over as `unknown`; it is the node stream.
    const stream = response as IncomingMessage;
    let text = '';
    let settled = false;
    const finish = () => {
        if (settled) return;
        settled = true;
        callback(null, text);
    };
    stream.on('data', (chunk: Buffer) => {
        text += chunk.toString();
        if (text.includes('data: ')) stream.destroy();
    });
    stream.on('close', finish);
    stream.on('end', finish);
};

/**
 * The `jwt` session cookie a real login sets — the only credential `EventSource` can carry.
 *
 * @param role - `admin` holds the observability key (as the installation operator), `customer` not
 */
const sessionCookie = async (role: 'admin' | 'customer') => {
    const identity = { email: `sse-${role}@example.com`, username: `sse-${role}` };
    const user = await (role === 'admin'
        ? createAdminUser(identity)
        : createUser(identity, 'customer'));
    const login = await loginCompleting(user.email, PLAIN_PASSWORD);
    return `__Host-session=${/^__Host-session=([^;]+)/.exec(setCookie(login, '__Host-session') ?? '')?.[1] ?? ''}`;
};

describe('GET /observability/events', () => {
    it('matches the contract for an operator session: an event stream', async () => {
        const response = await api()
            .get('/observability/events')
            .set('Cookie', await sessionCookie('admin'))
            .buffer(true)
            .parse(untilFirstEvent);

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('text/event-stream');
        // The first thing a client sees is a snapshot of the service's own metrics.
        expect(response.body).toContain('event: observability.metrics.snapshot');
        expect(response.body).toContain('data: ');
    });

    it('matches the error contract with no session', async () => {
        const response = await api().get('/observability/events');

        expect(response.status).toBe(401);
    });

    it('matches the error contract for a session without the observability key', async () => {
        const response = await api()
            .get('/observability/events')
            .set('Cookie', await sessionCookie('customer'));

        expect(response.status).toBe(403);
    });
});

describe('GET /observability/metrics', () => {
    it('answers the Prometheus exposition to the configured scraper', async () => {
        const response = await api()
            .get('/observability/metrics')
            .set('Authorization', `Bearer ${currentEnvironment().NODE_METRICS_TOKEN ?? ''}`);

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('text/plain');
        expect(response.text).toContain('http_requests_total');
        expect(response.text).toContain('process_uptime_seconds');
    });

    it('matches the error contract for a user bearer, which is not a scrape token', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api().get('/observability/metrics').set('Authorization', bearer);

        expect(response.status).toBe(401);
    });
});
