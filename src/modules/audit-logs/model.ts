/**
 * @module
 * Persisted audit trail — the durable half of `@infrastructure/observability/audit`. The audit
 * *logger* remains the compliance record; this collection exists so `GET /observability/audit`
 * can answer "what has actor X done" from the API. camelCase fields like every other model,
 * returned verbatim as `AuditEntryItem` in `openapi.yaml`; only the log line renames them.
 *
 * @see docs/modules/audit-logs.md#the-pipeline
 */

import { model, Schema } from 'mongoose';
import type { Document, Model } from 'mongoose';
import { applySerialization } from '@infrastructure/persistence/serialize';
import {
    AUDIT_ACTOR_ROLES,
    AUDIT_LEVELS,
    AUDIT_OUTCOMES,
    type AuditActorRole,
    type AuditEntry,
    type AuditLevel,
    type AuditOutcome
} from '@infrastructure/observability/audit';
import {
    AUTHORIZATION_SCOPES,
    type AuditEntryItemActorRole,
    type AuditEntryItemLevel,
    type AuditEntryItemOutcome,
    type SameMembers
} from '@types';
import { auditLogsConfig } from './config';
import { DAY_SECONDS } from '@domain-primitives/time';

/**
 * Compile-time proof that the emitter's role, outcome and level lists (`infrastructure`, which
 * cannot read this module's contract) and the `AuditEntryItem` enums name the same members. One
 * added on either side fails `tsc`.
 */
export const AUDIT_ENUMS_MATCH_CONTRACT: [
    SameMembers<AuditActorRole, AuditEntryItemActorRole>,
    SameMembers<AuditOutcome, AuditEntryItemOutcome>,
    SameMembers<AuditLevel, AuditEntryItemLevel>
] = [true, true, true];

/**
 * A stored audit entry — `AuditEntry` from `@infrastructure/observability/audit`, as a document.
 *
 * Derived:  DERIVED from that type rather than restated beside it, because the two are the same
 *           shape by design: the sink persists what it is handed and the controller returns what
 *           it reads, so no translation exists in either direction. Restated, they were the same
 *           fields written twice and a field added to one of them would have compiled fine
 *           against the other.
 * `action`: the one field this widens, on purpose. `AuditAction` is the set of actions THIS BUILD
 *           emits; a row already in the collection was written by whatever build was deployed when
 *           it happened, and may name an action since renamed or retired. `string` is what is
 *           actually in the database, and typing a read as the narrower union would be a claim
 *           about history that nothing enforces.
 *
 * The import is type-only, so nothing here depends on the sink at runtime.
 */
export interface AuditLogDocument extends Document, Omit<AuditEntry, 'action'> {
    action: string;
}

/** Mongoose model type for {@link AuditLogDocument}. */
export type AuditLogModel = Model<AuditLogDocument>;

/**
 * How long an entry survives, in days. Read at import time because a TTL index is created once,
 * at startup, from whatever value is configured then — see the note on the index below.
 */
const retentionDays = auditLogsConfig().NODE_AUDIT_RETENTION_DAYS;

/** Audit collection schema. */
export const auditLogSchema = new Schema<AuditLogDocument, AuditLogModel>(
    {
        actorUserId: {
            type: String,
            required: true
        },
        /**
         * The api key's or personal token's public name (`sk_` or `pat_` + 8) when a credential
         * acted, or, on a refusal, the one presented (only when its secret was right), so a stored
         * row can say "done with a key" as well as the log line. Optional: a person acting directly has none.
         */
        actorCredentialId: {
            type: String
        },
        actorRole: {
            type: String,
            enum: [...AUDIT_ACTOR_ROLES],
            required: true
        },
        /**
         * Open where `actorRole` is closed — no enum, so a renamed or newly added preset role
         * never needs a migration here. See `actorRoleName` on `AuditEvent`.
         */
        actorRoleName: {
            type: String
        },
        // Every audit row names its world: `buildAuditEvent` always fills it in.
        actorScope: {
            type: String,
            enum: [...AUTHORIZATION_SCOPES],
            required: true
        },
        action: {
            type: String,
            required: true
        },
        outcome: {
            type: String,
            enum: [...AUDIT_OUTCOMES],
            required: true
        },
        ip: {
            type: String
        },
        userAgent: {
            type: String
        },
        requestId: {
            type: String
        },
        traceId: {
            type: String
        },
        targetType: {
            type: String
        },
        targetId: {
            type: String
        },
        /**
         * Whose data the row is about, when not the actor's: the key of the person's own
         * "who consulted my data" export. Optional: most actions are not about another person.
         */
        subjectId: {
            type: String
        },
        /**
         * Free-form by design: `metadata` carries action-specific extras, and the audit vocabulary
         * is open enough that typing it would mean a schema change per new call site.
         */
        metadata: {
            type: Schema.Types.Mixed
        },
        timestamp: {
            type: Date,
            required: true
        },
        level: {
            type: String,
            enum: [...AUDIT_LEVELS],
            required: true
        }
    },
    {
        /**
         * No `timestamps: true`: the entry carries its own `timestamp`, stamped at the moment the
         * action happened rather than the moment the write landed. A second, near-identical
         * `createdAt` would only invite queries to pick the wrong one.
         */
        timestamps: false,
        /**
         * Fail an offline write immediately instead of queueing it: nothing waits on
         * `auditLogService.record`, so Mongoose's default ten-second buffer only turns an
         * unreachable database into a pending timer per audited request. See
         * `docs/modules/audit-logs.md`'s "Offline writes" section for the full reasoning.
         */
        bufferCommands: false
    }
);

/**
 * Indexes matching the five filtered ways the endpoints are queried. All five are compound with
 * `timestamp: -1` because every query sorts newest-first — a plain `{ actorUserId: 1 }` index
 * would find the matching entries and then sort them in memory, which is the shape that falls
 * over first as the collection grows.
 *
 * The unfiltered listing sorts on `timestamp` alone, and the TTL index below already covers that:
 * a single-field index is walked in either direction, so a second one differing only in sort
 * order would be maintained on every write and answer nothing the first cannot.
 */
/**
 * Mongoose `index(fields, options)`: 1 ascending, -1 descending.
 * https://mongoosejs.com/docs/guide.html#indexes
 * "What this actor did" — `GET /audit`'s `actor` filter.
 */
auditLogSchema.index({ actorUserId: 1, timestamp: -1 });

// "Every time this action ran" — `GET /audit`'s `action` filter.
auditLogSchema.index({ action: 1, timestamp: -1 });

// "What happened to this row" — the question `GET /audit`'s `target` filter answers.
auditLogSchema.index({ targetId: 1, timestamp: -1 });

// "Who looked at this person's data" — `GET /audit`'s `subject` filter and the account export.
auditLogSchema.index({ subjectId: 1, timestamp: -1 });

/**
 * "What this key did" — `GET /audit`'s `credential` filter.
 * Carries `_id` because the search sorts on `{ timestamp: -1, _id: -1 }` (`AUDIT_SORT`): with it
 * a page is read in index order, with no in-memory sort of a busy key's whole retention window.
 * The four indexes above lack it and still sort; they are not rebuilt here.
 */
auditLogSchema.index({ actorCredentialId: 1, timestamp: -1, _id: -1 });

/**
 * TTL index — Mongo deletes entries older than the retention window on its own.
 *
 * Without it this collection is the one thing here that only ever grows, and audit entries are
 * written on paths as hot as every failed login and every rate-limit block.
 *
 * Caveat worth knowing: Mongo will not modify an existing TTL index's `expireAfterSeconds` in
 * place. Raising or lowering `NODE_AUDIT_RETENTION_DAYS` and restarting FAILS THE BOOT —
 * `autoIndex` asks for the new window and Mongo refuses the conflicting options. `npm run db:sync`
 * is what applies it, by dropping the index and rebuilding it.
 */
auditLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: retentionDays * DAY_SECONDS });

/**
 * Serialized shape returned to the admin dashboard.
 *
 * `_id` and `__v` are dropped rather than renamed to `id`: unlike every other collection here, an
 * audit entry has no addressable endpoint (`GET /observability/audit/:id` does not exist and
 * should not — entries are read as a stream, never individually), so exposing an id would invite
 * one to be built. That is also why `virtuals` is off: Mongoose's free `id` virtual would put
 * back exactly the field `dropId` exists to remove. `timestamp` becomes an ISO-8601 string,
 * matching `format: date-time` in `openapi.yaml`.
 */
export const applyAuditLogTransform = applySerialization(auditLogSchema, {
    dropId: true,
    virtuals: false,
    after: (serialized) => {
        if (serialized.timestamp instanceof Date)
            serialized.timestamp = serialized.timestamp.toISOString();
    }
});

/** Audit model entrypoint. */
export const auditLogModel = model<AuditLogDocument, AuditLogModel>('AuditLog', auditLogSchema);
