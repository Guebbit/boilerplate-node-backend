/**
 * @module
 * Every id a customer can put in a request, sorted into what it is. The ownership sweep
 * (`tests/contract/ownership-contract.test.ts`) holds each
 * `OWNED_*` entry to one claim: another customer's id answers exactly like an id that does not
 * exist.
 *
 * The sorting is by hand, the finding is not: the completeness check derives every path, body and
 * query id from the mounted routes and `openapi.yaml`, and fails when one is in no list or a list
 * entry is no longer derived.
 *
 * Key shapes:
 *   path id          `METHOD /path/:param` (the route as mounted, no trailing slash)
 *   body or query id `METHOD /path#field`, `[]` marking an array (`lines[].productId`)
 *   list             `METHOD /path`, a customer read with no id in its path, or a `…/search`
 *
 * A list has no id to swap, so it is held to the other half of the claim: read as one customer
 * with another's rows in the same collection, the answer holds none of them. The MongoDB
 * equivalent of Postgres row-level security, checked from outside. Rows of staff and API keys are
 * out of scope: a module copied from `notes` inherits a staff-only rule no sweep covers.
 *
 * No module imports: a tier without the shop carries this file too. `module` says
 * whose route it is, so a checkout without the module drops the entry instead of failing the check.
 */

/** One classified id. */
export interface OwnedId {
    /** The route (and field) the id travels in, in the key shapes above. */
    key: string;
    /** The folder under `src/modules/` that mounts the route. */
    module: string;
}

/** Builds the entries of one module. */
const of = (module: string, keys: readonly string[]): OwnedId[] =>
    keys.map((key) => ({ key, module }));

/**
 * Ids that name no row anyone owns: a method or provider name, or a public product. A customer
 * cannot reach another customer's data through them.
 */
export const NOT_AN_OWNED_ID: readonly OwnedId[] = [
    ...of('account', [
        'POST /account/reauth/methods/:method/send',
        'POST /account/2fa/methods/:method/setup',
        'POST /account/2fa/methods/:method/send',
        'POST /account/2fa/methods/:method/confirm',
        'POST /account/2fa/methods/:method/remove',
        'POST /account/oauth/links/:provider',
        'DELETE /account/oauth/links/:provider'
    ])
];

/**
 * Request properties named `*Id` that are not typed `Id`, and so are not a lookup of someone's
 * row. The tripwire fails on any other, which would be an owned reference nobody typed.
 */
export const NOT_AN_ID_BY_NAME: readonly string[] = [];

/** Path ids: another customer's row must answer 404, like a missing one. */
export const OWNED_PATH: readonly OwnedId[] = [
    ...of('account', ['GET /account/sessions/:sessionId', 'DELETE /account/sessions/:sessionId']),
    ...of('personal-tokens', [
        'GET /account/personal-tokens/:id',
        'DELETE /account/personal-tokens/:id'
    ])
];

/** Body ids: another customer's row must answer like a missing one, with the documented status. */
export const OWNED_BODY: readonly OwnedId[] = [];

/** List filters: a foreign id narrows the list to nothing, so the answer is an empty page. */
export const OWNED_FILTER: readonly OwnedId[] = [];

/** One customer read with no id in its path, and why it is not a list of someone's rows. */
export interface NotAList extends OwnedId {
    /** Why no other customer's row can be in the answer. */
    reason: string;
}

/**
 * Customer reads with no path id whose answer is not a list of rows owned by someone: each says
 * why. Everything else, a new list included, has to be in {@link OWNED_LIST} with a case.
 */
export const NOT_A_LIST: readonly NotAList[] = [
    ...of('account', [
        'GET /account',
        'GET /account/reauth',
        'GET /account/2fa',
        'GET /account/export'
    ]).map((entry) => ({
        ...entry,
        reason: 'one document, the caller’s own account; the id comes from the session, not the request'
    })),
    ...of('personal-tokens', ['GET /account/personal-tokens/options']).map((entry) => ({
        ...entry,
        reason: 'what the caller may put on a token, worked out from the session; it reads no stored row'
    }))
];

/**
 * Lists of the caller's rows: seed A twice and B once, read as A, and none of B's markers may
 * appear. A single object (the cart), a count (the summaries) and the live stream are in here too:
 * each is "what I am shown", and each has a case in a sweep.
 */
export const OWNED_LIST: readonly OwnedId[] = [
    ...of('account', ['GET /account/sessions', 'GET /account/oauth/links']),
    ...of('audit-logs', ['GET /account/consultations']),
    ...of('personal-tokens', ['GET /account/personal-tokens'])
];

/**
 * The personal-data export, a list of everything one account holds: swept once for every module
 * by the cross-cutting export isolation test, not per module.
 */
export const OWNED_EXPORT: readonly OwnedId[] = of('account', ['GET /account/export/file']);

/**
 * Writes with no id in the path: they act on "all of mine". A acts, B's rows must be as they were.
 * Not derived (a write names no list), so the sweeps only check each entry is still mounted.
 */
export const OWNED_WRITE: readonly OwnedId[] = of('account', ['DELETE /account/sessions']);

/** The keys the sweeps own, by family, for the completeness check. */
export const FAMILIES = {
    NOT_AN_OWNED_ID,
    OWNED_PATH,
    OWNED_BODY,
    OWNED_FILTER
} as const;

/** The families whose keys the list completeness check derives, as one. */
export const LIST_FAMILIES = {
    NOT_A_LIST,
    OWNED_LIST,
    OWNED_EXPORT
} as const;
