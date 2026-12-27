/**
 * @module
 * Multi-source input binding: a value may arrive as a route param, a query string or a JSON body
 * field, and the same endpoint often accepts more than one — which is what lets one controller
 * serve an operation and its aliases (`GET /notes?text=x` and `POST /notes/search {text}`)
 * without duplicating the handler. This module owns the binding *rules*, behind one entry point,
 * `readInput`, so controllers don't re-assemble them.
 *
 * @see docs/understand/request-input.md#the-shape-in-one-picture
 */

import type { Request } from 'express';
import type { Caller, CallerContext, TenantCallerContext } from '@types';
import { coerceStringArray, getJson } from '@guebbit/js-toolkit';
import { parseBooleanWord } from '@infrastructure/config/fields';
import { isPlainObject, stripUndefined } from '@infrastructure/object-guards';

/**
 * Parse a string-transported value as a boolean.
 *
 * `!!value` cannot do this: `!!'false'` is `true`, so a form that unchecked a box still turned
 * the flag on, and `?hardDelete=false` permanently deleted the record. Anything not recognisable
 * as a boolean is returned untouched (hence `unknown`) so the validator downstream rejects it
 * rather than this helper inventing a value for it. Exported for `schemas.ts`'s multipart
 * boolean schemas, which need the same decode ahead of their own `z.boolean()`.
 */
export const parseFormBoolean = (value: unknown): unknown => {
    if (typeof value !== 'string') return value;
    /**
     * `??`, not the ternary `parseFormJson` needs: `parseBooleanWord` only ever returns
     * `boolean | undefined`, never `null`/`0`/`''`, so there is no falsy-but-valid case to protect.
     */
    return parseBooleanWord(value) ?? value;
};

/**
 * Parse a string-transported value as a number.
 *
 * Same shape as `parseFormBoolean`: a multipart body carries no types, so `'101'` would fail a
 * `z.number()` schema. Anything not a finite number is returned untouched so the validator's own
 * message applies — and an empty string is left alone too, since `Number('')` is `0` and a blank
 * field means "not sent", never "zero".
 */
const parseFormNumber = (value: unknown): unknown => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    if (trimmed === '') return value;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : value;
};

/**
 * Parse a string-transported value as JSON.
 *
 * Same shape as `parseFormBoolean`/`parseFormNumber`: a multipart body carries no types, so a
 * nested object arrives as a JSON-encoded string in one field. Anything not a string is returned
 * untouched (an application/json body already has real types); invalid JSON is returned
 * untouched too, so the validator downstream reports it rather than this helper throwing.
 *
 * `parsed === undefined` rather than `??`: valid JSON can decode to `null`, `0` or `''`, and
 * `??` would treat those as failures and fall back to the raw string instead of the parsed value.
 */
const parseFormJson = (value: unknown): unknown => {
    if (typeof value !== 'string') return value;
    const parsed = getJson(value);
    return parsed === undefined ? value : parsed;
};

/**
 * Parse a string-transported comma-separated list (JSON:API `sort=-price,title`) into tokens.
 *
 * A repeated key arrives as an array and each entry is split too. Blank (no token at all) comes
 * back `undefined`, so `?sort=` means "not sent", never a refused empty list. A value that is not
 * strings all the way down (`?sort[a]=b`) is returned untouched for the validator to refuse.
 */
export const parseFormCsvList = (value: unknown): unknown => {
    const entries: unknown[] = Array.isArray(value) ? value : [value];
    if (!entries.every((entry): entry is string => typeof entry === 'string')) return value;
    const tokens = entries
        .flatMap((entry) => entry.split(','))
        .map((token) => token.trim())
        .filter((token) => token !== '');
    return tokens.length > 0 ? tokens : undefined;
};

/** The three places a value can arrive from. Named so a route can declare which ones it reads. */
export type RequestInputSource = 'params' | 'body' | 'query';

/**
 * Which route surface is reading — a CLOSED set, so precedence is a property of the surface rather
 * than an ordering chosen by whoever wrote the newest controller. A sixth combination has to be
 * added deliberately, where it can be reviewed against the spec.
 *
 * @see docs/understand/request-input.md#the-rules-behind-the-table
 */
export type RequestSurface = 'search' | 'list' | 'write' | 'create' | 'delete' | 'path';

/**
 * The sources each surface reads, HIGHEST precedence first — a CLOSED set, so precedence is a
 * property of the surface, not an ad hoc choice per controller.
 *
 * `search` reads body before query (unifies `POST .../search` and `GET ?text=`; a GET's body is
 * never parsed, so only the POST has one); `list` is query-only (a GET has no body semantics per
 * RFC 9110); `write` reads params before body, for a
 * route that carries an id in its path; `create` is body-only, for a route that never does —
 * declaring `write` there would claim a `params` source no such route offers; `delete` reads
 * params, then query, except `hardDelete` which is `anyTrue` and escapes ranking; `path` is
 * params-only, for a value that cannot arrive any other way.
 *
 * @see docs/understand/request-input.md#the-table
 */
const SURFACE_SOURCES: Record<RequestSurface, readonly RequestInputSource[]> = {
    search: ['body', 'query'],
    list: ['query'],
    write: ['params', 'body'],
    create: ['body'],
    delete: ['params', 'query'],
    path: ['params']
};

/**
 * What a route reads, and how.
 *
 * `surface` is the whole precedence rule, named once per route instead of being implied by which
 * extraction helper the controller happened to reach for. The remaining keys do not add sources —
 * every key present in any source the surface reads ends up on the result regardless — they only
 * say how a few specific fields are resolved or decoded on the way in.
 */
export interface RequestInputDeclaration<TId extends string> {
    /** Which route surface this is, and therefore which sources it reads. */
    surface: RequestSurface;
    /** Real identifiers: an empty value falls through to the next source. A repeated key stays an array and fails as a malformed id. */
    ids?: readonly TId[];
    /** Fields declared boolean by the contract — decoded on the string transports. */
    booleans?: readonly string[];
    /**
     * Fields resolved by OR across the sources instead of by precedence, decoded as booleans
     * without also being listed in `booleans`: any source `true` wins, an undecodable value is
     * passed through untouched, and otherwise it's `false` (absent if nothing stated one).
     *
     * For a flag whose default is `false` and rarely sent, a stated `true` is the only real
     * signal — ranking sources would let a default-shaped `false` outrank it. `hardDelete` is the
     * case this exists for.
     */
    anyTrue?: readonly string[];
    /** Fields declared numeric by the contract — decoded on the string transports. */
    numbers?: readonly string[];
    /** Fields declared `string[]` by the contract — decoded on the string transports. */
    stringArrays?: readonly string[];
    /**
     * Fields declared `string[]` that a query spells as a comma-separated list — `sort` is the one.
     * Decoded with {@link parseFormCsvList} on the string transports only: a JSON body's array is
     * taken as sent, one token per item, so a CSV inside an item is refused rather than split.
     */
    csvLists?: readonly string[];
    /**
     * Fields carrying a JSON-encoded nested value on the string transports — a multipart body has
     * no way to send an object except as a string in one field. Decoded with {@link parseFormJson};
     * a JSON body's own object is left untouched, same as every other decode kind here.
     */
    jsonFields?: readonly string[];
}

/**
 * `request.body` as a plain object, safe to index — never the array or scalar a body can also be.
 *
 * Express 5 leaves `request.body` `undefined` when nothing parsed it, and a JSON body is just as
 * legally a bare string, number, `null` or an array as it is an object. Every caller here means
 * "the object my controller reads fields off", so anything else collapses to `{}` rather than
 * being cast past what the type checker would otherwise catch.
 *
 * Typed by `body` alone (`Pick<Request, 'body'>`), not the full `Request`: `uploads.ts`'s caller
 * only has that much of the request to give it.
 *
 * @param request - the incoming request, or anything carrying its `body`
 */
export const bodyRecordOf = (request: Pick<Request, 'body'>): Record<string, unknown> => {
    /**
     * `request.body` is typed `any` by Express; routed through `unknown` before the narrowing
     * below so the `any` stops here rather than infecting every caller.
     */
    const body: unknown = request.body;
    return isPlainObject(body) ? body : {};
};

/**
 * Read a route's input according to one declaration, so the multi-source rules aren't
 * re-assembled at every call site.
 *
 * Four rules: precedence goes by presence over the surface's sources, highest first (the highest
 * source carrying a key wins, whatever its value; declared `ids` are the one `||` chain); an explicit
 * `undefined` key is dropped rather than spread through as a Mongoose filter clause; absent stays
 * absent rather than defaulting to `false`/`[]`, so a partial update can't wipe what wasn't sent;
 * and only string transports (params, query, or a multipart body) get decoded — a JSON body keeps
 * its own types. `anyTrue` fields are the one exception: OR'd across sources, not ranked, because
 * a flag whose `false` is a default nobody typed has no honest precedence order.
 *
 * @returns everything as `unknown` — this layer decodes a transport, it does not validate, and
 * whatever it could not recognise has to reach the schema downstream intact. Declared ids are the
 * one exception, because their resolution rule already determines their type.
 */
export const readInput = <TId extends string = never>(
    request: Request,
    declaration: RequestInputDeclaration<TId>
): Record<string, unknown> & Partial<Record<TId, string>> => {
    const anyTrue = declaration.anyTrue ?? [];
    /**
     * `anyTrue` fields are booleans too. Folded in here rather than asked of the caller twice,
     * because an `anyTrue` field left undecoded would never see the `true` a query string spells.
     */
    const booleans = [...(declaration.booleans ?? []), ...anyTrue];
    const numbers = declaration.numbers ?? [];
    const stringArrays = declaration.stringArrays ?? [];
    const jsonFields = declaration.jsonFields ?? [];
    const csvLists = declaration.csvLists ?? [];
    const decodes =
        booleans.length > 0 ||
        numbers.length > 0 ||
        stringArrays.length > 0 ||
        jsonFields.length > 0 ||
        csvLists.length > 0;

    /**
     * Decoding happens per source rather than on the merged result, because whether a value needs
     * it depends on where it came from: `?active=false` is always the string, `{"active": false}`
     * never is. Only fields actually present are touched — see the "absent is not empty" rule.
     */
    const decode = (values: Record<string, unknown>): Record<string, unknown> => {
        const decoded = { ...values };
        for (const key of booleans)
            if (key in decoded) decoded[key] = parseFormBoolean(decoded[key]);
        for (const key of numbers) if (key in decoded) decoded[key] = parseFormNumber(decoded[key]);
        for (const key of stringArrays)
            if (key in decoded) decoded[key] = coerceStringArray(decoded[key]);
        for (const key of jsonFields)
            if (key in decoded) decoded[key] = parseFormJson(decoded[key]);
        for (const key of csvLists)
            if (key in decoded) decoded[key] = parseFormCsvList(decoded[key]);
        return decoded;
    };

    /**
     * The content type is inspected only when the declaration has something to decode, so a route
     * that declares neither never asks.
     */
    const stringTransport: Record<RequestInputSource, boolean> = {
        params: true,
        query: true,
        /**
         * Multipart is the only body not already typed: a JSON body needs no coercion, and
         * coercing it anyway would swallow a contract violation (`!!'not-a-boolean'` is `true`).
         * Express' `req.is` answers `null`, not `false`, for no body at all — hence `!!`.
         */
        body: decodes && !!request.is('multipart/form-data')
    };
    const values: Record<RequestInputSource, Record<string, unknown>> = {
        params: request.params,
        body: bodyRecordOf(request),
        query: request.query
    };
    const sources = SURFACE_SOURCES[declaration.surface].map((source) =>
        decodes && stringTransport[source] ? decode(values[source]) : values[source]
    );

    /**
     * Assigned lowest-precedence first, so higher ones overwrite. `Object.assign` copies keys
     * the same way a spread would — including `undefined` ones, removed by `stripUndefined`.
     */
    const merged = Object.assign({}, ...sources.toReversed()) as Record<string, unknown>;
    const result: Record<string, unknown> = stripUndefined(merged);

    /**
     * A `||` chain across the sources: the first non-empty value wins, and a source carrying an
     * empty string is only used if nothing better follows.
     */
    for (const key of declaration.ids ?? []) {
        let resolved: unknown;
        for (const source of sources) {
            /**
             * A repeated key arrives as an array and stays one, so it fails as a malformed id (422)
             * instead of silently picking an entry.
             */
            const value: unknown = source[key];
            if (value) {
                resolved = value;
                break;
            }
            if (value !== undefined) resolved ??= value;
        }
        // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- stripping the caller-named key from a plain record is the whole job
        if (resolved === undefined) delete result[key];
        else result[key] = resolved;
    }

    // OR across the sources rather than a ranking of them.
    for (const key of anyTrue) {
        /**
         * Blank and null are "not stated", exactly as `hardDeleteSchema`'s own preprocess reads
         * them — otherwise `?hardDelete=` would outvote a body that said true.
         */
        const stated = sources
            .map((source) => source[key])
            .filter((value) => value !== undefined && value !== null && value !== '');
        if (stated.length === 0) continue;
        /**
         * A value this layer could not decode is never outvoted: it reaches the schema and answers
         * 422, instead of a `true` somewhere else deciding on its behalf.
         */
        const undecoded = stated.find((value) => typeof value !== 'boolean');
        result[key] = undecoded ?? stated.includes(true);
    }

    // The declared shape is what the loops above just built; a record cannot express it.
    return result as Record<string, unknown> & Partial<Record<TId, string>>;
};

/**
 * A request that reached here without passing an auth guard.
 *
 * Not the `guest` role: this is what the TRAIL records for someone the resolver never saw, and an
 * empty key list is the honest answer to "what had this request proved". Anything that needs to
 * know what a stranger may DO asks `anonymousCaller()` in the kernel, which reads the role.
 *
 * `scope: 'platform'` here is not a claim about which world the request acts in — `permissions: []`
 * makes every scope-gated check fail alike — it is the branch of the union that needs no tenant id,
 * and this file (infrastructure) may not import the kernel's constant for the one site's `_id`.
 */
const STRANGER: Caller = {
    id: null,
    tenantId: null,
    scope: 'platform',
    permissions: [],
    unrestricted: false,
    system: false
};

/**
 * Build the `CallerContext` for the current request. Call once per controller, at the top, and
 * pass the result down to whichever service call ends up emitting.
 *
 * Structurally typed rather than `express.Request`: asking
 * for more than the minimum a helper reads is what breaks Express' contravariant handler typing.
 */
export const callerContextOf = (request: {
    caller?: Caller;
    authContext?: {
        analyticsConsent?: boolean;
        roles?: { tenant?: string | null };
        sessionEpoch?: number;
    };
    credentialId?: string;
    ip?: string;
    headers?: {
        'user-agent'?: string | string[];
        host?: string;
        'analytics-consent'?: string | string[];
    };
    requestId?: string;
    clientRequestId?: string;
    locale?: string;
}): CallerContext => {
    const rawUserAgent = request.headers?.['user-agent'];
    const rawConsentHeader = request.headers?.['analytics-consent'];
    const consentHeader = Array.isArray(rawConsentHeader) ? rawConsentHeader[0] : rawConsentHeader;
    return {
        caller: request.caller ?? STRANGER,
        /**
         * `null` (no membership) reads the same as "never resolved one" here — `actorRoleName`
         * has no separate spelling for "authenticated, but holds no role".
         */
        actorRoleName: request.authContext?.roles?.tenant ?? undefined,
        actorCredentialId: request.credentialId,
        ip: request.ip,
        /**
         * Node exposes a repeated header as an array; take the first rather than logging
         * '[object Object]'-style noise.
         */
        userAgent: Array.isArray(rawUserAgent) ? rawUserAgent[0] : rawUserAgent,
        host: request.headers?.host,
        requestId: request.requestId,
        clientRequestId: request.clientRequestId,
        /**
         * Absent until the locale middleware has run. Left absent rather than defaulted here: the
         * default belongs at the point of use, where `getDefaultLocale()` is the last term of a
         * precedence chain whose first term is the recipient's own stored preference.
         */
        locale: request.locale,
        sessionEpoch: request.authContext?.sessionEpoch,
        /**
         * A stored answer, yes or no, always wins: withdrawing consent must not be undone by a
         * header. Only a caller with no stored answer (a guest, or an account never asked) takes
         * the banner choice the frontend forwards, so it counts until the account holds an answer of
         * its own.
         * Three answers: `true`, `false`, and `undefined` for never asked. A header word that is
         * not recognised is read as not asked, never as a no. The word is decoded with
         * `parseBooleanWord`, never `Boolean(value)`, which would make the string `'false'` truthy.
         */
        analyticsConsent:
            request.authContext?.analyticsConsent ??
            (consentHeader === undefined ? undefined : parseBooleanWord(consentHeader))
    };
};

/**
 * {@link callerContextOf}, for a route every one of whose permission keys is tenant-scoped.
 *
 * The ONE place the tenant-scope narrowing happens. `requirePermission` has already refused a
 * platform caller on a tenant key by the time a controller runs, so the throw is unreachable
 * through a correctly guarded route — it exists because that invariant lives in
 * `shared/authorization-keys.generated.yaml`, which no type can see, and because {@link STRANGER} (the
 * fallback for a request no guard resolved) is deliberately platform-scoped.
 *
 * @param request - the same shape {@link callerContextOf} reads
 * @throws Error when the caller is in platform scope — a route mounted without a tenant-key guard,
 *   never anything a client can provoke
 */
export const tenantCallerContextOf = (
    request: Parameters<typeof callerContextOf>[0]
): TenantCallerContext => {
    const context = callerContextOf(request);

    if (context.caller.scope !== 'tenant') {
        throw new Error(
            '[request] tenantCallerContextOf on a platform-scope caller. This route is mounted ' +
                'without a tenant-scoped `requirePermission`, so nothing proved a site to act in.'
        );
    }

    return { ...context, caller: context.caller };
};

/**
 * The raw Express route template a request matched, or `undefined` when nothing did.
 *
 * Express types `request.route` as `any`, and it may hold a RegExp or an array for a route
 * declared that way; only a plain string names one template. Read through `unknown` so the `any`
 * stops here rather than leaking into every caller. Callers apply their own mount-point join and
 * normalization on top — idempotency fingerprinting and the HTTP metrics label want different
 * shapes from the same raw template.
 *
 * @param request - the request, read after routing
 */
export const routeTemplateOf = (request: Request): string | undefined => {
    const matched: unknown = request.route;
    const template = (matched as { path?: unknown } | undefined)?.path;
    return typeof template === 'string' ? template : undefined;
};
