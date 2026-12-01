/**
 * @module
 * Cart repository — the repository factory's standard CRUD, plus the writes a cart actually
 * takes: upsert a line, replace all lines under a version guard (merge, reorder), remove a line,
 * clear all lines (plain and version-guarded for checkout), and the two cleanup writes owed to
 * product and user deletion.
 *
 * @see docs/modules/cart.md#the-pipeline
 */

import type { QueryFilter, ClientSession } from 'mongoose';
import { Types } from 'mongoose';
import { cartModel, applyCartTransform } from './model';
import { cartLineMax, cartMaxLines } from './config';
import type { CartDocument } from './model';
import { isDuplicateKey } from '@infrastructure/persistence/mongo-errors';
import {
    createRepository,
    toObjectId,
    type Repository,
    type Wire
} from '@infrastructure/persistence/create-repository';

/**
 * How {@link upsertLine} treats a quantity for a line already in the cart.
 * `'update'` is `'set'` for a line the cart must already hold: it never creates one.
 */
export type CartLineMode = 'set' | 'add' | 'update';

/**
 * A line write's outcome: the cart after it, and what the write did — made the line, changed one,
 * or found it already as asked (nothing written, version included).
 */
export interface LineWrite {
    cart: CartDocument;
    outcome: 'created' | 'changed' | 'unchanged';
}

/**
 * What {@link upsertLine} resolves to in `'add'` mode when the increment would push a line past
 * `cartLineMax()` — there is nothing to return, since nothing was written.
 */
export const QUANTITY_LIMIT = 'quantity-limit';

/**
 * What a write that would add a NEW line resolves to when the cart already holds
 * `cartMaxLines()` of them — nothing was written. A line the cart already holds is never refused.
 */
export const LINE_LIMIT = 'line-limit';

/** What {@link upsertLine} resolves to in `'update'` mode when the cart holds no such line. */
export const NO_LINE = 'no-line';

/**
 * Pushes a brand-new line onto the cart, creating the cart document itself if none exists yet.
 *
 * Bumps `__v`: checkout reads the cart's version once and later empties it conditionally on
 * that read — see `clearLinesIfUnchanged` below. A write that skips this `$inc` is invisible to
 * that guard, so a line added here while a checkout is in flight would be silently dropped
 * instead of invalidating the race.
 *
 * The line cap is in the FILTER too: `items.<max-1>` must not exist, which mongod evaluates while
 * holding the document, so a burst of adds cannot all read "room" and overshoot. A filter that
 * misses on an existing cart makes the upsert collide with the unique `userId` index; one more
 * read tells a full cart (`LINE_LIMIT`) from a lost race, which is rethrown for `upsertLine`'s
 * own duplicate-key retry.
 */
const pushNewLine = (
    owner: QueryFilter<CartDocument>,
    line: Types.ObjectId,
    quantity: number
): Promise<LineWrite | typeof LINE_LIMIT> => {
    const maxLines = cartMaxLines();

    return cartModel
        .findOneAndUpdate(
            {
                ...owner,
                'items.productId': { $ne: line },
                [`items.${String(maxLines - 1)}`]: { $exists: false }
            },
            { $push: { items: { productId: line, quantity } }, $inc: { __v: 1 } },
            { upsert: true, returnDocument: 'after' }
        )
        .exec()
        .then<LineWrite | typeof LINE_LIMIT>((cart) => ({ cart, outcome: 'created' }))
        .catch((error: unknown) => {
            if (!isDuplicateKey(error)) throw error;
            return cartModel
                .findOne(owner)
                .exec()
                .then((existing) => {
                    const holdsLine = existing?.items.some((item) => item.productId.equals(line));
                    if (existing && !holdsLine && existing.items.length >= maxLines)
                        return LINE_LIMIT;
                    throw error;
                });
        });
};

/**
 * The `'set'` miss: the line already holds exactly `quantity` (a no-op — the cart comes back
 * untouched, version included), or there is no such line yet (pushed). A line changed by a
 * concurrent write between the two reads makes `pushNewLine`'s upsert hit the unique `userId`
 * index, which `upsertLine`'s own duplicate-key retry already converges.
 */
const unchangedOrPushed = (
    owner: QueryFilter<CartDocument>,
    line: Types.ObjectId,
    quantity: number
): Promise<LineWrite | typeof LINE_LIMIT> =>
    cartModel
        .findOne({ ...owner, items: { $elemMatch: { productId: line, quantity } } })
        .exec()
        .then((unchanged) =>
            unchanged
                ? { cart: unchanged, outcome: 'unchanged' }
                : pushNewLine(owner, line, quantity)
        );

/** What a miss answers when a concurrent write moved the line: try the whole call again. */
const RETRY = Symbol('retry');

/**
 * The `'update'` miss: the line already holds exactly `quantity` (a no-op, the cart comes back
 * untouched), or it is not there (`NO_LINE`). A line a concurrent write changed between the
 * two reads is `RETRY`.
 */
const unchangedOrMissing = (
    owner: QueryFilter<CartDocument>,
    line: Types.ObjectId,
    quantity: number
): Promise<LineWrite | typeof NO_LINE | typeof RETRY> =>
    cartModel
        .findOne({ ...owner, 'items.productId': line })
        .exec()
        .then((existing) => {
            const current = existing?.items.find((item) => item.productId.equals(line));
            if (!existing || !current) return NO_LINE;
            return current.quantity === quantity ? { cart: existing, outcome: 'unchanged' } : RETRY;
        });

/**
 * The `'add'` miss: the atomic increment matched nothing, which is ambiguous — no such line yet,
 * or one a concurrent write changed since. One more read settles it.
 *
 * @param owner - whose cart
 * @param line - the product
 * @param quantity - units to add
 * @param lineMax - the per-line ceiling the caller's own filter used
 * @returns the pushed line, `QUANTITY_LIMIT` when there is genuinely no room, `LINE_LIMIT` when the
 *   cart is full of other products, or `RETRY` when
 *   room reappeared and the same convergence the duplicate-key branch uses should run
 */
const resolveAddMiss = (
    owner: QueryFilter<CartDocument>,
    line: Types.ObjectId,
    quantity: number,
    lineMax: number
): Promise<LineWrite | typeof QUANTITY_LIMIT | typeof LINE_LIMIT | typeof RETRY> =>
    cartModel
        .findOne({ ...owner, 'items.productId': line })
        .exec()
        .then<LineWrite | typeof QUANTITY_LIMIT | typeof LINE_LIMIT | typeof RETRY>((existing) => {
            const currentQuantity = existing?.items.find((item) =>
                item.productId.equals(line)
            )?.quantity;

            /**
             * No line yet: the filter only guards a line that exists, so a NEW line is checked
             * against the ceiling here, before anything is written.
             */
            if (currentQuantity === undefined)
                return quantity > lineMax ? QUANTITY_LIMIT : pushNewLine(owner, line, quantity);
            if (currentQuantity + quantity > lineMax) return QUANTITY_LIMIT;

            /**
             * Room exists now, even though the atomic attempt just missed — read afterward, so
             * still not the answer itself; only the next attempt's own filter can commit to it.
             */
            return RETRY;
        });

/**
 * Set or increment one cart line, creating the cart if the user has none.
 *
 * CONCURRENCY. Each write's condition lives IN THE FILTER, not a preceding read, so mongod
 * evaluates it while holding the document — two requests adding the same product cannot both
 * conclude "absent" and both append.
 *
 * Duplicates:  the loser hits the unique `userId` index (a second cart insert, or a duplicate
 *              line). That duplicate key is retried, not surfaced, per MongoDB's own guidance
 *              for a contended upsert. `attemptsLeft` only bounds a pathological loop.
 * `'add'` cap: a second condition IN THE SAME FILTER, `quantity <= cartLineMax() - quantity`,
 *              so a line AT the cap never passes. The document lock the increment already takes
 *              makes that comparison atomic.
 * Filter miss: ambiguous (no such line yet, or a concurrent write changed it), so one more read
 *              settles it. No line: push it. Room reappeared: retry the whole call. No room:
 *              QUANTITY_LIMIT.
 * New line:    refused the same way when `quantity` alone exceeds the ceiling, and with
 *              LINE_LIMIT when the cart already holds `cartMaxLines()` other products.
 */
const upsertLine = (
    userId: string,
    productId: string,
    quantity: number,
    mode: CartLineMode,
    attemptsLeft = 3
): Promise<LineWrite | typeof QUANTITY_LIMIT | typeof LINE_LIMIT | typeof NO_LINE> => {
    const owner = { userId: toObjectId(userId) };
    const line = toObjectId(productId);
    // Read once per call: the filter and the retry decision below must agree on one ceiling.
    const lineMax = cartLineMax();

    /**
     * `$elemMatch`, not two top-level `'items.x'` conditions: MongoDB only guarantees the update's
     * `items.$` binds to the element BOTH conditions matched together when they are joined this
     * way — two separate conditions can each match a DIFFERENT element, and `$` then updates
     * whichever the FIRST one found. Silent on a passing case (any two-line cart still updates
     * SOME line), so it only ever showed up as `q` landing on the wrong product.
     * https://www.mongodb.com/docs/manual/reference/operator/update/positional/#--em-multiple--em--array-conditions
     * `'set'` matches only a line whose quantity DIFFERS: an identical set must not bump `__v`,
     * or repeating it mid-checkout fails that checkout with CART_CHANGED (RFC 9110 §9.2.2 —
     * the same PUT twice leaves the same state).
     */
    const matchExistingLine: QueryFilter<CartDocument> =
        mode === 'add'
            ? {
                  ...owner,
                  items: {
                      $elemMatch: { productId: line, quantity: { $lte: lineMax - quantity } }
                  }
              }
            : { ...owner, items: { $elemMatch: { productId: line, quantity: { $ne: quantity } } } };

    // The same call again, one attempt poorer, when a concurrent write moved the line under us.
    const retried = () => {
        if (attemptsLeft <= 1)
            throw new Error('cart: exhausted retries resolving a contended write');
        return upsertLine(userId, productId, quantity, mode, attemptsLeft - 1);
    };

    return (
        cartModel
            /**
             * `$inc.__v` rides along with the quantity write itself, not a separate update —
             * same reasoning as `pushNewLine`.
             */
            .findOneAndUpdate(
                matchExistingLine,
                mode === 'add'
                    ? { $inc: { 'items.$.quantity': quantity, __v: 1 } }
                    : { $set: { 'items.$.quantity': quantity }, $inc: { __v: 1 } },
                { returnDocument: 'after' }
            )
            .exec()
            /**
             * Explicit generic: without it, TS infers this callback's return type from the OUTER
             * function's declared return rather than its own body, and drops the `QUANTITY_LIMIT`
             * branch below.
             */
            .then<LineWrite | typeof QUANTITY_LIMIT | typeof LINE_LIMIT | typeof NO_LINE>(
                (cart) => {
                    if (cart) return { cart, outcome: 'changed' };
                    if (mode === 'set') return unchangedOrPushed(owner, line, quantity);
                    if (mode === 'update')
                        return unchangedOrMissing(owner, line, quantity).then((resolved) =>
                            resolved === RETRY ? retried() : resolved
                        );

                    return resolveAddMiss(owner, line, quantity, lineMax).then((resolved) =>
                        resolved === RETRY ? retried() : resolved
                    );
                }
            )
            .catch((error: unknown) => {
                if (attemptsLeft <= 1 || !isDuplicateKey(error)) throw error;
                return upsertLine(userId, productId, quantity, mode, attemptsLeft - 1);
            })
    );
};

/**
 * Cart Repository
 * Standard CRUD via the repository factory, plus the writes a cart actually takes — each keyed
 * by `userId` alone, since `unique: true` on the schema makes that a complete address. Written
 * out explicitly: Mongoose's generics are too large for TS to infer at this export boundary (TS7056).
 */
export const cartRepository: Repository<CartDocument, Wire<CartDocument>> & {
    findByUserId: (userId: string) => Promise<CartDocument | null>;
    upsertLine: (
        userId: string,
        productId: string,
        quantity: number,
        mode: CartLineMode
    ) => Promise<LineWrite | typeof QUANTITY_LIMIT | typeof LINE_LIMIT | typeof NO_LINE>;
    removeLine: (userId: string, productId: string) => Promise<CartDocument | null>;
    clearLines: (userId: string) => Promise<CartDocument | null>;
    clearLinesIfUnchanged: (
        userId: string,
        version: number,
        session?: ClientSession
    ) => Promise<CartDocument | null>;
    replaceLinesIfUnchanged: (
        userId: string,
        version: number | null,
        lines: { productId: string; quantity: number }[]
    ) => Promise<CartDocument | null>;
    setShippingMethod: (
        userId: string,
        shippingMethodId: string | null
    ) => Promise<CartDocument | null>;
    deleteByUserId: (userId: string, session?: ClientSession) => Promise<void>;
    removeProductFromAll: (productId: string) => Promise<string[]>;
} = {
    ...createRepository<CartDocument, Wire<CartDocument>>(cartModel, {
        transform: applyCartTransform
    }),

    /**
     * Fetch a user's cart. `null` means the user has never added anything — the same state as an
     * empty cart, which is why no write path creates a placeholder document.
     */
    findByUserId: (userId: string) => cartModel.findOne({ userId: toObjectId(userId) }).exec(),

    /** Set or increment a line's quantity (creating the cart and line, except in `'update'`); says which. */
    upsertLine,

    /**
     * Drop one line from a user's cart.
     *
     * Resolves `null` when the cart does not exist or does not hold the product — the filter asks
     * for both — which is what lets the service answer 404 without a separate read.
     *
     * Bumps `__v` — same reasoning as `pushNewLine`.
     */
    removeLine: (userId: string, productId: string) =>
        cartModel
            .findOneAndUpdate(
                { userId: toObjectId(userId), 'items.productId': toObjectId(productId) },
                { $pull: { items: { productId: toObjectId(productId) } }, $inc: { __v: 1 } },
                { returnDocument: 'after' }
            )
            .exec(),

    /**
     * Empty a user's cart. Deliberately does NOT upsert: a user with no cart is already in the
     * state this asks for, and `null` reads as exactly that.
     *
     * Bumps `__v` — same reasoning as `pushNewLine`.
     */
    clearLines: (userId: string) =>
        cartModel
            .findOneAndUpdate(
                { userId: toObjectId(userId) },
                { $set: { items: [] }, $inc: { __v: 1 } },
                { returnDocument: 'after' }
            )
            .exec(),

    /**
     * Empty a user's cart ONLY IF it still holds exactly the lines the caller read.
     *
     * The conditional-write half of checkout: emptying the cart is the step that can fail, so
     * exactly one of two parallel `POST /cart/checkout` matches, and the loser's order is never
     * committed — without this, one cart yields two orders and the customer is charged twice.
     *
     * `$inc: { __v: 1 }` makes the guard reusable — a cart emptied and refilled would otherwise
     * still match an in-flight checkout's version. Mongoose's own optimistic concurrency doesn't
     * apply (it covers `save()`, not `findOneAndUpdate`); the transaction around the order is what
     * keeps this clear and the order together.
     *
     * @param userId - whose cart
     * @param version - the `__v` the caller read the cart at
     * @param session - the order's transaction: the clear commits with the order or not at all
     * @returns the emptied cart, or `null` when the cart moved and the caller lost the race
     */
    clearLinesIfUnchanged: (userId: string, version: number, session?: ClientSession) =>
        cartModel
            .findOneAndUpdate(
                /* `__v` below is Mongoose's version key; the name belongs to the driver. */
                { userId: toObjectId(userId), __v: version },
                {
                    $set: { items: [] },
                    /**
                     * The choice was for the basket just bought; a stale one would otherwise
                     * outlive it and meet the next, different basket.
                     */
                    $unset: { shippingMethodId: '' },
                    $inc: { __v: 1 }
                },
                /**
                 * `timestamps: false`, unlike `clearLines` above: this clear is checkout's own
                 * side effect, not something the shopper did to their cart, so it should not make
                 * an untouched cart read as "recently edited".
                 */
                { returnDocument: 'after', timestamps: false, session: session ?? null }
            )
            .exec(),

    /**
     * Write a cart's whole line list in ONE operation, ONLY IF the cart is still at the version
     * the caller planned the lines against.
     *
     * What a merge or a reorder needs: it plans every line in memory, then commits them together,
     * so a failure leaves the cart as it was and a retry cannot add a line twice. The version is
     * the guard instead of per-line filters, as in `clearLinesIfUnchanged`; the caps were already
     * applied by the plan, against that same version.
     *
     * No cart yet (`version` `null`) is an insert: a cart created meanwhile hits the unique
     * `userId` index, which reads as the same lost race.
     *
     * @param userId - whose cart
     * @param version - the `__v` the caller read, or `null` when it read no cart
     * @param lines - the cart's complete line list after the plan
     * @returns the cart as written, or `null` when it moved and the caller must plan again
     */
    replaceLinesIfUnchanged: (
        userId: string,
        version: number | null,
        lines: { productId: string; quantity: number }[]
    ) => {
        const items = lines.map(({ productId, quantity }) => ({
            productId: toObjectId(productId),
            quantity
        }));
        if (version === null)
            return cartModel
                .create({ userId: toObjectId(userId), items })
                .catch((error: unknown) => {
                    if (isDuplicateKey(error)) return null;
                    throw error;
                });
        return cartModel
            .findOneAndUpdate(
                /* `__v` below is Mongoose's version key; the name belongs to the driver. */
                { userId: toObjectId(userId), __v: version },
                { $set: { items }, $inc: { __v: 1 } },
                { returnDocument: 'after' }
            )
            .exec();
    },

    /**
     * Choose or clear the cart's shipping method — `null` clears it, `upsert: true` since a
     * shipping method may be set before the cart holds its first line.
     *
     * Bumps `__v` — same reasoning as `pushNewLine`: a checkout in flight reads the version once,
     * and a write that skips this `$inc` would be invisible to that guard.
     */
    setShippingMethod: (userId: string, shippingMethodId: string | null) =>
        cartModel
            .findOneAndUpdate(
                { userId: toObjectId(userId) },
                shippingMethodId === null
                    ? { $unset: { shippingMethodId: '' }, $inc: { __v: 1 } }
                    : { $set: { shippingMethodId }, $inc: { __v: 1 } },
                { upsert: true, returnDocument: 'after' }
            )
            .exec(),

    /**
     * Delete a user's cart outright — what a hard account deletion owes the carts.
     *
     * The cart is its own collection, not embedded in the user document, so nothing deletes it for
     * free on account deletion — an orphaned cart would outlive the account it belongs to with no
     * way to reach it.
     */
    deleteByUserId: (userId: string, session?: ClientSession) =>
        cartModel
            .deleteOne({ userId: toObjectId(userId) }, session ? { session } : undefined)
            .exec()
            .then(() => {
                // explicit void return
            }),

    /**
     * Drop one product from every cart that holds it — what a product deletion owes the carts —
     * and answer whose carts they were, so the owners can be told.
     *
     * The owners are read first, then the pull runs: one more query, because `updateMany` does not
     * say which documents it touched. A cart that gains the product in between keeps it for the
     * pull to take but is not in the answer — a missed courtesy message, never a missed removal.
     *
     * Bumps `__v` — same reasoning as `pushNewLine`.
     */
    removeProductFromAll: async (productId: string) => {
        const filter = { 'items.productId': toObjectId(productId) };
        const owners = await cartModel.distinct('userId', filter).exec();
        await cartModel
            .updateMany(filter, {
                $pull: { items: { productId: toObjectId(productId) } },
                $inc: { __v: 1 }
            })
            .exec();
        return owners.map(String);
    }
};
