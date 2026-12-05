/**
 * @module
 * The transactional outbox: a domain event written in the SAME Mongo transaction as the state
 * change it announces, and published afterwards by a relay. The in-process bus (`./events`) has
 * no durability; this is the durable path for an event that must not be lost.
 *
 * Guarantee:  at-least-once. The relay marks a row published only after every consumer returned.
 *             A crash in between re-dispatches it, so a consumer where a duplicate does harm
 *             (stock, money, webhook fan-out) dedupes on `meta.eventId`; a mail may repeat.
 * Ordering:   per aggregate. An aggregate's oldest unpublished row blocks its later ones.
 * Failure:    retried with exponential backoff, parked as `dead` after the last attempt.
 *             A dead row never blocks its aggregate.
 * Relayers:   the writer nudges one right after commit (fast path), and `sweep:outbox` runs one
 *             on its schedule (the backstop). Both are safe together — a row is claimed by a lease,
 *             and each claim carries its own `leaseToken`: a relay whose lease lapsed mid-dispatch
 *             finds the token changed, writes nothing and counts nothing (a warning is logged).
 *
 * @see docs/understand/outbox.md#using-it
 */

import { randomUUID } from 'node:crypto';
import mongoose, { model, Schema } from 'mongoose';
import type { ClientSession, Document, Model } from 'mongoose';
import { extractErrorMessage } from '@guebbit/js-toolkit';
import { logger } from '@infrastructure/adapters/logger';
import {
    outboxEventsDeadTotal,
    outboxEventsPublishedTotal,
    outboxEventsRetriedTotal,
    setOutboxPendingReader
} from '@infrastructure/observability/metrics-outbox';
import { domainEventsWired, emitDomainEvent } from './events';
import {
    DOMAIN_EVENT_NAMES,
    DOMAIN_EVENT_SCHEMAS,
    type DomainEventMap,
    type DomainEventName
} from '@types';
import { outboxConfig } from '@kernel/config';
import { outboxRuleData } from './outbox.generated';
import { applySerialization } from '@infrastructure/persistence/serialize';
import { withTransaction } from '@infrastructure/runtime/database';
import { DAY_SECONDS } from '@domain-primitives/time';

/**
 * See the `outbox.event_dead` channel in `shared/contracts/asyncapi.domain-events.yaml`: a plain
 * in-process emit, not an outbox row, because a row about the outbox could itself die and loop.
 */
export const OUTBOX_EVENT_DEAD = 'outbox.event_dead';

/** Every state an outbox row can be in — the schema's `enum`, and the source of {@link OutboxStatus}. */
const OUTBOX_STATUSES = ['pending', 'published', 'dead'] as const;

/** Where an outbox row is in its life. `dead` is terminal and needs an operator. */
export type OutboxStatus = (typeof OUTBOX_STATUSES)[number];

/** One stored outbox row. */
export interface OutboxEventDocument extends Document {
    /** The domain event's name (`note.published`). */
    name: string;
    /** The domain event's payload, exactly as `emitDomainEvent` will receive it. */
    payload: unknown;
    /** What the event is about (the aggregate id). Rows sharing it are dispatched in write order. */
    aggregateId: string;
    status: OutboxStatus;
    /** Dispatch attempts that failed so far. */
    attempts: number;
    /** Not dispatched before this. Moves out with each failure, so backoff needs no timer. */
    nextAttemptAt: Date;
    /** A relay's claim on the row. Expires on its own, so a crashed relay frees it. */
    lockedUntil?: Date;
    /** Random per claim. Every result write must carry it, so a stale claim's write misses. */
    leaseToken?: string;
    lastError?: string;
    /** Set on publish; the TTL index below reads it to clean published rows. */
    publishedAt?: Date;
    createdAt: Date;
}

/** Mongoose model type for {@link OutboxEventDocument}. */
export type OutboxEventModel = Model<OutboxEventDocument>;

/** Outbox collection schema. */
const outboxEventSchema = new Schema<OutboxEventDocument, OutboxEventModel>(
    {
        name: { type: String, required: true },
        payload: { type: Schema.Types.Mixed, required: true },
        aggregateId: { type: String, required: true },
        status: { type: String, enum: [...OUTBOX_STATUSES], default: 'pending' },
        attempts: { type: Number, default: 0 },
        nextAttemptAt: { type: Date, required: true },
        lockedUntil: { type: Date },
        leaseToken: { type: String },
        lastError: { type: String },
        publishedAt: { type: Date }
    },
    {
        timestamps: { createdAt: true, updatedAt: false },
        /**
         * Mongoose drops an empty object on save by default. A payload's `{}` is a fact (a
         * hard-deleted record has no translated fields), and the row would then fail its own schema.
         * https://mongoosejs.com/docs/guide.html#minimize
         */
        minimize: false
    }
);

/**
 * Wire shape: the claim's token is relay bookkeeping, never a fact about the event, so a
 * serialized row (`toJSON`) does not carry it.
 */
applySerialization(outboxEventSchema, { omit: ['leaseToken'] });

/**
 * Days a PUBLISHED row is kept before Mongo's TTL index removes it. Dead rows have no
 * `publishedAt`, so they stay until an operator deals with them.
 */
const outboxRetentionDays = outboxConfig().NODE_OUTBOX_RETENTION_DAYS;

/**
 * The relay's read: pending rows in write order, grouped by aggregate.
 */
outboxEventSchema.index({ status: 1, createdAt: 1, _id: 1 });

/**
 * Cleanup of published rows. Same caveat as every TTL index here: changing
 * `NODE_OUTBOX_RETENTION_DAYS` and restarting fails the boot until `npm run db:sync` rebuilds it.
 */
outboxEventSchema.index(
    { publishedAt: 1 },
    { expireAfterSeconds: outboxRetentionDays * DAY_SECONDS }
);

/** Outbox model entrypoint. Collection `outboxevents`. */
export const outboxEventModel = model<OutboxEventDocument, OutboxEventModel>(
    'OutboxEvent',
    outboxEventSchema
);

/**
 * Wait before the next dispatch after `failedAttempts` failures: 5s, 10s, 20s ... capped at
 * `backoffCapMs` (`outbox.generated.ts`).
 * No jitter: the rows are claimed one aggregate at a time, so there is no herd to spread.
 *
 * @param failedAttempts - how many dispatches of this row have failed (1-based)
 */
export const outboxBackoffMs = (failedAttempts: number): number =>
    Math.min(outboxRuleData.backoffCapMs, outboxRuleData.backoffBaseMs * 2 ** (failedAttempts - 1));

/**
 * Write an event to the outbox, inside the caller's transaction.
 *
 * The session is required, not optional: an outbox row written outside the transaction is the
 * exact bug this exists to remove. It becomes visible to the relay only when that transaction
 * commits, and vanishes with it if it aborts.
 *
 * @param name - the domain event
 * @param aggregateId - what the event is about; per-aggregate ordering keys on it
 * @param session - the transaction's session (`withTransaction`'s argument)
 */
export const enqueueOutboxEvent = <TEventName extends DomainEventName>(
    name: TEventName,
    payload: DomainEventMap[TEventName],
    aggregateId: string,
    session: ClientSession
): Promise<void> =>
    /**
     * Mongoose: `create` takes `{ session }` only in its array form.
     * https://mongoosejs.com/docs/transactions.html
     */
    outboxEventModel
        .create([{ name, payload, aggregateId, nextAttemptAt: new Date() }], { session })
        .then(() => undefined);

/** A row as the relay reads it: plain, from the aggregation. */
interface OutboxRow {
    _id: mongoose.Types.ObjectId;
    name: string;
    payload: unknown;
    /** What the event is about; the aggregation returns the whole row, so it is always there. */
    aggregateId: string;
    attempts: number;
}

/** What one relay pass did. */
export interface RelayResult {
    published: number;
    retried: number;
    dead: number;
}

/**
 * Each aggregate's oldest unpublished row, when that row is due and unclaimed.
 *
 * The head is picked BEFORE the due filter, on purpose: a head waiting out its backoff, or held by
 * another relay, must keep its aggregate's later rows waiting — skipping it would reorder.
 */
const findHeads = (limit: number): Promise<OutboxRow[]> => {
    const now = new Date();
    return outboxEventModel
        .aggregate<OutboxRow>([
            { $match: { status: 'pending' } },
            { $sort: { createdAt: 1, _id: 1 } },
            { $group: { _id: '$aggregateId', head: { $first: '$$ROOT' } } },
            { $replaceRoot: { newRoot: '$head' } },
            {
                $match: {
                    nextAttemptAt: { $lte: now },
                    $or: [{ lockedUntil: { $exists: false } }, { lockedUntil: { $lt: now } }]
                }
            },
            { $sort: { createdAt: 1, _id: 1 } },
            { $limit: limit }
        ])
        .exec();
};

/**
 * Take the row's lease. One atomic write, so of two relays reaching the same row exactly one wins.
 *
 * The filter repeats every predicate of {@link findHeads}' due check (retry time and lease), because
 * the row may have been rescheduled or leased between that read and this write.
 *
 * @returns the claim's fresh token and the row's attempts so far, or `null` when a peer holds it
 */
const claim = (row: OutboxRow): Promise<{ token: string; attempts: number } | null> => {
    const now = new Date();
    const token = randomUUID();
    return outboxEventModel
        .findOneAndUpdate(
            {
                _id: row._id,
                status: 'pending',
                nextAttemptAt: { $lte: now },
                $or: [{ lockedUntil: { $exists: false } }, { lockedUntil: { $lt: now } }]
            },
            {
                $set: {
                    // The lease must outlast one dispatch, or a slow one is duplicated.
                    lockedUntil: new Date(
                        now.getTime() + outboxConfig().NODE_OUTBOX_LEASE_SECONDS * 1000
                    ),
                    leaseToken: token
                }
            },
            /**
             * Mongoose: `returnDocument: 'after'` returns the row as updated, so `attempts` is the stored value.
             * https://mongoosejs.com/docs/api/query.html#Query.prototype.findOneAndUpdate()
             */
            { returnDocument: 'after' }
        )
        .exec()
        .then((claimed) => (claimed === null ? null : { token, attempts: claimed.attempts }));
};

/** Whether a stored name is one the `domain-events` contract declares. */
const isDomainEventName = (name: string): name is DomainEventName =>
    DOMAIN_EVENT_NAMES.some((known) => known === name);

/**
 * Hand one row to the event bus. Never rejects.
 *
 * The stored payload is checked against its contract first. A name or a shape the contract does not
 * know fails the row like a consumer would: retried, then dead. Retried rather than dead at once,
 * because during a rolling deploy the retry may land on the newer build that does know it.
 * An unknown field is dropped, not refused (the schemas are tolerant readers).
 *
 * @returns `undefined` when every consumer succeeded, otherwise what to record as the failure
 */
const dispatch = (row: OutboxRow): Promise<string | undefined> => {
    if (!isDomainEventName(row.name)) return Promise.resolve(`unknown event name "${row.name}"`);

    /**
     * Zod: `safeParse` returns a result instead of throwing. On success `data` is the payload with
     * unknown fields dropped. https://zod.dev/api#safeparse
     */
    const parsed = DOMAIN_EVENT_SCHEMAS[row.name].safeParse(row.payload);
    if (!parsed.success)
        return Promise.resolve(`payload fails its schema: ${parsed.error.message}`);

    return emitDomainEvent<DomainEventName>(row.name, parsed.data, {
        eventId: String(row._id),
        aggregateId: row.aggregateId
    }).then(
        (settled) => (settled ? undefined : 'a consumer failed'),
        (error: unknown) => extractErrorMessage(error, String(error))
    );
};

/** Logged when a result write misses: the claim lapsed and a peer owns the row now. */
const warnLeaseLost = (row: OutboxRow): void => {
    // Stryker disable next-line all
    logger.warn({
        message: 'Outbox: lease lost, consumer outlived NODE_OUTBOX_LEASE_SECONDS',
        eventId: String(row._id)
    });
};

/**
 * Mark a dispatched row published. Conditional on the claim's token, so a relay that outlived its
 * lease writes nothing over the peer that took the row.
 *
 * @returns `published`, or `skipped` when the lease was lost
 */
const markPublished = (row: OutboxRow, token: string): Promise<'published' | 'skipped'> =>
    outboxEventModel
        .updateOne(
            { _id: row._id, status: 'pending', leaseToken: token },
            {
                $set: { status: 'published', publishedAt: new Date() },
                $unset: { lockedUntil: 1, leaseToken: 1 }
            }
        )
        .exec()
        .then(({ matchedCount }) => {
            if (matchedCount > 0) return 'published' as const;
            warnLeaseLost(row);
            return 'skipped' as const;
        });

/**
 * Record a failed dispatch: reschedule with backoff, or park the row once the attempts are spent.
 *
 * @param row - the row being settled
 * @param reason - what went wrong, kept in `lastError`
 * @param claimed - this relay's claim: its token, and the attempts stored when it took the row
 * @returns `dead` when the row was parked, `retried` otherwise, `skipped` when the lease was lost
 */
const markFailed = (
    row: OutboxRow,
    reason: string,
    claimed: { token: string; attempts: number }
): Promise<'retried' | 'dead' | 'skipped'> => {
    // The token fences every other writer, so the attempts read at claim are still the stored ones.
    const attempts = claimed.attempts + 1;
    const isDead = attempts >= outboxConfig().NODE_OUTBOX_MAX_ATTEMPTS;
    const lastError = `${row.name}: ${reason} (attempt ${String(attempts)})`;
    return outboxEventModel
        .updateOne(
            { _id: row._id, status: 'pending', leaseToken: claimed.token },
            {
                $inc: { attempts: 1 },
                $set: {
                    lastError,
                    status: isDead ? 'dead' : 'pending',
                    nextAttemptAt: new Date(Date.now() + outboxBackoffMs(attempts))
                },
                $unset: { lockedUntil: 1, leaseToken: 1 }
            }
        )
        .exec()
        .then(({ matchedCount }) => {
            if (matchedCount === 0) {
                warnLeaseLost(row);
                return 'skipped' as const;
            }
            if (isDead)
                // Stryker disable next-line all
                logger.error({
                    message: `Outbox: parked ${row.name} as dead`,
                    eventId: String(row._id),
                    attempts
                });
            if (!isDead) return 'retried' as const;
            // Told after the park is recorded; a handler's failure is the bus's to log, never ours.
            return emitDomainEvent(OUTBOX_EVENT_DEAD, {
                eventId: String(row._id),
                eventName: row.name,
                aggregateId: row.aggregateId
            }).then(() => 'dead' as const);
        });
};

/** Claim, dispatch and settle one head row. */
const relayOne = (row: OutboxRow): Promise<keyof RelayResult | 'skipped'> =>
    claim(row).then((claimed) => {
        if (!claimed) return 'skipped';
        return dispatch(row).then((failure) =>
            failure === undefined
                ? markPublished(row, claimed.token)
                : markFailed(row, failure, claimed)
        );
    });

/** Tally a settled row into the metrics and the pass's result. */
const tally = (result: RelayResult, outcome: keyof RelayResult | 'skipped'): void => {
    if (outcome === 'skipped') return;
    result[outcome] += 1;
    if (outcome === 'published') outboxEventsPublishedTotal.inc();
    if (outcome === 'retried') outboxEventsRetriedTotal.inc();
    if (outcome === 'dead') outboxEventsDeadTotal.inc();
};

/** A full pass's ceiling on heads per round, so a backlog cannot pin the relay for long. */
const HEADS_PER_ROUND = 50;

/** Rounds per pass. A round drains one row per aggregate, so this is the per-aggregate depth. */
const MAX_ROUNDS = 20;

/**
 * Publish every due outbox event, oldest first per aggregate.
 *
 * Rows of DIFFERENT aggregates in a round run in parallel; rows of one aggregate never do — the
 * next one only becomes a head once the previous is published. Safe to run from several processes.
 *
 * @returns what this pass published, rescheduled and parked
 */
export const relayOutbox = async (): Promise<RelayResult> => {
    const result: RelayResult = { published: 0, retried: 0, dead: 0 };

    /**
     * Nobody is subscribed here (a script that never called `registerModules`): dispatching would
     * mark rows published with no listener. Leave them for a process that is wired.
     */
    if (!domainEventsWired()) return result;

    for (let round = 0; round < MAX_ROUNDS; round += 1) {
        const heads = await findHeads(HEADS_PER_ROUND);
        const outcomes = await Promise.all(heads.map((row) => relayOne(row)));
        for (const outcome of outcomes) tally(result, outcome);
        // Nothing settled: every head is claimed elsewhere or backing off, so another round is idle.
        if (outcomes.every((outcome) => outcome === 'skipped')) break;
    }

    return result;
};

/** Relay passes started by {@link nudgeOutbox} that have not finished yet. */
const nudges = new Set<Promise<unknown>>();

/**
 * Start a relay pass without waiting for it — call right AFTER the transaction that enqueued
 * commits, so the event goes out in milliseconds instead of at the next sweep.
 *
 * Never throws: a failed nudge only means the sweep publishes it a minute later.
 */
export const nudgeOutbox = (): void => {
    const pass: Promise<unknown> = relayOutbox().catch((error: unknown) => {
        // Stryker disable next-line all
        logger.warn({
            message: 'Outbox: nudge failed, the sweep will publish it',
            error: extractErrorMessage(error, String(error))
        });
    });
    nudges.add(pass);
    // Two-armed `then`: cannot reject. `Promise.all(nudges)` still sees `pass` itself.
    const release = () => nudges.delete(pass);
    pass.then(release, release);
};

/** The outbox row an {@link announceInTransaction} write asks for. */
export interface OutboxAnnouncement<TEventName extends DomainEventName> {
    /** The domain event's name. */
    name: TEventName;
    /** The event's payload. */
    payload: DomainEventMap[TEventName];
    /** What the event is about; per-aggregate ordering keys on it. */
    aggregateId: string;
}

/** What an `announce` callback may hand back: one announcement, or several for one change. */
export type OutboxAnnouncements<TEventName extends DomainEventName> =
    OutboxAnnouncement<TEventName> | readonly OutboxAnnouncement<TEventName>[];

/**
 * Enqueue what `announce` builds, one row per announcement and in order, inside `session`.
 *
 * @param session - the transaction the rows join
 * @param announcements - one announcement or several; several keep their order per aggregate
 */
const enqueueAll = async <TEventName extends DomainEventName>(
    session: ClientSession,
    announcements: OutboxAnnouncements<TEventName>
): Promise<void> => {
    const list = 'name' in announcements ? [announcements] : announcements;
    /**
     * One after another: a transaction's session does not take parallel operations, and the rows
     * must land in the order they were announced.
     */
    for (const { name, payload, aggregateId } of list)
        await enqueueOutboxEvent(name, payload, aggregateId, session);
};

/**
 * The same write-then-announce step as {@link announceInTransaction}, inside a transaction the
 * CALLER already owns — for an act that changes several records and must commit them with the
 * event, like a status change that also writes a record. Opens no transaction and does not wake the relay: the
 * relay is nudged after the commit, which only the owner of the transaction knows, so the owner
 * calls {@link nudgeOutbox} then.
 *
 * @param session - the caller's open transaction
 * @param write - the state change; pass `session` to every write that belongs to it
 * @param announce - builds the event(s) from what `write` returned
 * @returns what `write` returned
 */
export const announceWithin = <TWritten, TEventName extends DomainEventName>(
    session: ClientSession,
    write: (session: ClientSession) => Promise<TWritten>,
    announce: (written: NonNullable<TWritten>) => OutboxAnnouncements<TEventName>
): Promise<TWritten> =>
    write(session).then((written) => {
        if (written === null || written === undefined) return written;
        return enqueueAll(session, announce(written)).then(() => written);
    });

/**
 * One state change and the event announcing it, committed together or not at all.
 *
 * `write` runs inside a transaction and returns what it wrote, or `null` when its conditional
 * write matched nothing (a lost race). Only a write that landed is announced, so an event exists
 * exactly when the change it describes does. The relay is nudged after the commit, never inside.
 *
 * @param write - the state change; pass `session` to every write that belongs to it
 * @param announce - builds the event(s) from what `write` returned
 * @returns what `write` returned
 */
export const announceInTransaction = <TWritten, TEventName extends DomainEventName>(
    write: (session: ClientSession) => Promise<TWritten>,
    announce: (written: NonNullable<TWritten>) => OutboxAnnouncements<TEventName>
): Promise<TWritten> =>
    withTransaction((session) => announceWithin(session, write, announce)).then((written) => {
        if (written !== null && written !== undefined) nudgeOutbox();
        return written;
    });

/**
 * Wait for every nudged pass to finish. For graceful shutdown, and for a test that needs the
 * event delivered before it asserts.
 *
 * Loops until the set is empty: a listener that announces its own event starts a NEW pass while
 * this waits, and a single snapshot of the set would miss it.
 */
export const settleOutboxNudges = (): Promise<void> =>
    nudges.size === 0 ? Promise.resolve() : Promise.all(nudges).then(() => settleOutboxNudges());

/**
 * Feeds the `outbox_pending_events` gauge its count. The gauge lives in observability, which may
 * not import the model, so the model's owner hands it a reader.
 */
setOutboxPendingReader(() => outboxEventModel.countDocuments({ status: 'pending' }).exec());

/**
 * The rows still waiting and the rows parked, now: `pending` includes events being retried, `dead`
 * waits for an operator. The gauge above has only the first, and the dead counter resets on every
 * boot, so neither can answer "how many are dead now".
 */
export const outboxCounts = (): Promise<{ pending: number; dead: number }> =>
    Promise.all([
        outboxEventModel.countDocuments({ status: 'pending' }).exec(),
        outboxEventModel.countDocuments({ status: 'dead' }).exec()
    ]).then(([pending, dead]) => ({ pending, dead }));
