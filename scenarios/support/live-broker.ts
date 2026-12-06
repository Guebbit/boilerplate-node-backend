/**
 * @module
 * The live entry's view of RabbitMQ: wait until nothing is queued, and empty every queue.
 *
 * Why it exists: the demo is built once at boot and replayed by every `POST /__test/restore`
 * ({@link ./demo}). The build queues mail and image jobs, and a worker takes them a moment later.
 * A snapshot taken before that moment would hold rows a worker then rewrites, and a restore would
 * leave the previous spec's jobs behind to run against the restored demo. So the build waits for
 * the broker to go quiet before it is captured, and a restore empties the broker before it
 * writes the rows back.
 *
 * Needs:    a worker beside the server (`npm run e2e:worker`); with none, the wait times out.
 * Counts:   "ready" messages over AMQP, and "unacknowledged" ones (a job a worker holds right now)
 *           from the management API, `E2E_RABBITMQ_MANAGEMENT_URL`. Without that URL the gate
 *           refuses to be built, and an unreachable API fails the wait or the restore (503): a
 *           guess at "nothing is running" is exactly the race this file exists to close.
 * Window:   ACCEPTED LIMIT, up to ~10 s on a restore.
 *   Cause:   the management API's counts lag by its statistics interval (5 s by default; a
 *            delivery shows within two ticks, measured 4-8 s, more on a quorum queue; the
 *            official image cannot be started with a shorter one under rootless podman).
 *   Symptom: a job a worker took less than ~10 s before a restore reads as "held: 0", so the
 *            restore can go ahead and the job's mail or row can appear AFTER it.
 *   Covered: the boot wait asks twice, 20 s apart, so it does not have the window.
 *   Not fixed: closing it needs the worker to report its own in-flight count, a `src/` change.
 * Door:     `scenarios/` only. `src/` exposes no queue depth or purge, and gains none for this.
 */

import { setTimeout as sleep } from 'node:timers/promises';
import amqplib, { type ChannelModel } from 'amqplib';
import { z } from 'zod';
import { queueConfig } from '@infrastructure/adapters/config';
import { deadLetterQueueOf, retryQueueOf } from '@infrastructure/adapters/queue';
import { relayOutbox, outboxEventModel } from '@kernel/outbox';
import { WORKER_CHANNELS } from '@types';
import { BrokerUnavailableError, type BrokerGate } from './demo';

/** How long the boot waits for the broker and the outbox to go quiet before it gives up. */
const QUIESCE_TIMEOUT_MS = 120_000;

/** Pause between two looks at the broker. */
const POLL_MS = 250;

/**
 * Two clean looks at the boot wait must be this far apart: longer than the management API's
 * default statistics interval (5 s) four times over: the work queues are quorum queues, whose
 * stats lag about two intervals plus slack. A delivery the first look missed shows in the second.
 */
const SETTLE_MS = 20_000;

/** Longest the management API may take to answer one request. */
const MANAGEMENT_TIMEOUT_MS = 5000;

/** AMQP's "no such queue" reply code. https://www.rabbitmq.com/docs/amqp-0-9-1-reference#constants */
const NOT_FOUND = 404;

/**
 * The broker's URL as the application builds it, or `undefined` when the queue is switched off.
 * The same two modes as `queue.ts`' own (a ready URL, or host, port and credentials); that one is
 * private, and exporting it from `src/` for a test harness is not worth the surface.
 */
const brokerUrl = (): string | undefined => {
    const config = queueConfig();
    if (!config.NODE_RABBITMQ_ENABLED) return undefined;
    if (config.NODE_RABBITMQ_URL) return config.NODE_RABBITMQ_URL;
    if (!config.NODE_RABBITMQ_PORT) return undefined;
    const user = encodeURIComponent(config.NODE_RABBITMQ_USER);
    const password = encodeURIComponent(config.NODE_RABBITMQ_PASSWORD);
    return `amqp://${user}:${password}@${config.NODE_RABBITMQ_HOST}:${String(config.NODE_RABBITMQ_PORT)}`;
};

/** Every work queue, with the retry queue that holds its failures and the one that parks them. */
const workQueues = (): { work: string[]; waiting: string[]; parked: string[] } => {
    const work = Object.values(WORKER_CHANNELS);
    return {
        work,
        waiting: work.map((queue) => retryQueueOf(queue)),
        parked: work.map((queue) => deadLetterQueueOf(queue))
    };
};

/**
 * Run one queue operation on a channel of its own, and read "the queue does not exist" as `fallback`.
 *
 * A channel per call, because the broker closes a channel that asked about a missing queue, and a
 * queue nobody has published to yet is a normal state here, not an error.
 *
 * @param connection - the open broker connection
 * @param operate - the call to make, e.g. `channel.checkQueue(name)`
 * @param fallback - what a missing queue answers
 * @returns what `operate` resolved to, or `fallback` for a missing queue
 * @throws {Error} anything but a missing queue
 */
const onChannel = <T>(
    connection: ChannelModel,
    operate: (channel: Awaited<ReturnType<ChannelModel['createChannel']>>) => Promise<T>,
    fallback: T
): Promise<T> =>
    connection.createChannel().then((channel) => {
        /**
         * The broker closes a channel that named a missing queue and emits `error` on it. With no
         * listener that throws inside the connection's frame handler and stalls every channel on it;
         * the same failure also rejects the call below, which is where it is read.
         */
        channel.on('error', () => undefined);
        return operate(channel)
            .catch((error: unknown) => {
                if ((error as { code?: number }).code === NOT_FOUND) return fallback;
                throw error;
            })
            .finally(() => {
                channel.close().catch(() => undefined);
            });
    });

/**
 * Messages waiting in each of `queues`.
 *
 * @param connection - the open broker connection
 * @param queues - queue names
 * @returns the queues that are not empty, with their depth
 */
const nonEmpty = (
    connection: ChannelModel,
    queues: readonly string[]
): Promise<{ queue: string; depth: number }[]> =>
    Promise.all(
        queues.map((queue) =>
            onChannel(connection, (channel) => channel.checkQueue(queue), {
                queue,
                messageCount: 0,
                consumerCount: 0
            }).then(({ messageCount }) => ({ queue, depth: messageCount }))
        )
    ).then((depths) => depths.filter(({ depth }) => depth > 0));

/**
 * Open a connection, use it, close it. A restore is rare enough that a connection per call is
 * simpler than one that has to survive a broker restart.
 *
 * @param use - what to do with the connection
 * @returns whatever `use` resolved to
 */
const withConnection = <T>(
    url: string,
    use: (connection: ChannelModel) => Promise<T>
): Promise<T> =>
    // https://amqp-node.github.io/amqplib/channel_api.html#connect
    amqplib
        .connect(url)
        .then((connection) =>
            use(connection).finally(() => connection.close().catch(() => undefined))
        );

/** Where the management API is, who may ask, and which vhost the application's queues live in. */
interface ManagementTarget {
    /** `http://host:15672`, without credentials. */
    origin: string;
    /** The `Authorization` header value; `fetch` refuses credentials embedded in a URL. */
    authorization: string;
    /** The vhost named by the AMQP URL (`/` when it names none). */
    vhost: string;
}

/**
 * The management API's address, read from `E2E_RABBITMQ_MANAGEMENT_URL` (`http://user:pass@host:15672`).
 *
 * @param amqpUrl - the broker URL the application uses, for its vhost
 * @throws {Error} when the variable is unset or not a URL: the gate cannot count what it cannot see
 */
const managementTarget = (amqpUrl: string): ManagementTarget => {
    const raw = process.env.E2E_RABBITMQ_MANAGEMENT_URL?.trim();
    if (!raw)
        throw new Error(
            'live entry: E2E_RABBITMQ_MANAGEMENT_URL is not set (http://user:pass@host:15672). ' +
                'The gate reads the jobs a worker holds from the RabbitMQ management API.'
        );
    const management = new URL(raw);
    const credentials = `${decodeURIComponent(management.username)}:${decodeURIComponent(management.password)}`;
    return {
        origin: management.origin,
        authorization: `Basic ${Buffer.from(credentials).toString('base64')}`,
        vhost: decodeURIComponent(new URL(amqpUrl).pathname.slice(1)) || '/'
    };
};

/** The one column of `GET /api/queues/{vhost}` this reads; a queue with no statistics yet has none. */
const QUEUE_LIST = z.array(
    z
        .object({ name: z.string(), messages_unacknowledged: z.number().optional() })
        // The broker's snake_case column, read once into this file's own shape.
        .transform((row) => ({ name: row.name, held: row.messages_unacknowledged ?? 0 }))
);

/**
 * Jobs a worker holds right now (delivered, not yet acknowledged), per queue.
 * https://www.rabbitmq.com/docs/http-api-reference#get-api-queues-vhost
 *
 * @param target - the management API
 * @param queues - the queue names to look at
 * @returns the queues holding at least one, with their count
 * @throws {BrokerUnavailableError} when the API does not answer, refuses, or answers something else
 */
const unacknowledged = (
    target: ManagementTarget,
    queues: readonly string[]
): Promise<{ queue: string; depth: number }[]> =>
    fetch(
        `${target.origin}/api/queues/${encodeURIComponent(target.vhost)}?columns=name,messages_unacknowledged`,
        {
            headers: { authorization: target.authorization },
            signal: AbortSignal.timeout(MANAGEMENT_TIMEOUT_MS)
        }
    )
        .catch((error: unknown) => {
            throw new BrokerUnavailableError('the RabbitMQ management API did not answer', error);
        })
        .then((response) => {
            if (!response.ok)
                throw new BrokerUnavailableError(
                    `the RabbitMQ management API answered ${String(response.status)}`
                );
            return response.json();
        })
        .then((body) => QUEUE_LIST.parse(body))
        .then((list) =>
            list
                .filter(({ name, held }) => queues.includes(name) && held > 0)
                .map(({ name, held }) => ({ queue: name, depth: held }))
        );

/**
 * Pending outbox rows: events written by the build that no relay has published yet.
 * `relayOutbox` is the outbox's own sweep; running it here makes the wait deterministic instead of
 * depending on the cron job that is not running in this entry.
 */
const pendingOutbox = (): Promise<number> =>
    relayOutbox().then(() => outboxEventModel.countDocuments({ status: 'pending' }));

/**
 * The broker gate for the live entry; a no-op when the queue is switched off.
 *
 * @param timeoutMs - how long {@link BrokerGate.quiesce} waits before it fails the boot
 * @returns the two halves {@link ./demo}'s `installDemo` calls around a build and a restore
 * @throws {Error} when the queue is on and `E2E_RABBITMQ_MANAGEMENT_URL` is not set
 */
export const createBrokerGate = (timeoutMs: number = QUIESCE_TIMEOUT_MS): BrokerGate => {
    const url = brokerUrl();
    if (!url) return { quiesce: () => Promise.resolve(), purge: () => Promise.resolve() };

    const target = managementTarget(url);
    const { work, waiting, parked } = workQueues();
    const working = [...work, ...waiting];

    return {
        quiesce: () =>
            withConnection(url, (connection) => {
                const deadline = Date.now() + timeoutMs;
                const poll = (cleanLooks: number): Promise<void> =>
                    Promise.all([
                        nonEmpty(connection, working),
                        unacknowledged(target, working),
                        pendingOutbox()
                    ]).then(([ready, held, pending]) => {
                        const clean = ready.length === 0 && held.length === 0 && pending === 0;
                        if (clean && cleanLooks >= 1) return undefined;
                        if (Date.now() > deadline)
                            throw new Error(
                                `live entry: the build left work behind after ${String(timeoutMs)} ms ` +
                                    `(ready: ${JSON.stringify(ready)}, held by a worker: ${JSON.stringify(held)}, ` +
                                    `pending outbox rows: ${String(pending)}). Is \`npm run e2e:worker\` running?`
                            );
                        return sleep(clean ? SETTLE_MS : POLL_MS).then(() =>
                            poll(clean ? cleanLooks + 1 : 0)
                        );
                    });
                return poll(0);
            }),
        purge: () =>
            withConnection(url, (connection) =>
                Promise.all(
                    [...work, ...waiting, ...parked].map((queue) =>
                        onChannel(connection, (channel) => channel.purgeQueue(queue), undefined)
                    )
                )
            ).then(() => {
                // Purging takes the READY messages; a job a worker already holds runs to its end first.
                const deadline = Date.now() + timeoutMs;
                const drained = (): Promise<void> =>
                    unacknowledged(target, working).then((held) => {
                        if (held.length === 0) return undefined;
                        if (Date.now() > deadline)
                            throw new Error(
                                `live entry: a worker still holds ${JSON.stringify(held)} after ${String(timeoutMs)} ms`
                            );
                        return sleep(POLL_MS / 2).then(drained);
                    });
                return drained();
            })
    };
};
