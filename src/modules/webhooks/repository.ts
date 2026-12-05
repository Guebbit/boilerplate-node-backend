/**
 * @module
 * Repositories for both collections, plus the queries the generic factory has no shape for: the
 * queued/sweep and admin-replay atomic claims (`claimPending`, `claimForReplay`), and finding
 * every enabled subscription an event might match.
 */

import {
    reencryptOf,
    type ReencryptSpec,
    type ReencryptReport
} from '@infrastructure/security/reencrypt';
import { randomUUID } from 'node:crypto';
import type { ClientSession } from 'mongoose';
import {
    createRepository,
    toObjectId,
    type Repository
} from '@infrastructure/persistence/create-repository';
import {
    webhookSubscriptionModel,
    applyWebhookSubscriptionTransform,
    webhookDeliveryModel,
    applyWebhookDeliveryTransform,
    type WebhookSubscriptionDocument,
    type WebhookDeliveryDocument
} from './model';
import type { WebhookSubscription, WebhookDelivery } from '@types';
import { setAndUnset } from '@infrastructure/persistence/changes';
import { MINUTE_MS } from '@domain-primitives/time';

/**
 * A stored subscription as the wire carries it, minus `actions`: those depend on the caller, so
 * `services/actions.ts` adds them to a row after the read.
 */
export type StoredWebhookSubscription = Omit<WebhookSubscription, 'actions'>;

/**
 * The shared factory's CRUD, scoped to `webhooksubscriptions`. The list filters by `disabled`
 * (is `disabledAt` set) and `autoDisabled` (is `autoDisabledAt` set), and sorts by creation date
 * or url.
 */
const subscriptionBase = createRepository<WebhookSubscriptionDocument, StoredWebhookSubscription>(
    webhookSubscriptionModel,
    {
        transform: applyWebhookSubscriptionTransform,
        searchable: {
            presence: { disabled: 'disabledAt', autoDisabled: 'autoDisabledAt' },
            sortable: { createdAt: 'createdAt', url: 'url' }
        }
    }
);

/**
 * Every ENABLED subscription — the whole small table, read once per published event and matched
 * in memory by `domain/event-filter.ts`; the `disabledAt` index in `model.ts` serves this read. The
 * table stays small (a per-tenant cap on subscriptions is its fan-out guard).
 */
const findEnabled = (): Promise<WebhookSubscriptionDocument[]> =>
    webhookSubscriptionModel.find({ disabledAt: null }).exec();

/**
 * Which of these subscriptions are enabled — one `$in` read for a whole page of deliveries, so a
 * row's `replay` flag costs no query of its own.
 *
 * @param ids - subscription ids, as strings
 * @returns the ids among them that exist and are switched on
 */
const findEnabledIdsAmong = (ids: readonly string[]): Promise<Set<string>> =>
    webhookSubscriptionModel
        .find({ _id: { $in: ids.map((id) => toObjectId(id)) }, disabledAt: null }, { _id: 1 })
        .lean()
        .exec()
        .then((rows) => new Set(rows.map(({ _id }) => String(_id))));

/**
 * One subscription by id, narrowed to `tenant` at the query itself — a wrong-tenant id and an
 * unknown id both come back `null`, so `services/subscriptions.ts` cannot tell them apart and has
 * nothing to leak either way.
 */
const findSubscriptionByIdInTenant = (
    id: string,
    tenant: string
): Promise<WebhookSubscriptionDocument | null> =>
    webhookSubscriptionModel.findOne({ _id: toObjectId(id), tenant }).exec();

/**
 * Record a chain's failure: `$inc` the streak (atomic, so two events finalizing for the same
 * subscription in the same instant cannot lose one another's count, the way a read-then-write
 * would), plus a SEPARATE write that stamps `failingSince` only the first time — the filter's
 * `failingSince: { $exists: false }` is what makes "first" atomic on its own, without needing an
 * aggregation-pipeline update to combine both into one round trip. Order matters: this runs BEFORE
 * the `$inc` below, so the value `recordOutcome` hands back already reflects it.
 */
const recordFailure = (subscriptionId: string): Promise<WebhookSubscriptionDocument | null> =>
    webhookSubscriptionModel
        .findOneAndUpdate(
            { _id: toObjectId(subscriptionId), failingSince: { $exists: false } },
            { $set: { failingSince: new Date() } },
            /**
             * `timestamps: false`: delivery bookkeeping is not an edit, so it must not move
             * `updatedAt` or the edit counter an open form's `If-Match` compares with.
             */
            { timestamps: false }
        )
        .exec()
        .then(() =>
            webhookSubscriptionModel
                .findOneAndUpdate(
                    { _id: toObjectId(subscriptionId) },
                    { $inc: { consecutiveFailures: 1 } },
                    { returnDocument: 'after', timestamps: false }
                )
                .exec()
        );

/**
 * Record one delivery chain's final outcome against its subscription. Atomic on success (`$set`
 * resets the streak in one write); see {@link recordFailure} for why a failure takes two.
 *
 * @param subscriptionId - the subscription the finished delivery belonged to
 * @param succeeded - whether the chain ended in a success
 * @returns the subscription as it stands after the write, or `null` if it was deleted meanwhile
 */
const recordOutcome = (
    subscriptionId: string,
    succeeded: boolean
): Promise<WebhookSubscriptionDocument | null> =>
    succeeded
        ? webhookSubscriptionModel
              .findOneAndUpdate(
                  { _id: toObjectId(subscriptionId) },
                  { $set: { consecutiveFailures: 0 }, $unset: { failingSince: '' } },
                  { returnDocument: 'after', timestamps: false }
              )
              .exec()
        : recordFailure(subscriptionId);

/**
 * Unset the owner on every subscription one account configured: the integration stays, the person
 * goes.
 *
 * @param userId - the erased account's id
 * @param session - joins the clear to the erasure's transaction
 */
const forgetOwner = (userId: string, session: ClientSession): Promise<void> =>
    webhookSubscriptionModel
        .updateMany({ ownerUserId: userId }, { $unset: { ownerUserId: 1 } }, { session })
        .exec()
        .then(() => undefined);

/**
 * Turn an enabled, over-threshold subscription off, and mark it as the guard's doing. Conditional
 * on `disabledAt: null` so a second exhausted delivery finalizing moments later cannot re-stamp
 * `disabledAt` over the real one, and a subscription an operator already paused is not relabelled
 * as an auto-disable.
 */
const disable = (subscriptionId: string): Promise<WebhookSubscriptionDocument | null> => {
    const now = new Date();
    return webhookSubscriptionModel
        .findOneAndUpdate(
            { _id: toObjectId(subscriptionId), disabledAt: null },
            { $set: { disabledAt: now, autoDisabledAt: now } },
            { returnDocument: 'after', timestamps: false }
        )
        .exec();
};

/**
 * Explicit annotation, not inferred: Mongoose's `Query` generics are large enough that TypeScript
 * refuses to serialize the inferred shape at this export boundary (TS7056) once the factory result
 * is spread into a repository object — see `create-repository.ts`'s own `Repository<TDocument,
 * TWire>` docblock for why naming the contract is what fixes it.
 */
export const webhookSubscriptionRepository: Repository<
    WebhookSubscriptionDocument,
    StoredWebhookSubscription
> & {
    reencrypt: (
        spec: ReencryptSpec<WebhookSubscriptionDocument>,
        dryRun?: boolean
    ) => Promise<ReencryptReport>;
    findEnabled: typeof findEnabled;
    findEnabledIdsAmong: typeof findEnabledIdsAmong;
    findByIdInTenant: typeof findSubscriptionByIdInTenant;
    recordOutcome: typeof recordOutcome;
    disable: typeof disable;
    forgetOwner: typeof forgetOwner;
} = {
    reencrypt: reencryptOf(webhookSubscriptionModel),
    ...subscriptionBase,
    findEnabled,
    findEnabledIdsAmong,
    findByIdInTenant: findSubscriptionByIdInTenant,
    recordOutcome,
    disable,
    forgetOwner
};

/** The shared factory's CRUD, scoped to `webhookdeliveries`. */
const deliveryBase = createRepository<WebhookDeliveryDocument, WebhookDelivery>(
    webhookDeliveryModel,
    {
        transform: applyWebhookDeliveryTransform,
        searchable: {
            objectIds: { subscription: 'subscriptionId' },
            exact: { status: 'status', eventType: 'eventType' }
        }
    }
);

/** Newest first, `_id` breaking ties — same reasoning as `AUDIT_SORT`. */
export const WEBHOOK_DELIVERY_SORT: Record<string, 1 | -1> = { createdAt: -1, _id: -1 };

/**
 * One delivery by id, narrowed to `tenant` at the query itself — same reasoning as
 * {@link findSubscriptionByIdInTenant}.
 */
const findDeliveryByIdInTenant = (
    id: string,
    tenant: string
): Promise<WebhookDeliveryDocument | null> =>
    webhookDeliveryModel.findOne({ _id: toObjectId(id), tenant }).exec();

/**
 * The `subjectId` of each delivery among `ids`, one read. A row without one is left out of the map.
 * The model's serializer `omit`s the field, so a page's rows never carry it: this is the one door.
 */
const subjectIdsOf = (ids: string[]): Promise<Map<string, string>> =>
    webhookDeliveryModel
        .find({ _id: { $in: ids.map((id) => toObjectId(id)) } }, { subjectId: 1 })
        .lean()
        .exec()
        .then(
            (rows) =>
                new Map(
                    rows.flatMap((row) =>
                        row.subjectId ? [[String(row._id), row.subjectId] as const] : []
                    )
                )
        );

/**
 * Well above `transport/webhook-delivery.ts#DEFAULT_TIMEOUT_MS` (10s) — enough slack for the DB
 * round trip and a GC pause, not so much that a worker that genuinely crashed mid-attempt strands
 * its row for long before the sweep's stranded-lease read picks it up again.
 */
const LEASE_DURATION_MS = MINUTE_MS;

/** A fresh lease: who is claiming, and until when. */
const lease = (): { leaseToken: string; leaseExpiresAt: Date } => ({
    leaseToken: randomUUID(),
    leaseExpiresAt: new Date(Date.now() + LEASE_DURATION_MS)
});

/**
 * Atomically claim one row for exclusive work: `pending` → `in_flight`, or a STRANDED `in_flight`
 * row whose lease has already expired — a worker that crashed mid-attempt. The queued/sweep path's
 * own claim; see {@link claimForReplay} for the admin path, which may also reclaim a row already at
 * a terminal status.
 *
 * `findOneAndUpdate` rather than `find` + `updateOne`: the read and the write must be one atomic
 * step, or the race this exists to prevent just moves earlier.
 *
 * @param id - the delivery row to claim
 * @returns the claimed row, now `in_flight` under a fresh lease (read `leaseToken` off it for
 *   {@link applyOutcome}), or `null` if it is claimed by a live lease or already resolved
 */
const claimPending = (id: string): Promise<WebhookDeliveryDocument | null> =>
    webhookDeliveryModel
        .findOneAndUpdate(
            {
                _id: toObjectId(id),
                $or: [
                    { status: 'pending' },
                    { status: 'in_flight', leaseExpiresAt: { $lt: new Date() } }
                ]
            },
            { $set: { status: 'in_flight', ...lease() } },
            { returnDocument: 'after' }
        )
        .exec();

/**
 * The admin replay's own claim — same exclusive lease as {@link claimPending}, but over ANY status
 * except a row under a live lease right now. Replay's whole point is re-sending a row that already
 * reached a terminal status (`succeeded`, `exhausted`), which {@link claimPending} would correctly
 * refuse to touch.
 *
 * @param id - the delivery row to claim
 * @returns the claimed row, or `null` only when a live worker or another replay holds the lease
 */
const claimForReplay = (id: string): Promise<WebhookDeliveryDocument | null> =>
    webhookDeliveryModel
        .findOneAndUpdate(
            {
                _id: toObjectId(id),
                $or: [{ status: { $ne: 'in_flight' } }, { leaseExpiresAt: { $lt: new Date() } }]
            },
            { $set: { status: 'in_flight', ...lease() } },
            { returnDocument: 'after' }
        )
        .exec();

/** The fields one attempt's outcome decides — see {@link applyOutcome}. */
type OutcomePatch = Partial<
    Pick<
        WebhookDeliveryDocument,
        'status' | 'attempt' | 'responseCode' | 'durationMs' | 'error' | 'nextAttemptAt'
    >
>;

/**
 * Apply an outcome patch to a delivery, but ONLY while `leaseToken` still matches the claim writing
 * it — a write from a superseded claim (its lease expired and something else has since picked the
 * row up) must not clobber a newer attempt's state. `services/attempt.ts` is the one caller, and
 * the one place a delivery's status legitimately moves past `in_flight`.
 *
 * @param id - the delivery row to update
 * @param leaseToken - the token the claim that is writing this outcome was handed — a caller
 *   narrows its own already-claimed row to a real `string` before calling this (`services/attempt.ts`'s
 *   `requireLeaseToken`); this signature never accepts `undefined` as "match a never-claimed row"
 * @param patch - the fields this outcome decided
 * @returns the updated row, or `null` if `leaseToken` no longer matches — the write is dropped,
 *   never retried: whatever holds the row now is responsible for its outcome
 */
const applyOutcome = (
    id: string,
    leaseToken: string,
    patch: OutcomePatch
): Promise<WebhookDeliveryDocument | null> =>
    webhookDeliveryModel
        /**
         * A key named with `undefined` is cleared, not skipped: a succeeded retry must not keep the
         * error of the failure before it.
         */
        .findOneAndUpdate({ _id: toObjectId(id), leaseToken }, setAndUnset(patch), {
            returnDocument: 'after'
        })
        .exec();

/**
 * Every delivery row due for an attempt right now, oldest first, PLUS any stranded `in_flight` row
 * whose lease already expired — the sweep's own read.
 *
 * Published without claiming: `services/sweep.ts` does not call {@link claimPending} before
 * publishing — the lease design is what makes that safe. A row this read returns may already be
 * mid-attempt by the time the publish lands; the WORKER's own claim is what decides who actually
 * does the one real HTTP attempt, so publishing an already-live row twice is safe, not a race.
 *
 * @param limit - the ceiling per sweep run, so one very late sweep does not enqueue an unbounded
 *   burst
 *
 * @see docs/modules/webhooks.md#the-delivery-path
 */
const findDue = (limit: number): Promise<WebhookDeliveryDocument[]> =>
    webhookDeliveryModel
        .find({
            $or: [
                { status: 'pending', nextAttemptAt: { $lte: new Date() } },
                { status: 'in_flight', leaseExpiresAt: { $lt: new Date() } }
            ]
        })
        .sort({ nextAttemptAt: 1 })
        .limit(limit)
        .exec();

/** Explicit annotation for the same TS7056 reason as {@link webhookSubscriptionRepository}. */
export const webhookDeliveryRepository: Repository<WebhookDeliveryDocument, WebhookDelivery> & {
    claimPending: typeof claimPending;
    claimForReplay: typeof claimForReplay;
    applyOutcome: typeof applyOutcome;
    findDue: typeof findDue;
    findByIdInTenant: typeof findDeliveryByIdInTenant;
    subjectIdsOf: typeof subjectIdsOf;
} = {
    ...deliveryBase,
    claimPending,
    claimForReplay,
    applyOutcome,
    findDue,
    findByIdInTenant: findDeliveryByIdInTenant,
    subjectIdsOf
};
