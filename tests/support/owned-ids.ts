/**
 * @module
 * Every id a customer can put in a request, sorted into what it is. The ownership sweeps
 * (`tests/contract/ownership-contract.test.ts` and `ownership-shop.contract.test.ts`) hold each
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
 * No module imports: `demo:remove` strips the shop, and this file must survive it. `module` says
 * whose route it is, so a stripped checkout drops the entry instead of failing the check.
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
    ]),
    ...of('cart', [
        'PATCH /cart/items/:productId',
        'DELETE /cart/items/:productId',
        'POST /cart/items#productId',
        'POST /cart/merge#lines[].productId'
    ]),
    ...of('wishlist', [
        'POST /wishlist/items/:productId/move-to-cart',
        'DELETE /wishlist/items/:productId',
        'POST /wishlist/items#productId'
    ]),
    ...of('stock-alerts', ['DELETE /stock-alerts/:productId', 'POST /stock-alerts#productId']),
    ...of('returns', ['POST /returns#lines[].productId']),
    ...of('orders', ['GET /orders#productId', 'POST /orders/search#productId']),
    ...of('delivery', [
        'GET /delivery/fulfillment-orders#productId',
        'GET /delivery/fulfillment-orders/summary#productId'
    ])
];

/**
 * Request properties named `*Id` that are not typed `Id`, and so are not a lookup of someone's
 * row. The tripwire fails on any other, which would be an owned reference nobody typed.
 */
export const NOT_AN_ID_BY_NAME: readonly string[] = ['shippingMethodId'];

/** Path ids: another customer's row must answer 404, like a missing one. */
export const OWNED_PATH: readonly OwnedId[] = [
    ...of('orders', ['GET /orders/:id', 'POST /orders/:id/cancel', 'GET /orders/:id/timeline']),
    ...of('invoicing', [
        'GET /orders/:id/invoice',
        'GET /orders/:id/credit-notes',
        'GET /orders/:id/credit-notes/:creditNoteId'
    ]),
    ...of('payments', [
        'GET /orders/:id/payments',
        'GET /payments/:id',
        'GET /payments/:id/refunds/:refundId',
        'POST /payments/:id/confirm',
        'POST /payments/:id/sync'
    ]),
    ...of('delivery', [
        'GET /orders/:id/fulfillment-orders',
        'GET /orders/:id/shipments',
        'GET /delivery/fulfillment-orders/:id',
        'GET /delivery/shipments/:id'
    ]),
    ...of('addresses', [
        'GET /account/addresses/:addressId',
        'PUT /account/addresses/:addressId',
        'PATCH /account/addresses/:addressId',
        'DELETE /account/addresses/:addressId',
        'PUT /account/addresses/:addressId/default'
    ]),
    ...of('account', ['GET /account/sessions/:sessionId', 'DELETE /account/sessions/:sessionId']),
    ...of('notifications', ['GET /notifications/:id', 'DELETE /notifications/:id']),
    ...of('returns', ['GET /returns/:id'])
];

/** Body ids: another customer's row must answer like a missing one, with the documented status. */
export const OWNED_BODY: readonly OwnedId[] = [
    ...of('cart', [
        'POST /cart/checkout#addressId',
        'POST /cart/checkout#billingAddressId',
        'POST /cart/reorder#orderId'
    ]),
    ...of('payments', ['POST /payments#orderId']),
    ...of('returns', [
        'POST /returns#orderId',
        'POST /returns#fulfillmentOrderId',
        'GET /returns/options#orderId'
    ])
];

/** List filters: a foreign id narrows the list to nothing, so the answer is an empty page. */
export const OWNED_FILTER: readonly OwnedId[] = [
    ...of('returns', ['GET /returns#orderId']),
    ...of('orders', [
        'GET /orders#id[]',
        'GET /orders#userId',
        'POST /orders/search#id[]',
        'POST /orders/search#userId'
    ])
];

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
    ...of('returns', ['GET /returns/options']).map((entry) => ({
        ...entry,
        reason: 'needs an orderId; the foreign id is held by OWNED_BODY (`GET /returns/options#orderId`)'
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
    ...of('addresses', ['GET /account/addresses']),
    ...of('notifications', ['GET /notifications', 'GET /notifications/stream']),
    ...of('orders', ['GET /orders', 'POST /orders/search']),
    ...of('returns', ['GET /returns']),
    ...of('wishlist', ['GET /wishlist']),
    ...of('stock-alerts', ['GET /stock-alerts']),
    ...of('cart', ['GET /cart', 'GET /cart/summary']),
    ...of('delivery', [
        'GET /delivery/fulfillment-orders',
        'GET /delivery/fulfillment-orders/summary'
    ]),
    ...of('shop-tasks', ['GET /shop-tasks/summary'])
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
export const OWNED_WRITE: readonly OwnedId[] = [
    ...of('account', ['DELETE /account/sessions']),
    ...of('notifications', ['POST /notifications/read-all', 'DELETE /notifications']),
    ...of('cart', ['DELETE /cart/items'])
];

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
