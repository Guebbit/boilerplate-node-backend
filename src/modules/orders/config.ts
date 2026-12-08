/**
 * @module
 * The order rules (withdrawal window, retention, line caps) and this module's one link into the
 * paired frontend. All read per call rather than captured at import, the pattern
 * `inventory/config.ts` sets, so a test can vary any of them per case. A deployment corrects one
 * with a restart.
 *
 * The shop's own identity, currency and return address live in `shop`. The operator's identity
 * is `site`'s; the order mails print it, so this module requires it at boot.
 * VAT rates:              not here; `products` resolves them and `orders` only freezes the number.
 * Order link:             owned here, because `infrastructure/http/frontend-link.ts` does not know
 *                         `orders` exists, and so is the contact link of the purchase-hold mail.
 *
 * @see docs/modules/orders.md#configuration
 * @see docs/understand/layers.md#tier-stack
 */

import { defineConfig } from '@infrastructure/config/define';
import { int, text } from '@infrastructure/config/fields';
import { frontendLink, linkTemplate, ownLinkRows } from '@infrastructure/http/frontend-link';
import { requireOperator } from '@modules/site';
import { createOrderBodyItemsMax, createOrderBodyItemsItemQuantityMax } from '@api/schemas.zod';

/** The two link rows this module owns, from its `frontend-links.yaml`. */
const LINKS = ownLinkRows('links', { order: linkTemplate, contact: linkTemplate });

/** The rules an order lives by. */
export const ordersConfig = defineConfig({
    name: 'orders',
    check: requireOperator('the orders module'),
    shape: {
        NODE_ADMIN_ORDER_MAX_LINES: int({ default: 100, min: 1 }),
        NODE_ADMIN_ORDER_MAX_LINE_QUANTITY: int({ default: 99_999, min: 1 }),
        NODE_WITHDRAWAL_PERIOD_DAYS: int({ default: 30, min: 21 }),
        NODE_ORDER_PII_DAYS_AFTER_GUARANTEE: int({ default: 0, min: 0 }),
        NODE_ORDER_PII_DAYS_UNDELIVERED: int({ default: 540, min: 1 }),
        NODE_ORDER_EVENT_TEXT_RETENTION_DAYS: int({ default: 1095, min: 1 }),
        NODE_ORDER_EXPORT_MAX_ROWS: int({ default: 20_000, min: 1 }),
        NODE_PURCHASE_HOLD_CANCEL_COUNT: int({ default: 3, min: 2 }),
        NODE_PURCHASE_HOLD_WINDOW_DAYS: int({ default: 7, min: 1 }),
        NODE_FRONTEND_LINK_ORDER: text({ default: LINKS.order }),
        /**
         * The frontend's own contact page, pre-filled for an account question: the way to ask a
         * person about a purchase hold (GDPR Art. 22(3)).
         */
        NODE_FRONTEND_LINK_CONTACT: text({ default: LINKS.contact })
    }
});

/**
 * How many lines an admin-created order may carry: `NODE_ADMIN_ORDER_MAX_LINES`, never above the
 * contract's ceiling. A value over the ceiling has no effect (the schema refuses first).
 * @returns the line cap
 */
export const maxAdminOrderLines = (): number =>
    Math.min(ordersConfig().NODE_ADMIN_ORDER_MAX_LINES, createOrderBodyItemsMax);

/**
 * The largest quantity one line of an admin-created order may ask for:
 * `NODE_ADMIN_ORDER_MAX_LINE_QUANTITY`, never above the contract's ceiling.
 * @returns the quantity cap
 */
export const maxAdminOrderLineQuantity = (): number =>
    Math.min(
        ordersConfig().NODE_ADMIN_ORDER_MAX_LINE_QUANTITY,
        createOrderBodyItemsItemQuantityMax
    );

/**
 * How many days a consumer has to withdraw. The law's floor is 14 (Consumer Rights Directive
 * Art. 9); the minimum here is 21 so a weekend or holiday roll-over can never matter. Read per
 * call, like every getter here.
 *
 * @see docs/modules/orders.md#the-withdrawal-window
 */
export const withdrawalPeriodDays = (): number => ordersConfig().NODE_WITHDRAWAL_PERIOD_DAYS;

/**
 * Days a delivered order keeps the buyer after its legal-guarantee window (`conformityUntil`).
 *
 * @see docs/understand/data-retention.md#orders-after-the-account
 */
export const orderPiiDaysAfterGuarantee = (): number =>
    ordersConfig().NODE_ORDER_PII_DAYS_AFTER_GUARANTEE;

/**
 * Days a paid order that ended without delivery keeps the buyer, counted from `paidAt`.
 *
 * @see docs/understand/data-retention.md#orders-after-the-account
 */
export const orderPiiDaysUndelivered = (): number => ordersConfig().NODE_ORDER_PII_DAYS_UNDELIVERED;

/**
 * Days a timeline row keeps the free text staff wrote on it, counted from the row's own instant.
 * Its own clock because the order's starts only at erasure or inactivity, so a live customer's
 * text would otherwise never go.
 */
export const orderEventTextRetentionDays = (): number =>
    ordersConfig().NODE_ORDER_EVENT_TEXT_RETENTION_DAYS;

/**
 * The most orders one CSV export may carry. Over it the export answers 422 and asks for narrower
 * filters: a bounded file, and a bounded cursor on the primary.
 * @returns the cap, in rows
 */
export const orderExportMaxRows = (): number => ordersConfig().NODE_ORDER_EXPORT_MAX_ROWS;

/**
 * The path of an order's page on the paired frontend, under the language segment: the
 * `NODE_FRONTEND_LINK_ORDER` template with the id filled in and URL-encoded. A bare path, not a
 * URL: callers that already hold a path (the staff outbox notice) link through it.
 * @returns the path, e.g. `orders/65f0`
 */
export const orderPagePath = (id: string): string =>
    // A function replacer, so a `$&` in an id is text, not a replacement pattern.
    ordersConfig().NODE_FRONTEND_LINK_ORDER.replaceAll('{id}', () => encodeURIComponent(id));

/**
 * A link into the paired frontend's own order page. The default template is the frontend's own
 * route (`<paired-frontend>/src/modules/orders/routes.ts`); the id is filled in by
 * `orderPagePath`, never left for the frontend to parse out of the path itself.
 * @param parameters - `locale` the email is written in; `id` the order to link to
 */
export const orderFrontendLink = (parameters: { locale: string; id: string }): string =>
    frontendLink(orderPagePath(parameters.id), parameters.locale);

/**
 * How many of a buyer's own cancellations, inside the window, pause their checkout. The minimum is
 * 2: one cancellation is an ordinary change of mind, never a pattern.
 *
 * @see docs/modules/orders.md#the-purchase-hold
 * @returns the cancellation count that triggers a hold
 */
export const purchaseHoldCancelCount = (): number => ordersConfig().NODE_PURCHASE_HOLD_CANCEL_COUNT;

/**
 * The window, in days, those cancellations are counted in.
 * @returns the window length in days
 */
export const purchaseHoldWindowDays = (): number => ordersConfig().NODE_PURCHASE_HOLD_WINDOW_DAYS;

/**
 * A link into the paired frontend's contact page. `frontendLink` adds the origin and the locale;
 * the default template is the frontend's own route (`tasks/routes.ts`).
 *
 * @param locale - the language the mail is written in
 */
export const contactFrontendLink = (locale: string): string =>
    frontendLink(ordersConfig().NODE_FRONTEND_LINK_CONTACT, locale);
