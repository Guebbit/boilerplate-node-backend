/**
 * @module
 * The generic repository factory every module's `repository.ts` builds on: CRUD plus search,
 * built once against a Mongoose model and a declared {@link SearchSpec}, so no module hand-rolls
 * `$regex`/`$elemMatch`/`ObjectId` conversion or the lean→normalized mapping. A module spreads the
 * factory's result into its own repository object — no `extends`, no protected hook — so one that
 * can't honour part of the contract narrows its own type instead of inheriting a method it must
 * break.
 *
 * @see docs/understand/mongodb-mongoose.md#what-each-piece-does
 */

import { isObjectIdOrHexString, Types } from 'mongoose';
import type { ClientSession, Model, Document, QueryFilter } from 'mongoose';
import {
    normalizePagination,
    buildPaginatedMeta,
    addTextFilter,
    addRegexFilter,
    toSearchPattern,
    DEFAULT_SORT,
    withTiebreaker,
    sortCollation,
    sortOf,
    type SORT_COLLATION,
    type PaginatedMeta
} from './search';
import { checkedDelete, fencedSave, type DeleteOutcome } from './versioning';
import type { SerializeTransform } from './serialize';

/**
 * What `.lean()` actually hands back: `TDocument`'s own fields, none of `Document`'s instance
 * machinery (`save`, `toObject`, `isNew`, …) and no `id` virtual — `.lean()` skips virtuals, so a
 * lean read never has one. `_id` is restored explicitly: `Document` declares it too, so the
 * `Omit` would otherwise drop it along with everything else `Document` owns.
 */
export type Lean<TDocument extends Document> = Omit<TDocument, keyof Document | 'id'> &
    Pick<TDocument, '_id'>;

/**
 * The wire shape a repository's `transform` produces when it does nothing beyond the shared
 * `_id` → `id` rename — {@link Lean}, minus `_id`, plus a string `id`. A repository whose
 * `transform` also omits a field (a secret, document-only bookkeeping) or derives one (a computed
 * total, a stringified date) composes its own narrower or wider `TWire` instead of using this
 * directly — see `createRepository`'s own `TWire` parameter.
 */
export type Wire<TDocument extends Document> = Omit<Lean<TDocument>, '_id'> & { id: string };

/**
 * The ceiling `findAll` applies when a caller names no limit. A backstop against an unbounded
 * collection scan, not a page size — paging goes through `search`.
 */
const FIND_ALL_LIMIT = 1000;

/** Pagination/sort options shared across all repository `findAll` calls. */
export interface FindAllOptions {
    /** Sort order, per Mongo query syntax. */
    sort?: Record<string, 1 | -1>;
    /**
     * String comparison rules for the whole query, filters included; from {@link sortCollation}.
     */
    collation?: typeof SORT_COLLATION;
    /** Documents to skip before the page starts. */
    skip?: number;
    /** How many documents at most. Defaults to {@link FIND_ALL_LIMIT}. */
    limit?: number;
}

/**
 * What a collection can be filtered by: filter key (what the caller sends) → Mongo path it targets.
 *
 * Declaring this per repository keeps `$regex`/`$elemMatch`/`$gte`/`ObjectId` out of services — a
 * service says *what* to filter, the repository owns *how* it becomes a query. Empty/blank/nullish
 * values are skipped throughout: `?text=` is an absent filter, not a request to match the empty
 * string.
 */
export interface SearchSpec {
    /** Holds a document id. Coerced to `ObjectId` — a string never matches one. */
    objectIds?: Record<string, string>;
    /** Matched verbatim (trimmed). */
    exact?: Record<string, string>;
    /**
     * Matched as a boolean, and the value must already BE one.
     *
     * Controllers decode first (a list handler coerces `active`, `readInput`'s `booleans` does
     * the same for bodies) because `?active=false` arrives as the truthy string `'false'`.
     * Coercing again here would only hide a controller that forgot to.
     */
    booleans?: Record<string, string>;
    /** Matched case-insensitively against one field. */
    regex?: Record<string, string>;
    /** Matched case-insensitively against any element of an array field. */
    arrayRegex?: Record<string, string>;
    /** Mongo paths the single `text` filter searches together. */
    text?: string[];
    /**
     * What `sort` may order by: wire field (as the contract's enum spells it) → Mongo path.
     * A field absent here is unsortable, however the caller spells it.
     */
    sortable?: Record<string, string>;
    /** Mongo path → the two filter keys bounding it, e.g. `price: { min: 'priceMin', … }`. */
    ranges?: Record<string, { min: string; max: string }>;
    /** Mongo path → the two filter keys bounding it as instants, e.g. `createdAt: { min: 'createdFrom', … }`. */
    dateRanges?: Record<string, { min: string; max: string }>;
    /**
     * Whether a field holds a value at all, from a boolean filter — `disabled: 'disabledAt'` reads
     * `true` as "disabled" and `false` as "not". Same pre-decoded boolean as `booleans`.
     */
    presence?: Record<string, string>;
    /**
     * The Mongo path holding the soft-delete stamp, read from the filter key `deleted`: `only`
     * keeps stamped rows, `exclude` keeps live ones, `include` or absent adds no clause. No
     * default here — the HTTP contract owns `exclude`, so an internal read that omits it still
     * sees every row.
     */
    softDelete?: string;
}

/** Treat empty/blank/nullish as "the caller did not filter on this". */
const isPresent = (value: unknown): boolean =>
    value !== undefined && value !== null && (typeof value !== 'string' || value.trim() !== '');

/**
 * Coerce an id to a BSON ObjectId.
 *
 * Throws on a malformed id, which is the safe direction: an aggregation `$match` does not cast
 * the way `find()` does, so a raw string there matches nothing and reads as "no results"
 * rather than as the bad input it is.
 */
export const toObjectId = (value: unknown): Types.ObjectId => new Types.ObjectId(String(value));

/**
 * Whether a value is a stored id: a string of exactly 24 hex characters, in either case.
 * The one id check of the codebase; a non-string is not an id, however it prints.
 *
 * Mongoose `isObjectIdOrHexString`: true for an ObjectId instance or a 24-hex string. The strict
 * rule excludes what the broad `isValid` castable check lets through: any 12-character string
 * (the 12-byte binary form), a number, or an object with a `toString`.
 * https://mongoosejs.com/docs/api/mongoose.html#Mongoose.prototype.isObjectIdOrHexString()
 *
 * @param id - the candidate, as the caller carried it
 */
export const isObjectIdString = (id: unknown): id is string =>
    typeof id === 'string' && isObjectIdOrHexString(id);

/**
 * The stored spelling of an id: lower-case hex, which is how every id is written.
 * Any text that is not an id comes back unchanged, so a filter that may hold either is safe to pass.
 *
 * @param id - text a caller typed, in any case
 */
export const toStoredId = (id: string): string => (isObjectIdString(id) ? id.toLowerCase() : id);

/**
 * A filter value as a `Date`, or `undefined` when it is absent or not an instant.
 * @param value - an ISO string or a `Date`
 */
const toDate = (value: unknown): Date | undefined => {
    if (!isPresent(value) || (typeof value !== 'string' && !(value instanceof Date)))
        return undefined;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
};

/**
 * Compile a filter bag into a Mongo query, per the collection's declared spec.
 *
 * Reached through the bound `buildWhere` on the factory result — a repository with an aggregation uses it
 * to build an aggregation `$match` from the same rules.
 */
const buildWhere = (filters: object, spec: SearchSpec): Record<string, unknown> => {
    /**
     * `object` and not `Record<string, unknown>` for the filter bag: the generated request DTOs
     * are interfaces, which TypeScript denies an implicit index signature, so the stricter type
     * would force every caller to cast. The one cast that makes keys readable is confined here.
     */
    const bag = filters as Record<string, unknown>;
    const where: Record<string, unknown> = {};

    /**
     * A batch read: `$in` for an array, equality for a scalar. `toObjectId` still throws per
     * element on a malformed id — a bad id in a batch is a 422 about that request, not a silently
     * empty page. An empty array is "no filter" here too; the contract's `minItems: 1` is the
     * real guard, this is belt and braces for `scripts/ops/` scripts that reach the repository directly.
     */
    for (const [key, path] of Object.entries(spec.objectIds ?? {})) {
        const value = bag[key];
        if (Array.isArray(value)) {
            const ids = value
                .filter((entry) => isPresent(entry))
                .map((entry) => toObjectId(String(entry).trim()));
            if (ids.length > 0) where[path] = { $in: ids };
        } else if (isPresent(value)) where[path] = toObjectId(String(value).trim());
    }

    for (const [key, path] of Object.entries(spec.exact ?? {}))
        if (isPresent(bag[key])) where[path] = String(bag[key]).trim();

    // Type check, not `isPresent`: `false` is a filter, and the value is pre-decoded by now.
    for (const [key, path] of Object.entries(spec.booleans ?? {}))
        if (typeof bag[key] === 'boolean') where[path] = bag[key];

    /**
     * `null` matches a missing field and an explicit null alike, so either spelling of "unset" in
     * a stored document reads the same.
     */
    for (const [key, path] of Object.entries(spec.presence ?? {}))
        if (typeof bag[key] === 'boolean') where[path] = bag[key] ? { $ne: null } : null;

    if (spec.softDelete) {
        if (bag.deleted === 'only') where[spec.softDelete] = { $ne: null };
        else if (bag.deleted === 'exclude') where[spec.softDelete] = null;
    }

    // Both regex helpers escape the input — an unescaped `$regex` is a public ReDoS.
    for (const [key, path] of Object.entries(spec.regex ?? {}))
        addRegexFilter(where, path, bag[key]);

    /**
     * `toSearchPattern` rather than `escapeRegex`: this is caller text on its way into a pattern,
     * so it needs the control-character strip too — a NUL here is a 500 from `POST /notes/search`.
     * `undefined` means nothing searchable survived, and an absent filter is the honest answer.
     */
    for (const [key, path] of Object.entries(spec.arrayRegex ?? {})) {
        const pattern = toSearchPattern(bag[key]);
        if (pattern !== undefined) where[path] = { $elemMatch: { $regex: pattern, $options: 'i' } };
    }

    if (spec.text && spec.text.length > 0) addTextFilter(where, bag.text, spec.text);

    // Each bound is optional and independent: one-sided ranges are normal.
    for (const [path, bounds] of Object.entries(spec.ranges ?? {})) {
        const range: Record<string, number> = {};
        const min = Number(bag[bounds.min]);
        const max = Number(bag[bounds.max]);
        // `NaN` checked separately: a non-numeric bound is dropped, not sent to Mongo.
        if (isPresent(bag[bounds.min]) && !Number.isNaN(min)) range.$gte = min;
        if (isPresent(bag[bounds.max]) && !Number.isNaN(max)) range.$lte = max;
        if (Object.keys(range).length > 0) where[path] = range;
    }

    // Same one-sided rule as `ranges`, over dates. An unparseable bound is dropped like a NaN one.
    for (const [path, bounds] of Object.entries(spec.dateRanges ?? {})) {
        const range: Record<string, Date> = {};
        const min = toDate(bag[bounds.min]);
        const max = toDate(bag[bounds.max]);
        if (min) range.$gte = min;
        if (max) range.$lte = max;
        if (Object.keys(range).length > 0) where[path] = range;
    }

    return where;
};

/** A page of already-normalized, wire-shaped results plus its pagination meta. */
export interface PaginatedResult<TWire> {
    items: TWire[];
    meta: PaginatedMeta;
}

/** Configuration passed to {@link createRepository}: the model's transform and its optional search spec. */
export interface RepositoryOptions {
    /**
     * The model's wire-shape serializer, applied by `normalize` — and so by `search`.
     * `.lean()`/`.aggregate()` bypass the schema's `toJSON`, so plain objects still carry
     * `_id`/`__v`; this is what lets the factory return already-serialized results.
     */
    transform: SerializeTransform;
    /** What `search()` accepts. Omit for collections that are never searched. */
    searchable?: SearchSpec;
}

/**
 * The factory's return type, written out rather than inferred.
 *
 * Mongoose's `Query` generics are large enough that TypeScript refuses to serialize the
 * inferred shape at an export boundary (TS7056) once it is spread into a repository object.
 * Naming the contract fixes that, and doubles as the one place to read what a repository can do.
 */
export interface Repository<TDocument extends Document, TWire> {
    /**
     * Fetch one document by `_id`, as a hydrated document.
     *
     * Resolves a Promise rather than handing back Mongoose's Query builder: a Query escaping
     * the repository lets any caller chain `.select()`/`.lean()` onto it, which is the layering
     * leak this factory exists to close. Need a plain object? See `findByIdRaw`.
     */
    findById: (id: string) => Promise<TDocument | null>;
    /** Fetch the first document matching a filter, as a hydrated document. */
    findOne: (where: QueryFilter<TDocument>) => Promise<TDocument | null>;
    /**
     * Fetch one document as a plain, **untransformed** object.
     *
     * For embedding a snapshot in another document: the stored copy must keep its `_id`, so
     * this deliberately skips `normalize`. So does `findAll`; `search` is the only read that
     * returns serialized output.
     */
    findByIdRaw: (id: string) => Promise<Lean<TDocument> | null>;
    /** Fetch a filtered, sorted, paginated list as lean objects — **not** normalized. */
    findAll: (
        where?: QueryFilter<TDocument>,
        options?: FindAllOptions
    ) => Promise<Lean<TDocument>[]>;
    /**
     * Fetch every document whose id is in the list, as lean objects — returns every id, past the
     * `findAll` default cap. An id that matches nothing is simply absent. A malformed id rejects
     * the promise rather than throwing out of the call.
     */
    findByIds: (ids: readonly string[]) => Promise<Lean<TDocument>[]>;
    /** Count the documents matching a filter. */
    count: (where?: QueryFilter<TDocument>) => Promise<number>;
    /**
     * Insert a new document.
     *
     * @param data - the fields to write
     * @param session - joins the insert to the caller's own transaction; omitted, it stands alone
     */
    create: (data: Partial<TDocument>, session?: ClientSession) => Promise<TDocument>;
    /**
     * Persist in-memory changes to an already-fetched document.
     *
     * @param document - the hydrated document to save
     * @param session - joins the save to the caller's own transaction; omitted, it stands alone
     */
    save: (document: TDocument, session?: ClientSession) => Promise<TDocument>;
    /**
     * Construct a document WITHOUT persisting it — `isNew` stays `true` until something calls
     * `save()`. For a caller that needs the real hydrated shape (defaults included) to hand back
     * without ever writing to the collection.
     */
    build: (data: Partial<TDocument>) => TDocument;
    /**
     * Remove a single document.
     *
     * @param session - joins the delete to the caller's own transaction. Omitted, the delete
     * runs on its own, outside any transaction.
     */
    deleteOne: (document: TDocument, session?: ClientSession) => Promise<void>;
    /**
     * Filter → count → page → normalize, per the declared search spec. Answers wire rows, not documents.
     * `scope` is required: name whose rows are readable, or say {@link UNSCOPED}.
     */
    search: (
        filters: object | undefined,
        scope: Record<string, unknown>,
        sort?: Record<string, 1 | -1>
    ) => Promise<PaginatedResult<TWire>>;
    /** Apply the model's transform to lean/aggregate output, producing this collection's wire shape. */
    normalize: (items: unknown[]) => TWire[];
    /** Build a Mongo filter from a filter bag, per the declared search spec. */
    buildWhere: (filters: object) => Record<string, unknown>;
}

/**
 * The surface an append-only collection may use: write new rows, read them back — never
 * `deleteOne`, `save` or `build`, which a trail an application can edit or hydrate-and-mutate is
 * not a trail. A module with such a collection (an audit log, a stock ledger) types its exported
 * repository through this instead of the full {@link Repository}, so the missing methods are a
 * compile error at the export, not just methods nobody happens to call yet.
 */
export type AppendOnlyLedger<TDocument extends Document, TWire> = Pick<
    Repository<TDocument, TWire>,
    'create' | 'search'
>;

/**
 * Brand on {@link UNSCOPED}: it makes "every row" a named, greppable choice at the call site.
 * A caller's own scope stays a plain `Record<string, unknown>`: an unrestricted caller's compiled
 * scope is itself `{}`, meaning "this caller's scope happened to be unrestricted". `UNSCOPED`
 * means "deliberately everyone".
 */
declare const unscopedBrand: unique symbol;

/**
 * "No restriction": the scope for a read that is meant to see every row (a staff-only list, a
 * ledger). Pass it to `search()` instead of an empty object so review can see the choice.
 */
export const UNSCOPED: Readonly<Record<string, never>> & { readonly [unscopedBrand]: true } =
    // `Object.freeze({})` carries no brand at runtime; the cast only names the type-level tag.
    Object.freeze({}) as Readonly<Record<string, never>> & { readonly [unscopedBrand]: true };

/**
 * A filter narrowed by an authorization scope: both must match. The scope alone when there is no
 * filter, the filter alone when there is no scope, `$and` of the two otherwise.
 *
 * @param filter - what the caller asked for
 * @param scope - what the caller may see
 */
export const withScope = (
    filter: Record<string, unknown>,
    scope: Record<string, unknown>
): Record<string, unknown> => {
    if (Object.keys(scope).length === 0) return filter;
    if (Object.keys(filter).length === 0) return scope;
    return { $and: [filter, scope] };
};

/**
 * Creates the standard CRUD operations for a Mongoose model.
 *
 * Owns the Mongo-specific knowledge a service must not carry (id coercion, lean→normalized
 * mapping, filter-bag → query) and is consumed by SPREAD, not `extends` — so a module that can't
 * honour part of the contract narrows its own type instead of inheriting a method it must break.
 */
export function createRepository<TDocument extends Document, TWire>(
    mongooseModel: Model<TDocument>,
    options: RepositoryOptions
): Repository<TDocument, TWire> {
    const { transform, searchable = {} } = options;

    /**
     * Normalize a batch of lean/aggregate results.
     *
     * `.lean()` returns plain objects; the transform rewrites their keys in place. `transform`
     * itself stays `Record<string, unknown> -> Record<string, unknown>` — one function serves
     * every model — so this is the one place that states the shape a GIVEN model's transform
     * actually produces. The single cast this factory makes: everywhere downstream reads the
     * result as `TWire`, never `unknown` again.
     */
    const normalize = (items: unknown[]): TWire[] => {
        const transformed: unknown[] = items.map((item) =>
            transform(item as Record<string, unknown>)
        );
        /**
         * `transform` is the repository's own mapping from a stored row to `TWire`, so each item is
         * one.
         */
        return transformed as TWire[];
    };

    /** Hydrated — callers may mutate and `save()` the result. */
    const findById = (id: string): Promise<TDocument | null> => mongooseModel.findById(id).exec();

    /** Hydrated — callers may mutate and `save()` the result. */
    const findOne = (where: QueryFilter<TDocument>): Promise<TDocument | null> =>
        mongooseModel.findOne(where).exec();

    /** Lean and untransformed, so the `_id` survives — for embedded snapshots. */
    const findByIdRaw = (id: string): Promise<Lean<TDocument> | null> =>
        mongooseModel.findById(id).lean<Lean<TDocument> | null>().exec();

    /**
     * Filtered, sorted, paginated list. Plain objects, and NOT normalized — `search()` is the
     * path that also normalizes.
     */
    const findAll = (
        where: QueryFilter<TDocument> = {},
        /**
         * `sort` defaults to `DEFAULT_SORT` because this applies `skip`, and a non-unique sort
         * makes which documents a page contains undefined. A caller's own sort is closed with
         * `_id` below, so no caller has to remember to.
         */
        { sort = DEFAULT_SORT, collation, skip = 0, limit = FIND_ALL_LIMIT }: FindAllOptions = {}
    ): Promise<Lean<TDocument>[]> => {
        const query = mongooseModel.find({ ...where }).lean<Lean<TDocument>[]>();
        /**
         * Query#collation: string comparison rules for the whole query, filters too, so the count
         * beside it must get the same; the default binary rules stay for every read that did not
         * ask for one.
         */
        if (collation) query.collation(collation);
        return query.sort(withTiebreaker(sort)).skip(skip).limit(limit).exec();
    };

    /**
     * Every document whose id is listed. The limit is the list's own length, so the 1000-row
     * `findAll` ceiling cannot silently drop the tail of a long list. `Promise.resolve().then`
     * turns `toObjectId`'s throw on a malformed id into a rejection, like every other failure here.
     */
    const findByIds = (ids: readonly string[]): Promise<Lean<TDocument>[]> =>
        Promise.resolve().then(() =>
            findAll({ _id: { $in: ids.map((id) => toObjectId(id)) } }, { limit: ids.length })
        );

    /** Count the documents matching a filter. */
    const count = (where: QueryFilter<TDocument> = {}): Promise<number> =>
        mongooseModel.countDocuments(where);

    /**
     * Insert a new document, optionally as part of the caller's own transaction.
     * Mongoose: `Model.create` takes `{ session }` only in its array form, whose typing does not
     * fit a generic document; `new Model(data).save({ session })` is the documented equivalent.
     * https://mongoosejs.com/docs/transactions.html
     */
    const create = (data: Partial<TDocument>, session?: ClientSession): Promise<TDocument> =>
        session ? new mongooseModel(data).save({ session }) : mongooseModel.create(data);

    /**
     * Persist in-memory changes to an already-fetched document — checked and fenced against the
     * request's `If-Match` when one names this row (`./versioning`), a plain `save()` otherwise.
     */
    const save = (document: TDocument, session?: ClientSession): Promise<TDocument> =>
        /**
         * Mongoose: `save({ session })` joins the write to that transaction.
         * https://mongoosejs.com/docs/transactions.html
         */
        fencedSave(document, () => document.save(session ? { session } : undefined));

    /**
     * Mongoose: `new Model(doc)` hydrates a document without writing it — defaults, casting and
     * virtuals all apply, and `isNew` stays `true` until something calls `.save()`.
     * https://mongoosejs.com/docs/api/model.html#Model()
     */
    const build = (data: Partial<TDocument>): TDocument => new mongooseModel(data);

    /**
     * Remove a single document, optionally as part of the caller's own transaction — checked
     * against the request's `If-Match` when one names this row (`./versioning`).
     */
    const deleteOne = (document: TDocument, session?: ClientSession): Promise<void> =>
        checkedDelete(
            document,
            // mongoose types `Document#deleteOne` as `any`; the cast restores the result it resolves to
            () => document.deleteOne(session ? { session } : undefined) as Promise<DeleteOutcome>
        );

    /**
     * Filter → count → page → normalize, in one call.
     *
     * `async` is load-bearing: `buildWhere` can throw synchronously (`toObjectId` rejects
     * anything but 24 hex chars), and without `async` that throw would escape before the
     * caller's `.then().catch()` is even built — Express then answers with an unauthenticated
     * 500 instead of a handled rejection (`POST /notes/search` with `{"id": ""}`, found by
     * `tests/fuzz/endpoints.fuzz.test.ts`).
     */
    const search = async (
        filters: object = {},
        scope: Record<string, unknown>,
        sort?: Record<string, 1 | -1>
    ): Promise<PaginatedResult<TWire>> => {
        const pagination = normalizePagination(filters);
        /**
         * Explicit argument, else the caller's `sort` filter through the whitelist, else the total
         * default: `count` and `findAll` are separate queries, so a tie can put one document on
         * two pages — see `DEFAULT_SORT`.
         */
        const chosen = sort ?? sortOf(filters, searchable.sortable);
        /**
         * `scope` is the caller's authorization boundary (own rows, publicly visible rows), which
         * no client-supplied filter may widen — so both must hold, under `$and`. A spread would
         * let one side's key replace the other's: two `$or`s, and one is silently dropped.
         *
         * Cast: `withScope` answers a plain record, and Mongoose's `QueryFilter` types it per
         * document. A key the schema does not know is refused at run time by `strictQuery: 'throw'`
         * (`mongoose-defaults.ts`), so the cast hides no typo.
         */
        const where = withScope(buildWhere(filters, searchable), scope) as QueryFilter<TDocument>;

        const collation = sortCollation(mongooseModel.schema, chosen);
        /**
         * Model.countDocuments with `{ collation }`: the driver's option, the same rule as the
         * page, so a list and its total never read a filter two ways. The public `count` has none.
         */
        const total = collation
            ? mongooseModel.countDocuments(where, { collation }).exec()
            : count(where);

        return total.then((totalItems) =>
            findAll(where, {
                sort: chosen ?? DEFAULT_SORT,
                collation,
                skip: pagination.skip,
                limit: pagination.pageSize
            }).then((items) => ({
                items: normalize(items),
                meta: buildPaginatedMeta(pagination, totalItems)
            }))
        );
    };

    return {
        findById,
        findOne,
        findByIdRaw,
        findAll,
        findByIds,
        count,
        create,
        save,
        build,
        deleteOne,
        search,
        normalize,
        // Bound to this collection's spec, so callers pass filters only.
        buildWhere: (filters: object) => buildWhere(filters, searchable)
    };
}
