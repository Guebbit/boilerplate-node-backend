/**
 * The live entry's broker gate (`scenarios/support/live-broker.ts`) against a REAL RabbitMQ.
 *
 * A restore must not let a job queued before it run against the restored shop, and the first
 * snapshot must not be taken while a worker still has the build's jobs to do. A mocked `amqplib`
 * could not tell whether `purgeQueue` empties a quorum queue or whether `checkQueue` on a queue
 * nobody declared yet kills the channel; the broker answers both.
 *
 * Needs a broker: see `./support/rabbitmq.ts`.
 *
 * @see docs/build/broker-testing.md#shape-of-the-suite
 */

import amqplib, { type ChannelModel } from 'amqplib';
import { withEnvironmentOverrides, setProcessEnvironment } from '@tests/environment';
import { eventually } from '@tests/eventually';
import { createBrokerGate } from '@scenarios/support/live-broker';
import { BrokerUnavailableError } from '@scenarios/support/demo';
import { retryQueueOf, deadLetterQueueOf } from '@infrastructure/adapters/queue';
import { startRabbitMq, type TestRabbitMq } from './support/rabbitmq';

/** How many outbox rows the stand-in below reports as pending. */
const mockOutbox = { pending: 0 };

/** The outbox is a database concern: its count is set by the case, its relay does nothing. */
jest.mock('@kernel/outbox', () => ({
    relayOutbox: () => Promise.resolve({ published: 0, retried: 0, dead: 0 }),
    outboxEventModel: { countDocuments: () => Promise.resolve(mockOutbox.pending) }
}));

/** The queue the cases fill: any of the worker queues will do. */
const WORK_QUEUE = 'worker.email.send';

/** Short enough that a refusal is quick, long enough for one real poll. */
const GATE_TIMEOUT_MS = 600;

/** Long enough for the two clean looks a quiet broker needs, a settle (20 s) apart. */
const QUIET_TIMEOUT_MS = 30_000;

/**
 * The longest the management API's counts trail a delivery: four of its 5 s statistics ticks,
 * since a quorum queue's stats lag longer.
 */
const STATISTICS_LAG_MS = 20_000;

jest.setTimeout(120_000);

/** The throwaway RabbitMQ the suite runs against. */
let broker: TestRabbitMq;

/** The connection the cases fill queues through. */
let connection: ChannelModel;

beforeAll(() =>
    startRabbitMq()
        .then((started) => {
            broker = started;
            return amqplib.connect(started.url);
        })
        .then((opened) => {
            connection = opened;
        })
);

afterAll(() =>
    connection
        .close()
        .catch(() => undefined)
        .then(() => broker.stop())
);

beforeEach(() => {
    mockOutbox.pending = 0;
    setProcessEnvironment({ E2E_RABBITMQ_MANAGEMENT_URL: broker.managementUrl });
    // Every case starts on an empty broker, whatever the one before left in a queue.
    return onBroker(() => createBrokerGate(QUIET_TIMEOUT_MS).purge());
});

/** Runs `body` with the application pointed at the run's broker. */
const onBroker = <T>(body: () => Promise<T>): Promise<T> =>
    withEnvironmentOverrides({ NODE_RABBITMQ_URL: broker.url }, body);

/** Puts one message on `queue`, declaring it plainly (this vhost is the run's own). */
const queueOne = (queue: string): Promise<void> =>
    connection.createChannel().then((channel) =>
        channel
            .assertQueue(queue, { durable: true })
            .then(() => {
                channel.sendToQueue(queue, Buffer.from('{}'));
            })
            .then(() => channel.close())
    );

/** How many messages wait on `queue`. */
const depthOf = (queue: string): Promise<number> =>
    connection.createChannel().then((channel) =>
        channel
            .checkQueue(queue)
            .then((ok) => ok.messageCount)
            .finally(() => channel.close().catch(() => undefined))
    );

describe('quiesce', () => {
    it('resolves when no queue has ever been declared', () =>
        onBroker(() =>
            expect(createBrokerGate(QUIET_TIMEOUT_MS).quiesce()).resolves.toBeUndefined()
        ));

    it('refuses, naming the queue, while a message waits on a work queue', () =>
        queueOne(WORK_QUEUE).then(() =>
            onBroker(() =>
                expect(createBrokerGate(GATE_TIMEOUT_MS).quiesce()).rejects.toThrow(WORK_QUEUE)
            )
        ));

    it('waits for a retry queue too, since its messages come back', () =>
        queueOne(retryQueueOf(WORK_QUEUE))
            .then(() => depthOf(WORK_QUEUE))
            .then(() =>
                onBroker(() =>
                    expect(createBrokerGate(GATE_TIMEOUT_MS).quiesce()).rejects.toThrow('.retry')
                )
            ));

    it('refuses while an outbox row is still pending, whatever the broker holds', () => {
        mockOutbox.pending = 2;

        return onBroker(() =>
            expect(createBrokerGate(GATE_TIMEOUT_MS).quiesce()).rejects.toThrow(
                'pending outbox rows: 2'
            )
        );
    });
});

describe('purge', () => {
    it('empties the work, retry and dead-letter queues, and then the broker is quiet', async () => {
        const queues = [WORK_QUEUE, retryQueueOf(WORK_QUEUE), deadLetterQueueOf(WORK_QUEUE)];
        await Promise.all(queues.map((queue) => queueOne(queue)));

        await onBroker(() => createBrokerGate(QUIET_TIMEOUT_MS).purge());

        for (const queue of queues) await expect(depthOf(queue)).resolves.toBe(0);
        await onBroker(() =>
            expect(createBrokerGate(QUIET_TIMEOUT_MS).quiesce()).resolves.toBeUndefined()
        );
    });

    it('leaves a queue nobody declared alone, without an error', () =>
        onBroker(() =>
            expect(createBrokerGate(QUIET_TIMEOUT_MS).purge()).resolves.toBeUndefined()
        ));
});

/**
 * Takes one message off `queue` and holds it unacknowledged, the way a worker in the middle of a
 * job does.
 *
 * @returns the way to acknowledge it
 */
const holdOne = (queue: string): Promise<() => Promise<void>> =>
    queueOne(queue)
        .then(() => connection.createChannel())
        .then(
            (channel) =>
                new Promise<() => Promise<void>>((resolve, reject) => {
                    channel
                        .consume(queue, (message) => {
                            if (!message) return;
                            resolve(() => {
                                channel.ack(message);
                                return channel.close();
                            });
                        })
                        .catch(reject);
                })
        );

describe('a job a worker holds', () => {
    it('blocks the quiesce until it is acknowledged', async () => {
        const acknowledge = await holdOne(WORK_QUEUE);

        // Nothing is READY: only the management API can see this one.
        await expect(depthOf(WORK_QUEUE)).resolves.toBe(0);
        await onBroker(() =>
            expect(createBrokerGate(15_000).quiesce()).rejects.toThrow('held by a worker')
        );

        await acknowledge();
        await onBroker(() =>
            expect(createBrokerGate(QUIET_TIMEOUT_MS).quiesce()).resolves.toBeUndefined()
        );
    });

    it('makes a restore wait for it after the purge', async () => {
        const acknowledge = await holdOne(WORK_QUEUE);
        // The management API's count trails by its statistics interval (5 s), up to two of them
        // depending on where the tick falls: wait until it shows the job, not a fixed time.
        await eventually(
            () =>
                broker.management
                    .queue(WORK_QUEUE)
                    .then((queue) => queue.messages_unacknowledged > 0),
            STATISTICS_LAG_MS
        );

        await onBroker(() =>
            expect(createBrokerGate(GATE_TIMEOUT_MS).purge()).rejects.toThrow('still holds')
        );

        await acknowledge();
        await onBroker(() =>
            expect(createBrokerGate(QUIET_TIMEOUT_MS).purge()).resolves.toBeUndefined()
        );
    });
});

describe('a management API that cannot be asked', () => {
    it('refuses to build the gate without its address', () => {
        setProcessEnvironment({ E2E_RABBITMQ_MANAGEMENT_URL: undefined });

        return expect(
            onBroker(() => {
                createBrokerGate();
                return Promise.resolve();
            })
        ).rejects.toThrow('E2E_RABBITMQ_MANAGEMENT_URL');
    });

    it('fails the quiesce and the purge loudly, with no guess', async () => {
        setProcessEnvironment({ E2E_RABBITMQ_MANAGEMENT_URL: 'http://guest:guest@127.0.0.1:1' });

        await onBroker(() =>
            expect(createBrokerGate(QUIET_TIMEOUT_MS).quiesce()).rejects.toBeInstanceOf(
                BrokerUnavailableError
            )
        );
        await onBroker(() =>
            expect(createBrokerGate(QUIET_TIMEOUT_MS).purge()).rejects.toBeInstanceOf(
                BrokerUnavailableError
            )
        );
    });
});

describe('a gate for a switched-off queue', () => {
    it('does nothing and never connects', () =>
        expect(
            withEnvironmentOverrides(
                { NODE_RABBITMQ_URL: 'amqp://127.0.0.1:1', NODE_RABBITMQ_ENABLED: '0' },
                () => {
                    const gate = createBrokerGate(GATE_TIMEOUT_MS);
                    return Promise.all([gate.quiesce(), gate.purge()]);
                }
            )
        ).resolves.toEqual([undefined, undefined]));
});
