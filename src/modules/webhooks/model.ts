/**
 * @module
 * The two collections this module owns: `webhooksubscriptions` (a tenant's standing subscription
 * to a slice of the public event catalogue) and `webhookdeliveries` (one row per event ×
 * subscription, tracking attempts through to success, exhaustion, or a subscriber never told
 * about it because the subscription was disabled first).
 *
 * @see docs/reference/data.md#the-two-halves
 */

import { revisionPlugin } from '@infrastructure/persistence/revision-plugin';
import { model, Schema } from 'mongoose';
import type { Document, Model, Types } from 'mongoose';
import { applySerialization } from '@infrastructure/persistence/serialize';
import { WebhookDeliveryStatus } from '@types';
import { getWebhookDeliveryRetentionDays } from './config';
import { liveRingEntries, retiringRingSecrets } from './secrets';
import { DAY_SECONDS } from '@domain-primitives/time';

/**
 * One secret in a subscription's ring — see `./secrets` for encryption at rest and rotation.
 * `ciphertext` is the ONLY form ever persisted. The plaintext is in memory only while an HTTP
 * response answers it (the call that minted it, or a reading by whoever may) and for as long as a
 * delivery attempt needs it to sign.
 */
export interface WebhookSecretRingEntry {
    id: string;
    ciphertext: string;
    createdAt: Date;
}

/** A tenant's standing subscription to a slice of the public event catalogue. */
export interface WebhookSubscriptionDocument extends Document {
    tenant: string;
    url: string;
    description?: string;
    eventTypes: string[];
    consecutiveFailures: number;
    /**
     * When the subscription was switched off, for any reason. Absent while it is enabled: there
     * is no stored `enabled`, so the two can never disagree (the wire `enabled` is derived).
     */
    disabledAt?: Date;
    /**
     * Set together with {@link disabledAt}, and only by the failure guard (`repository.ts#disable`)
     * — what tells an auto-disable from a pause by hand.
     */
    autoDisabledAt?: Date;
    /**
     * When the CURRENT failure streak began — the first failure after a success (or after
     * creation), cleared on the next success. `domain#shouldAutoDisable`'s time floor reads this;
     * stamped by `repository.ts#recordOutcome`, cleared there and by `enable`. Absent whenever the
     * streak is empty: `consecutiveFailures` is 0.
     */
    failingSince?: Date;
    /**
     * The id of whoever created this subscription — a pointer, not a copy of their email: GDPR
     * data minimisation (Art. 5(1)(c)/(d)). It records who configured the integration and is
     * forgotten when that account is erased. Absent on a subscription created by a stranger.
     */
    ownerUserId?: string;
    secrets: WebhookSecretRingEntry[];
    createdAt: Date;
    updatedAt: Date;
}

/** Mongoose model type for {@link WebhookSubscriptionDocument}. */
export type WebhookSubscriptionModel = Model<WebhookSubscriptionDocument>;

/** Subscription collection schema. */
export const webhookSubscriptionSchema = new Schema<
    WebhookSubscriptionDocument,
    WebhookSubscriptionModel
>(
    {
        /**
         * The organisation this row belongs to.
         *
         * @see docs/understand/tenancy.md#_5-·-how-a-request-finds-its-organisation
         */
        tenant: {
            type: String,
            required: true,
            lowercase: true,
            trim: true
        },
        url: {
            type: String,
            required: true
        },
        description: {
            type: String
        },
        ownerUserId: {
            type: String
        },
        eventTypes: {
            type: [String],
            required: true,
            validate: {
                validator: (value: string[]) => value.length > 0,
                message: 'A subscription must name at least one event type.'
            }
        },
        consecutiveFailures: {
            type: Number,
            required: true,
            default: 0
        },
        failingSince: {
            type: Date
        },
        disabledAt: {
            type: Date
        },
        autoDisabledAt: {
            type: Date
        },
        /**
         * `_id: false` PLUS an explicit `id`: `./secrets.ts`'s `mintRingSecret` mints the id itself
         * (`randomUUID()`) before the subscription is ever saved, so the CREATE response can name
         * the ring entry it just made — an auto-assigned Mongoose `_id` is not knowable that early.
         * Declared as a real schema field (not left to `_id`) so it round-trips through `.lean()`
         * reads too, where no virtual is ever applied.
         */
        secrets: {
            type: [
                new Schema<WebhookSecretRingEntry>(
                    {
                        id: { type: String, required: true },
                        ciphertext: { type: String, required: true }
                    },
                    { _id: false, timestamps: { createdAt: true, updatedAt: false } }
                )
            ],
            default: []
        }
    },
    { timestamps: true }
);

/**
 * The edit counter behind this resource's `ETag` and `If-Match` — see
 * `@infrastructure/persistence/revision-plugin`.
 */
webhookSubscriptionSchema.plugin(revisionPlugin);

/**
 * "This tenant's subscriptions", and "which subscriptions want event X" — the two questions
 * `publish` and the admin list both ask.
 */
webhookSubscriptionSchema.index({ tenant: 1, createdAt: -1 });

// Which enabled subscriptions (no `disabledAt`) listen for event X — `publish`'s fan-out read.
webhookSubscriptionSchema.index({ disabledAt: 1, eventTypes: 1 });

/**
 * Wire shape: `_id` → `id`, `secrets` collapses to `secretIds` (the live ring's ids, never its
 * ciphertext or plaintext) plus `retiringSecrets` (which of them stop signing, and when) — a
 * subscription response must never be the thing an attacker reads to forge a delivery. `enabled`
 * is derived here from `disabledAt`.
 *
 * `secrets` is read and deleted INSIDE `after`, rather than named in `omit`: `omit` runs before
 * `after` (see `applySerialization`), so a field named there is already gone by the time `after`
 * could derive anything from it. The transform, not a presenter, because the list reads lean rows
 * through `normalize` and never meets a presenter.
 */
export const applyWebhookSubscriptionTransform = applySerialization(webhookSubscriptionSchema, {
    omit: ['tenant', 'ownerUserId', 'failingSince'],
    after: (serialized) => {
        // `as`: the transform sees an untyped record; `secrets` is this schema's own array field.
        const secrets = (serialized.secrets as WebhookSecretRingEntry[] | undefined) ?? [];
        serialized.secretIds = liveRingEntries(secrets).map((entry) => entry.id);
        serialized.retiringSecrets = retiringRingSecrets(secrets);
        serialized.enabled = !serialized.disabledAt;
        delete serialized.secrets;
    }
});

/** Subscription model entrypoint. Collection name `webhooksubscriptions`. */
export const webhookSubscriptionModel = model<
    WebhookSubscriptionDocument,
    WebhookSubscriptionModel
>('WebhookSubscription', webhookSubscriptionSchema);

/**
 * One event's delivery to one subscription, updated in place across retries. `status` is
 * `WebhookDeliveryStatus`, generated from `openapi.yaml`'s schema of the same name (`@types`); the
 * states it moves through, in order, are `pending` → `in_flight` → `succeeded`/`exhausted`. See
 * `./domain/backoff` for the retry ladder between attempts.
 *
 * `in_flight` is a LEASED claim — `repository.ts`'s `claimPending`/`claimForReplay` make it, with
 * `leaseToken`/`leaseExpiresAt` stamped in the same write, before a worker or a replay actually
 * calls the endpoint. It exists so the sweep (which only publishes, never claims) and a worker
 * racing the same due row cannot both deliver it — never a state a caller sets directly. A failed
 * attempt with retries left goes back to `pending` with a later `nextAttemptAt`; only `exhausted`
 * is terminal.
 */
export interface WebhookDeliveryDocument extends Document {
    tenant: string;
    subscriptionId: Types.ObjectId;
    eventId: string;
    eventType: string;
    /**
     * The record the event is ordered by (the outbox row's aggregate). Shown per row, only to who
     * may read the event; absent on rows made before it and on a plain in-process emit.
     */
    subjectId?: string;
    payload: Record<string, unknown>;
    attempt: number;
    status: WebhookDeliveryStatus;
    responseCode?: number;
    durationMs?: number;
    error?: string;
    nextAttemptAt?: Date;
    /**
     * A visibility-timeout lease, the way SQS does it — set together, `undefined` on a row that
     * has never been claimed. While `status` is `in_flight` and `leaseExpiresAt` is still in the
     * future, this delivery is somebody's exclusive claim: `applyOutcome` writes only while its
     * caller's token still matches, and neither `claimPending` nor `claimForReplay` will hand the
     * row to anyone else. Once the lease expires, both treat the row as claimable again — the
     * crash-recovery path for a worker that took the row and never finished.
     */
    leaseToken?: string;
    /** See {@link leaseToken}. */
    leaseExpiresAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

/** Mongoose model type for {@link WebhookDeliveryDocument}. */
export type WebhookDeliveryModel = Model<WebhookDeliveryDocument>;

/**
 * How long a delivery row survives, in days, before Mongo's TTL index removes it. Same pattern as
 * `audit-logs`/`tasks`: read at import time, since the TTL index is created once at startup.
 */
const deliveryRetentionDays = getWebhookDeliveryRetentionDays();

/** Delivery collection schema. */
export const webhookDeliverySchema = new Schema<WebhookDeliveryDocument, WebhookDeliveryModel>(
    {
        tenant: {
            type: String,
            required: true,
            lowercase: true,
            trim: true
        },
        subscriptionId: {
            type: Schema.Types.ObjectId,
            required: true,
            ref: 'WebhookSubscription'
        },
        eventId: {
            type: String,
            required: true
        },
        eventType: {
            type: String,
            required: true
        },
        subjectId: { type: String },
        payload: {
            type: Schema.Types.Mixed,
            required: true
        },
        attempt: {
            type: Number,
            required: true,
            default: 1
        },
        status: {
            type: String,
            enum: Object.values(WebhookDeliveryStatus),
            required: true,
            default: WebhookDeliveryStatus.pending
        },
        responseCode: {
            type: Number
        },
        durationMs: {
            type: Number
        },
        error: {
            type: String
        },
        nextAttemptAt: {
            type: Date
        },
        leaseToken: {
            type: String
        },
        leaseExpiresAt: {
            type: Date
        }
    },
    { timestamps: true }
);

/**
 * Mongoose `index(fields, options)`: 1 ascending, -1 descending; `unique` makes it a constraint.
 * https://mongoosejs.com/docs/guide.html#indexes
 * One row per (subscription, event): what makes a redelivered event's fan-out idempotent — see
 * `services/publish.ts`.
 */
webhookDeliverySchema.index({ subscriptionId: 1, eventId: 1 }, { unique: true });

// The admin log's tenant-wide list, newest first.
webhookDeliverySchema.index({ tenant: 1, createdAt: -1 });

// The admin log filtered to one subscription, newest first.
webhookDeliverySchema.index({ subscriptionId: 1, createdAt: -1 });

// The admin log filtered to one status, newest first.
webhookDeliverySchema.index({ status: 1, createdAt: -1 });

/**
 * The retry sweep's own read: due, retryable rows, in no particular order — see
 * `sweep:webhook-retries`.
 */
webhookDeliverySchema.index({ status: 1, nextAttemptAt: 1 });

// The same read's other half: a STRANDED in_flight row whose lease already expired.
webhookDeliverySchema.index({ status: 1, leaseExpiresAt: 1 });

/**
 * TTL index — same caveat as every other TTL index in this repo (see `audit-logs/model.ts`):
 * Mongo will not modify `expireAfterSeconds` in place, so changing
 * `NODE_WEBHOOK_DELIVERY_RETENTION_DAYS` and restarting FAILS THE BOOT. `npm run db:sync` applies
 * it, by dropping the index and rebuilding it.
 */
webhookDeliverySchema.index(
    { createdAt: 1 },
    { expireAfterSeconds: deliveryRetentionDays * DAY_SECONDS }
);

/**
 * Wire shape: `_id` → `id`, drops `tenant` (implicit in who is asking), `payload` (not on the
 * contract — the log is about the attempt, not a payload replay viewer), and the lease pair
 * (`leaseToken`/`leaseExpiresAt`) — internal claim bookkeeping, not a fact about the attempt the
 * contract describes. The claim's correctness lives entirely server-side, so the delivery-log
 * response shape carries no field for it.
 */
export const applyWebhookDeliveryTransform = applySerialization(webhookDeliverySchema, {
    omit: ['tenant', 'payload', 'subjectId', 'leaseToken', 'leaseExpiresAt']
});

/** Delivery model entrypoint. Collection name `webhookdeliveries`. */
export const webhookDeliveryModel = model<WebhookDeliveryDocument, WebhookDeliveryModel>(
    'WebhookDelivery',
    webhookDeliverySchema
);
