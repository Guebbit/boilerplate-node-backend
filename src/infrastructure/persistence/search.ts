/**
 * @module
 * Shared pagination/filter helpers.
 * Extracts common search logic to satisfy OCP — new filter conventions
 * require changes in one place instead of every service.
 */

import { persistenceConfig } from '@infrastructure/persistence/config';

/** Raw page/size as they arrive off a request, before {@link normalizePagination} coerces them. */
export interface PaginationInput {
    /**
     * `unknown` rather than `number | string | null`: these values come straight off a request,
     * where a repeated query key arrives as an array and a JSON body can hold anything. The
     * coercion below already copes; a narrower type would only force callers to cast.
     */
    page?: unknown;
    pageSize?: unknown;
}

/** {@link normalizePagination}'s output: defaulted, numeric, and with the derived Mongo `skip`. */
export interface PaginationResult {
    page: number;
    pageSize: number;
    skip: number;
}

/** What {@link buildPaginatedMeta} returns alongside a page of results. */
export interface PaginatedMeta {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
}

/**
 * Upper bound for the deployment-configured page size.
 *
 * Mirrors `PageSize.maximum` in `openapi.yaml` but is repeated rather than imported: a caller's
 * value is rejected with a 422 at the edge, while this env var never passes through a request
 * schema, so a typo here would otherwise silently disable paging for every search. Exported for
 * {@link readAll}'s own callers, which need the same ceiling as the page size to loop with.
 */
export const MAX_CONFIGURED_PAGE_SIZE = 100;

/**
 * Apply pagination defaults and derive the skip.
 *
 * The single authority on what "page 1, ten per page" means; it does NOT bound the caller's own
 * out-of-range values — `@infrastructure/http/schemas` already rejects those with a 422 per
 * `openapi.yaml`, and clamping here too would mean the API advertised a limit it never enforced.
 * Only the structural guards remain (a page below 1, or a non-number, would produce a negative or
 * `NaN` skip). `NODE_SETTINGS_PAGINATION_PAGE_SIZE` is a *default*, not a cap — an explicit
 * `pageSize` from the caller still wins.
 */
export const normalizePagination = (input: PaginationInput = {}): PaginationResult => {
    const page = Math.max(1, Number(input.page ?? 1) || 1);
    /**
     * `|| 0` collapses '', null, NaN and 0 alike into "the caller did not ask", which is what
     * lets the fallback below take over.
     */
    const requestedPageSize = Number(input.pageSize) || 0;
    const configuredPageSize = Math.min(
        MAX_CONFIGURED_PAGE_SIZE,
        persistenceConfig().NODE_SETTINGS_PAGINATION_PAGE_SIZE
    );
    const pageSize = requestedPageSize > 0 ? requestedPageSize : configuredPageSize;
    return { page, pageSize, skip: (page - 1) * pageSize };
};

/**
 * Build pagination meta from total count.
 */
export const buildPaginatedMeta = (
    pagination: PaginationResult,
    totalItems: number
): PaginatedMeta => ({
    page: pagination.page,
    pageSize: pagination.pageSize,
    totalItems,
    totalPages: Math.ceil(totalItems / pagination.pageSize)
});

/**
 * Pages through `fetchPage` until it returns fewer than `pageSize` items, and returns every item
 * collected along the way — the "an incomplete Art. 15 answer must never look like a complete
 * one" rule a personal-data export needs, answered once here instead of a per-module page-size
 * cap that silently truncates past it. A short page is read as the last one: every caller asks
 * `fetchPage` for a FIXED `pageSize`, so returning fewer can only mean nothing is left.
 *
 * @param fetchPage - fetch page N (1-based), already filtered/sorted; returns just that page's items
 * @param pageSize - the fixed size every call to `fetchPage` is expected to request
 * @returns every item across every page, in arrival order
 */
export const readAll = <TItem>(
    fetchPage: (page: number) => Promise<TItem[]>,
    pageSize: number
): Promise<TItem[]> => {
    /**
     * One array pushed to, not rebuilt per page: spreading `[...collected, ...items]` copies every
     * item already collected on every page, which is quadratic in the number of pages.
     */
    const collected: TItem[] = [];
    const collectFrom = (page: number): Promise<TItem[]> =>
        fetchPage(page).then((items) => {
            collected.push(...items);
            return items.length < pageSize ? collected : collectFrom(page + 1);
        });

    return collectFrom(1);
};

/**
 * Escapes every regex metacharacter, so a user's search text is matched literally.
 *
 * Unescaped `$regex` input is a remote denial of service: MongoDB evaluates the pattern
 * server-side against every candidate document, and both search endpoints are public.
 *
 * @see docs/understand/security.md#why-search-text-is-escaped-before-it-reaches-regex
 */
export const escapeRegex = (value: string): string =>
    value.replaceAll(/[$()*+.?[\\\]^{|}]/g, String.raw`\$&`);

/**
 * C0 controls and DEL — everything a search box cannot produce and a pattern must not carry.
 *
 * A NUL is the one that actually breaks: MongoDB compiles `$regex` as a C string, so `\u0000`
 * in a pattern is rejected server-side and surfaces as a **500 on a public endpoint**.
 * `escapeRegex` doesn't cover it — escaping is about metacharacters, and a NUL isn't one.
 * The rest of the C0/DEL range goes with it: none of it is typeable into a search box or
 * meaningful to match on, and a rule with one exception is a rule someone forgets.
 */
// eslint-disable-next-line no-control-regex -- stripping control characters is this regex's entire purpose
const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F]/g;

/**
 * Turn caller text into a safe `$regex` pattern, or `undefined` when it says nothing: strip what
 * the pattern language cannot hold, then escape what it would otherwise interpret.
 *
 * `undefined` rather than an empty pattern is load-bearing — `$regex: ''` matches every document,
 * so a term that vanishes under stripping would invert the filter into "everything".
 *
 * @param value - raw text off the request
 * @returns an escaped pattern, or `undefined` if nothing searchable remains
 */
export const toSearchPattern = (value: unknown): string | undefined => {
    if (typeof value !== 'string' && typeof value !== 'number') return undefined;
    const cleaned = String(value).replaceAll(CONTROL_CHARACTERS, '').trim();
    return cleaned === '' ? undefined : escapeRegex(cleaned);
};

/**
 * Add a text-search $or clause to a Mongoose filter.
 * Searches across multiple fields with case-insensitive regex.
 */
export const addTextFilter = (
    where: Record<string, unknown>,
    text: string | undefined | null,
    fields: string[]
): void => {
    const pattern = toSearchPattern(text);
    if (pattern === undefined) return;
    where.$or = fields.map((field) => ({
        [field]: { $regex: pattern, $options: 'i' }
    }));
};

/**
 * Add a regex filter for a single field (case-insensitive).
 */
export const addRegexFilter = (
    where: Record<string, unknown>,
    field: string,
    value: string | undefined | null
): void => {
    const pattern = toSearchPattern(value);
    if (pattern === undefined) return;
    where[field] = {
        $regex: pattern,
        $options: 'i'
    };
};

/**
 * Newest first, with `_id` breaking ties.
 *
 * Not cosmetic: `createdAt` isn't unique (concurrent creates can land in the same millisecond),
 * and MongoDB doesn't order tied documents consistently between queries. Since `search()` issues
 * its count and its page as separate queries, an unstable tie order can return a document on both
 * pages or neither. `_id` is unique and monotonic, so adding it makes paging stable.
 */
export const DEFAULT_SORT: Record<string, 1 | -1> = { createdAt: -1, _id: -1 };

/**
 * Closes a sort with `_id`, so the order is total.
 *
 * Every query that applies `skip` needs one: a sort on a non-unique key leaves tied documents in an
 * order MongoDB may change between two queries, and a page boundary inside a tie repeats or skips
 * rows (see {@link DEFAULT_SORT}). A sort that already names `_id` is returned unchanged, so a
 * caller's own direction wins.
 *
 * @param sort - the sort a caller chose
 * @returns the same sort, ending in `_id` (descending when it had to be added)
 */
export const withTiebreaker = (sort: Record<string, 1 | -1>): Record<string, 1 | -1> =>
    '_id' in sort ? sort : { ...sort, _id: -1 };

/**
 * Case-insensitive ordering: without it "apple" files after "Zebra", which no customer expects
 * from a Title column. Strength 2 ignores case only: `é` sorts beside `e` and is still another
 * letter.
 * https://www.mongodb.com/docs/manual/reference/collation/
 */
export const SORT_COLLATION = { locale: 'en', strength: 2 } as const;

/**
 * The one method of a Mongoose `Schema` {@link sortCollation} reads. It may answer `undefined`
 * for a path the schema lacks, whatever Mongoose's own typing says.
 */
export interface SortSchema {
    /** The schema type behind a path: its kind, and the closed set of values when it has one. */
    path: (name: string) => { instance: string; options: { enum?: unknown } } | undefined;
}

/**
 * The collation a list uses, for its page AND its count: {@link SORT_COLLATION} when some sorted
 * path is free text, else none.
 *
 * A collation applies to the whole query, so it loosens the filters too. It is used only where
 * text order is visible; a list sorted by a date, a number or an enum keeps its filters exact.
 *
 * @param schema - the collection's schema, to tell a free text path from the rest
 * @param sort - the sort the list runs, or `undefined` for none
 * @returns the rule, or `undefined` when no sorted path is free text
 */
export const sortCollation = (
    schema: SortSchema,
    sort: Record<string, 1 | -1> | undefined
): typeof SORT_COLLATION | undefined => {
    if (!sort) return undefined;
    // An enum column needs no rule: every enum value sorted here is lower case,
    // so binary and `en` order it alike.
    const isFreeText = (path: string): boolean => {
        const type = schema.path(path);
        return type?.instance === 'String' && type.options.enum === undefined;
    };
    return Object.keys(sort).some((path) => isFreeText(path)) ? SORT_COLLATION : undefined;
};

/**
 * Turn sort tokens into a Mongo sort, through a per-collection whitelist.
 *
 * A token is a wire field, `-` prefixed for descending. A field outside `sortable` is dropped —
 * the contract enum already 422s it at the edge, so this is the repository's own guard for a
 * caller that skips the edge. `_id` closes the order, for the reason {@link DEFAULT_SORT} gives.
 *
 * @param tokens - the validated `sort` array off the request (anything else means no sort)
 * @param sortable - wire field → Mongo path
 * @returns the sort, or `undefined` when no token survived (the caller falls back to the default)
 */
export const resolveSort = (
    tokens: unknown,
    sortable: Readonly<Record<string, string>> = {}
): Record<string, 1 | -1> | undefined => {
    const sort: Record<string, 1 | -1> = {};
    // Tokens are the contract-validated array; anything else is no sort, never a string to split.
    for (const token of Array.isArray(tokens) ? (tokens as unknown[]) : []) {
        if (typeof token !== 'string') continue;
        const descending = token.startsWith('-');
        const field = descending ? token.slice(1) : token;
        // `hasOwn`: a token like `constructor` must not resolve through the prototype.
        const path = Object.hasOwn(sortable, field) ? sortable[field] : undefined;
        // The first mention of a field wins: `price,-price` cannot mean both.
        if (path !== undefined && !(path in sort)) sort[path] = descending ? -1 : 1;
    }
    return Object.keys(sort).length > 0 ? withTiebreaker(sort) : undefined;
};

/**
 * {@link resolveSort} off a whole filter bag: reads the caller's `sort` key, so a repository does
 * not cast the untyped bag itself.
 *
 * @param filters - the request's filters, `sort` among them when the caller sent one
 * @param sortable - wire field → Mongo path
 * @returns the sort, or `undefined` when no token survived
 */
export const sortOf = (
    filters: object,
    sortable: Readonly<Record<string, string>> = {}
): Record<string, 1 | -1> | undefined =>
    // `as`: the filter bag is untyped by design; `resolveSort` takes `unknown` and validates it.
    resolveSort((filters as { sort?: unknown }).sort, sortable);
