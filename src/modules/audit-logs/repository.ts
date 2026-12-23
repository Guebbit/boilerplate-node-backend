/**
 * @module
 * Audit log repository.
 *
 * Append and read only. There is deliberately no
 * update or delete: an audit trail that can be edited from the application is not an audit trail,
 * and expiry is Mongo's job via the TTL index on the model.
 *
 * @see docs/modules/audit-logs.md#the-pipeline
 */

import { auditLogModel, applyAuditLogTransform } from './model';
import type { AuditLogDocument } from './model';
import {
    createRepository,
    toStoredId,
    type AppendOnlyLedger
} from '@infrastructure/persistence/create-repository';
import type { AuditEntryItem } from '@types';
import type { Types } from 'mongoose';
import {
    normalizePagination,
    buildPaginatedMeta,
    type PaginatedMeta
} from '@infrastructure/persistence/search';

/**
 * What `search` accepts, mirroring the query parameters `GET /observability/audit` and
 * `GET /audit` declare. `target` is the one the tenant-facing route adds — "what happened to
 * this row" is the question a moderator asks that an operator's dashboard never does.
 */
export interface AuditLogSearchFilters {
    actor?: string;
    action?: string;
    outcome?: 'success' | 'failure';
    /** Exclusive lower bound on `timestamp`, matching the buffer's `> since` behaviour. */
    since?: Date;
    /** Inclusive upper bound on `timestamp`. */
    until?: Date;
    target?: string;
    /** The person whose data the row is about (`subjectId`): "who consulted this person's data". */
    subject?: string;
    /** The API key or personal token behind the entry, by its public name (`sk_` or `pat_` + 8): what a credential did, including what outlives it. */
    credential?: string;
    /** Keeps only the entries whose `metadata.<flag>` is `true`; absent keeps every entry. */
    flag?: string;
    page?: unknown;
    pageSize?: unknown;
}

/** The shared repository factory's create/search pair, scoped to the audit collection. */
const base = createRepository<AuditLogDocument, AuditEntryItem>(auditLogModel, {
    transform: applyAuditLogTransform,
    searchable: {
        /**
         * All six are closed vocabularies or opaque ids — matched verbatim, never as a regex.
         * `outcome` in particular must not be a partial match: 'fail' silently matching 'failure'
         * would make a filtered view quietly disagree with the numbers next to it.
         */
        exact: {
            actor: 'actorUserId',
            action: 'action',
            outcome: 'outcome',
            target: 'targetId',
            subject: 'subjectId',
            credential: 'actorCredentialId'
        }
    }
});

/** The filters a person types an id into; every other filter is passed on as typed. */
const ID_FILTERS = ['actor', 'target', 'subject'] as const;

/**
 * The base `search`, with the id filters turned into the spelling a row is written with. A filter
 * is typed by a person, a row is written from a stored id, so `65DC…` must find `65dc…`; any
 * other text, a locale tag or a key name, is left as it was typed.
 */
const search: typeof base.search = (filters, scope, sort) => {
    const typed: AuditLogSearchFilters = { ...filters };
    for (const name of ID_FILTERS) {
        const value = typed[name];
        if (value) typed[name] = toStoredId(value.trim());
    }
    return base.search(typed, scope, sort);
};

/**
 * Newest first, with `_id` breaking ties.
 *
 * Not `DEFAULT_SORT`: this model sets `timestamps: false` and carries its own `timestamp`, so the
 * shared constant would sort on a field that does not exist. The `_id` tiebreaker is what the
 * shared one is for — `timestamp` is not unique, and a paged read whose tie order moves between
 * its count and its page returns a document twice or not at all.
 */
export const AUDIT_SORT: Record<string, 1 | -1> = { timestamp: -1, _id: -1 };

/**
 * The `(since, until]` window as a scope fragment rather than a declared filter.
 *
 * `since` is exclusive and `until` inclusive, so two windows that meet at T tile: every row is
 * read once, none twice. Both bounds share ONE `timestamp` key: as two fragments spread side by
 * side, the second would overwrite the first.
 *
 * The spec's `ranges` coerce their bounds with `Number()`, which is right for a price and wrong
 * for a date. `scope` is merged after `buildWhere` and never passes through it, so the bounds
 * arrive at Mongo as the `Date`s the controller parsed.
 */
const windowScope = (since?: Date, until?: Date): Record<string, unknown> =>
    since || until
        ? { timestamp: { ...(since && { $gt: since }), ...(until && { $lte: until }) } }
        : {};

/**
 * A metadata flag as a scope fragment: a flag is only ever written as `true`, so the filter keeps
 * the entries carrying it. The name reaches here already checked against the contract's
 * `AuditFlag` enum by the controller's generated schema; a caller inside the app passes a literal.
 *
 * @param flag - the metadata key that must be `true`, or `undefined` for no filter
 */
const flagScope = (flag?: string): Record<string, unknown> =>
    flag === undefined ? {} : { [`metadata.${flag}`]: true };

/**
 * Where the next page of an actor's own entries starts, newest first. `timestamp` alone is not
 * unique, so `seen` names the ids already returned AT that timestamp: the next page takes everything
 * at or before it except those.
 */
export interface OwnEntriesCursor {
    timestamp: Date;
    seen: Types.ObjectId[];
}

/** One page of an actor's own entries, and where the one after it starts. */
interface OwnEntriesPage {
    items: AuditEntryItem[];
    /** `undefined` when this page was the last. */
    next: OwnEntriesCursor | undefined;
}

/**
 * The cursor for the page after `rows`: the oldest timestamp reached, with every id already
 * returned at that timestamp (carried over from `after` when the page did not move past it).
 *
 * @param rows - the page just read, newest first, never empty
 * @param after - the cursor the page was read from
 */
const cursorAfter = (
    rows: { _id: Types.ObjectId; timestamp: Date }[],
    after: OwnEntriesCursor | undefined
): OwnEntriesCursor => {
    const { timestamp } = rows.at(-1)!;
    const atEdge = rows.filter((row) => row.timestamp.getTime() === timestamp.getTime());
    const carried = after?.timestamp.getTime() === timestamp.getTime() ? after.seen : [];
    return { timestamp, seen: [...carried, ...atEdge.map((row) => row._id)] };
};

/**
 * One page of an actor's OWN entries by keyset cursor, for the account's data export.
 *
 * No `countDocuments` and no `skip`: the shared `search` counts and skips on every page, so reading
 * an actor's whole trail that way costs work quadratic in its length. This walks the
 * `{ actorUserId, timestamp }` index from where the last page ended, so each page costs a page.
 *
 * @param actor - the account whose entries are read; never anyone else's
 * @param after - the cursor the previous page returned, or `undefined` for the first page
 * @param limit - the page size
 */
const ownEntriesPage = (
    actor: string,
    after: OwnEntriesCursor | undefined,
    limit: number
): Promise<OwnEntriesPage> =>
    auditLogModel
        .find({
            actorUserId: actor,
            ...(after ? { timestamp: { $lte: after.timestamp }, _id: { $nin: after.seen } } : {})
        })
        .sort({ timestamp: -1 })
        .limit(limit)
        .lean<{ _id: Types.ObjectId; timestamp: Date }[]>()
        .exec()
        .then((rows) => {
            /**
             * The cursor first: `normalize` rewrites each row in place (`timestamp` becomes a
             * string, `_id` goes), and the cursor needs both as they were stored.
             */
            const next = rows.length < limit ? undefined : cursorAfter(rows, after);
            return { items: base.normalize(rows), next };
        });

/** One consultation row, reduced to what the person is told: when, and what kind of record. */
export interface ConsultationRow {
    timestamp: Date;
    action: string;
    targetType: string;
    targetId: string;
}

/** The projection both consultation reads share: the actor is never selected, so it cannot reach an answer. */
const CONSULTATION_SELECT = { _id: 0, timestamp: 1, action: 1, targetType: 1, targetId: 1 };

/**
 * The rows that name `subject` and whose action is in `actions`, no older than `since`. Reads the
 * `{ subjectId, timestamp }` index.
 *
 * @param subject - the person whose data was consulted
 * @param actions - the actions that count as a consultation
 * @param since - the oldest `timestamp` to include
 */
const consultationFilter = (subject: string, actions: readonly string[], since: Date) => ({
    subjectId: subject,
    action: { $in: actions },
    timestamp: { $gte: since }
});

/**
 * Every consultation of `subject`, newest first, for the data export. Returns the actor-free
 * projection ({@link CONSULTATION_SELECT}).
 *
 * @param subject - the person whose data was consulted
 * @param actions - the actions that count as a consultation
 * @param since - the oldest `timestamp` to include
 */
const consultationsOf = (
    subject: string,
    actions: readonly string[],
    since: Date
): Promise<ConsultationRow[]> =>
    auditLogModel
        .find(consultationFilter(subject, actions, since))
        .select(CONSULTATION_SELECT)
        .sort({ timestamp: -1 })
        .lean<ConsultationRow[]>()
        .exec();

/**
 * One page of the same consultations as {@link consultationsOf}, newest first. `_id` breaks ties,
 * so a page and its count never disagree about an equal timestamp (the sort is in memory, as
 * `GET /audit`'s is).
 *
 * @param subject - the person whose data was consulted
 * @param actions - the actions that count as a consultation
 * @param since - the oldest `timestamp` to include
 * @param pagination - the page asked for
 */
const consultationsPage = (
    subject: string,
    actions: readonly string[],
    since: Date,
    pagination: { page?: number; pageSize?: number }
): Promise<{ rows: ConsultationRow[]; meta: PaginatedMeta }> => {
    const paging = normalizePagination(pagination);
    const filter = consultationFilter(subject, actions, since);

    return Promise.all([
        auditLogModel.countDocuments(filter).exec(),
        auditLogModel
            .find(filter)
            .select(CONSULTATION_SELECT)
            .sort(AUDIT_SORT)
            .skip(paging.skip)
            .limit(paging.pageSize)
            .lean<ConsultationRow[]>()
            .exec()
    ]).then(([totalItems, rows]) => ({ rows, meta: buildPaginatedMeta(paging, totalItems) }));
};

/**
 * Not the base repository's full surface. An audit trail is append-and-read: no
 * `save`, no `deleteOne`, so the type is what refuses an edit rather than a reviewer.
 */
const ledger: AppendOnlyLedger<AuditLogDocument, AuditEntryItem> = { create: base.create, search };

/** The ledger's one write and one read, and the audit trail's own scopes and pages. */
export const auditLogRepository = {
    ...ledger,
    windowScope,
    flagScope,
    ownEntriesPage,
    consultationsOf,
    consultationsPage
};
