/**
 * @module
 * Reading a cart, and changing what is in it.
 *
 * Every operation here is one write plus the join that prices the answer. The three that name a
 * PRODUCT carry a response envelope, because each of them can be asked about one the cart may not
 * hold; {@link cartRemove} names none and cannot fail, so it does not carry one — clearing an
 * already-empty cart is the state the caller asked for.
 */

import { t } from '@infrastructure/i18n';
import {
    generateSuccess,
    generateReject,
    type ResponseSuccess,
    type ResponseReject
} from '@infrastructure/http/response';
import { productService } from '@modules/products';
import { inventoryService } from '@modules/inventory';
import { findShippingMethod, methodFitsWeight } from '@modules/delivery';
import type { CallerContext } from '@types';
import { emitAnalyticsEvent, buildAnalyticsBase } from '@infrastructure/observability/analytics';
import { recordAudit } from '@infrastructure/observability/audit';
import { cartAnalyticsEvents } from '../analytics';
import { cartAuditActions } from '../audit';
import { basketWeight, needsShipping } from '../domain';
import { cartRepository, QUANTITY_LIMIT, LINE_LIMIT, NO_LINE } from '../repository';
import { clampLine } from './clamp';
import { cartLineMax } from '../config';
import { readCartLines, toCartView, isJoined, type CartLine } from './view';
import type { CartView } from '../presenter';
import { ERROR_CODES } from '@api/error-codes';
import { shippingMethodNotFound } from './errors';

/**
 * Get user cart, each line joined with its product.
 */
export const cartGet = (userId: string): Promise<CartLine[]> =>
    cartRepository.findByUserId(userId).then((cart) => readCartLines(cart));

/**
 * The wire view `cartGetForBadge` and `cartGetForView` share: each line with its summary.
 *
 * Split by caller intent, not by data: a person opening their basket and a badge polling a count
 * run the identical read, but only one of them is a `cart_viewed` moment.
 */
const cartViewOf = (userId: string): Promise<CartView> =>
    cartRepository.findByUserId(userId).then((cart) => toCartView(cart));

/** GET /cart/summary — the header badge polling a count. Never counts as viewing the cart. */
export const cartGetForBadge = cartViewOf;

/** GET /cart — a person looking at their basket. The one of the two that is a `cart_viewed` moment. */
export const cartGetForView = (userId: string, context: CallerContext): Promise<CartView> =>
    cartViewOf(userId).then((view) => {
        emitAnalyticsEvent({
            ...buildAnalyticsBase(context),
            event: cartAnalyticsEvents.CART_VIEWED
        });
        return view;
    });

/** The 422 for a line over the shop's per-line ceiling, however the write reached it. */
const quantityLimit = (): ResponseReject =>
    generateReject(422, [
        { code: ERROR_CODES.CART_QUANTITY_LIMIT, message: t('cart.quantity-limit') }
    ]);

/**
 * The 409 for a NEW line in a cart already holding `NODE_CART_MAX_LINES`. A conflict with the
 * cart's current state, as `ADDRESS_BOOK_LIMIT_REACHED` is for a full book. Exported for
 * `./reorder`, which answers it when no line of the order fits.
 */
export const lineLimitReached = (): ResponseReject =>
    generateReject(409, [
        { code: ERROR_CODES.CART_LINE_LIMIT_REACHED, message: t('cart.lines-full') }
    ]);

/**
 * What {@link upsertCartItem} hands back: the answer the caller returns, and what was written,
 * absent when nothing was.
 */
interface LineResult {
    answer: ResponseSuccess<CartView> | ResponseReject;
    written?: { created: boolean; quantity: number };
}

/**
 * Shared logic for adding/setting a cart item quantity.
 *
 * The catalogue gate — may this product be in a cart — lives here, not in a controller, so every
 * single-product caller (`POST /cart/items`, `PATCH /cart/items/{productId}`, wishlist move-to-cart) inherits it
 * via `findPublicById`. `./reorder` goes through the merge's rule instead, because it reports an unavailable
 * line rather than refusing.
 *
 * Stock is read first and CLAMPS the write ({@link clampLine}): a quantity above what can be bought
 * succeeds at the most that can be, with a warning, and a write that could add nothing leaves the
 * cart as it was. The read can race a sale; checkout is the real gate, where units are actually held.
 *
 * `written` says what the write did, for the usage event. The answer is 200 whether the line was
 * made or changed: a line is written through its parent, which has no `Location` to give.
 *
 * `'update'` is `'set'` that never creates: a cart without the line answers 404.
 *
 * The per-line ceiling (`cartLineMax()`, `NODE_CART_LINE_MAX_QUANTITY`) is enforced here before the
 * clamp, for `'set'` — the contract only bounds a request to its hard 999, so a shop's lower number
 * is checked before anything is written — and for `'add'`, the line's quantity after the add; the
 * repository checks it again atomically. Both answer 422 `CART_QUANTITY_LIMIT`. A NEW product in
 * a cart already holding `cartMaxLines()` is refused by the repository: 409 `CART_LINE_LIMIT_REACHED`.
 */
const upsertCartItem = (
    userId: string,
    id: string,
    quantity: number,
    mode: 'set' | 'add' | 'update'
): Promise<LineResult> =>
    productService.findPublicById(id).then((product) => {
        if (!product) return { answer: generateReject(404, [t('products.not-found')]) };
        if (mode !== 'add' && quantity > cartLineMax()) return { answer: quantityLimit() };

        return Promise.all([
            cartRepository.findByUserId(userId),
            inventoryService.liveAvailabilityOf([id])
        ]).then(([cart, stock]) => {
            const held = cart?.items.find((item) => String(item.productId) === id)?.quantity ?? 0;
            const wanted = mode === 'add' ? held + quantity : quantity;
            if (mode === 'add' && wanted > cartLineMax()) return { answer: quantityLimit() };

            // An `'update'` of a line the cart does not hold is the repository's 404, not a stock matter.
            const clamped =
                mode === 'update' && held === 0
                    ? { quantity: wanted }
                    : clampLine(
                          id,
                          wanted,
                          held,
                          // Absent is no limit; a product with no availability at all has nothing to buy.
                          stock.has(id) ? stock.get(id)?.quantityAvailable : 0
                      );
            const warnings = clamped.warning ? [clamped.warning] : undefined;

            // Nothing to write: the clamp left the line where it is (or never made it).
            if (clamped.quantity === held)
                return toCartView(cart, warnings).then((view) => ({
                    answer: generateSuccess(view, 200)
                }));

            // An add writes the increment, so concurrent adds still sum atomically.
            const units = mode === 'add' ? clamped.quantity - held : clamped.quantity;

            return cartRepository.upsertLine(userId, id, units, mode).then((result) => {
                if (result === QUANTITY_LIMIT) return { answer: quantityLimit() };
                if (result === LINE_LIMIT) return { answer: lineLimitReached() };
                if (result === NO_LINE)
                    return { answer: generateReject(404, [t('cart.item-not-found')]) };

                return toCartView(result.cart, warnings).then((view) => ({
                    answer: generateSuccess(view, 200),
                    // An identical write found the line already as asked: nothing to report.
                    ...(result.outcome !== 'unchanged' && {
                        written: { created: result.outcome === 'created', quantity: units }
                    })
                }));
            });
        });
    });

/**
 * Set quantity of target product in cart (by ID).
 *
 * The envelope carries no message: what to call a successful write is the caller's to say, and
 * `POST /cart/items` and `PATCH /cart/items/{productId}` say different things about the same operation.
 */
export const cartItemSetById = (
    userId: string,
    id: string,
    quantity = 1
): Promise<ResponseSuccess<CartView> | ResponseReject> =>
    upsertCartItem(userId, id, quantity, 'set').then(({ answer }) => answer);

/**
 * The analytics event for a cart-line write that landed: a created line is `CART_ITEM_ADDED`,
 * one already there that changed is `CART_ITEM_UPDATED`. One spelling for the single-product
 * routes and the guest-cart merge.
 * @param context - the caller, for the analytics base
 * @param productId - the product whose line was written
 * @param quantity - units written: what `POST /cart/items` and a merge ADDED, what `PATCH` left
 *   the line HOLDING. Two meanings under one name, so do not sum `CART_ITEM_UPDATED` quantities.
 * @param created - whether the write made the line
 */
export const trackLineWrite = (
    context: CallerContext,
    productId: string,
    quantity: number,
    created: boolean
): void =>
    emitAnalyticsEvent({
        ...buildAnalyticsBase(context),
        event: created
            ? cartAnalyticsEvents.CART_ITEM_ADDED
            : cartAnalyticsEvents.CART_ITEM_UPDATED,
        properties: { product_id: productId, quantity }
    });

/**
 * Announce a cart-line write that landed. A refusal, and a success that wrote nothing, emit nothing.
 * @param context - the caller, for the analytics base
 * @param id - the product whose line was written
 * @param result - the answer, and what was written
 * @returns the answer, so the caller can return it
 */
const emitItemWritten = (
    context: CallerContext,
    id: string,
    { answer, written }: LineResult
): ResponseSuccess<CartView> | ResponseReject => {
    if (written) trackLineWrite(context, id, written.quantity, written.created);
    return answer;
};

/**
 * `POST /cart/items` — "add to cart": a product not in the cart gets a line, one already there GROWS by
 * `quantity` (Shopify's `/cart/add`, commercetools' `addLineItem`). `PATCH /cart/items/{productId}` is
 * the door that sets. The same write as {@link cartItemAddById}, plus the usage event: that one stays
 * free of a `CallerContext` for callers that have none (tests, wishlist's move-to-cart).
 * The event carries the units ADDED, and is not sent when none were.
 *
 * `CART_ITEM_ADDED` fires only when a line was created; growing one is a quantity change, which
 * is `CART_ITEM_UPDATED`.
 */
export const cartItemAdd = (
    userId: string,
    id: string,
    quantity: number,
    context: CallerContext
): Promise<ResponseSuccess<CartView> | ResponseReject> =>
    upsertCartItem(userId, id, quantity, 'add').then((result) =>
        emitItemWritten(context, id, result)
    );

/**
 * `PATCH /cart/items/{productId}` — set the quantity of a line the cart holds; 404 for one it
 * does not, since a change never creates. See {@link cartItemAdd}.
 * The event carries the quantity the line now HOLDS, and is not sent when the write changed nothing.
 */
export const cartItemUpdateQuantity = (
    userId: string,
    id: string,
    quantity: number,
    context: CallerContext
): Promise<ResponseSuccess<CartView> | ResponseReject> =>
    upsertCartItem(userId, id, quantity, 'update').then((result) =>
        emitItemWritten(context, id, result)
    );

/**
 * Add quantity of target product to existing quantity in cart (by ID).
 */
export const cartItemAddById = (
    userId: string,
    id: string,
    quantity = 1
): Promise<ResponseSuccess<CartView> | ResponseReject> =>
    upsertCartItem(userId, id, quantity, 'add').then(({ answer }) => answer);

/**
 * Remove target product from cart (by ID).
 *
 * 404 rather than a silent success: a client deleting a line it cannot see needs to know its view
 * is stale. The repository's filter asks for the cart AND the line, so a `null` result covers both
 * "no cart" and "no such line" without a second query.
 */
export const cartItemRemoveById = (
    userId: string,
    id: string,
    context: CallerContext
): Promise<ResponseSuccess<CartView> | ResponseReject> =>
    cartRepository.removeLine(userId, id).then((cart) => {
        if (!cart) return generateReject(404, [t('cart.item-not-found')]);
        recordAudit(context, {
            action: cartAuditActions.USER_CART_ITEM_REMOVED,
            actorRole: 'user',
            outcome: 'success',
            targetType: 'product',
            targetId: id
        });
        emitAnalyticsEvent({
            ...buildAnalyticsBase(context),
            event: cartAnalyticsEvents.CART_ITEM_REMOVED,
            properties: { product_id: id }
        });
        return toCartView(cart).then((view) => generateSuccess(view, 200));
    });

/**
 * Remove all products from cart.
 *
 * Idempotent: a user with no cart document is already in the state this asks for, and the empty
 * view says so.
 */
export const cartRemove = (userId: string, context: CallerContext): Promise<CartView> =>
    cartRepository.clearLines(userId).then((cart) =>
        toCartView(cart).then((view) => {
            emitAnalyticsEvent({
                ...buildAnalyticsBase(context),
                event: cartAnalyticsEvents.CART_CLEARED,
                properties: {}
            });
            return view;
        })
    );

/**
 * Choose, or clear, the cart's shipping method ahead of checkout — `PUT /cart/shipping-method`.
 *
 * Priced and validated against the basket as it stands right now, the same way
 * `services/checkout.ts`'s `resolveShipping` validates at the point of no return: an unknown
 * method 404s, a digital-only basket or a basket outside the method's weight range 409s, so a
 * caller learns about a mismatch here instead of only once checkout has already resolved a
 * payment method and an address. Checkout re-validates from scratch regardless — this is a UX
 * courtesy, not the enforcement point.
 *
 * `null` clears the choice (this module's own "null clears" convention) and always
 * succeeds — an empty choice can never mismatch the basket.
 */
export const cartShippingMethodSet = (
    userId: string,
    shippingMethodId: string | null
): Promise<ResponseSuccess<CartView> | ResponseReject> => {
    if (shippingMethodId === null)
        return cartRepository
            .setShippingMethod(userId, null)
            .then((cart) => toCartView(cart))
            .then((view) => generateSuccess(view));

    const method = findShippingMethod(shippingMethodId);
    if (!method) return Promise.resolve(shippingMethodNotFound());

    return cartRepository
        .findByUserId(userId)
        .then((cart) => readCartLines(cart))
        .then((lines) => {
            const joined = lines.filter((line) => isJoined(line));

            if (!needsShipping(joined))
                return generateReject(409, [
                    {
                        code: ERROR_CODES.CART_SHIPPING_NOT_APPLICABLE,
                        message: t('cart.shipping-not-applicable')
                    }
                ]);

            if (!methodFitsWeight(method, basketWeight(joined)))
                return generateReject(409, [
                    {
                        code: ERROR_CODES.CART_SHIPPING_METHOD_WEIGHT,
                        message: t('cart.shipping-method-weight')
                    }
                ]);

            return cartRepository
                .setShippingMethod(userId, shippingMethodId)
                .then((updated) => toCartView(updated))
                .then((view) => generateSuccess(view));
        });
};
