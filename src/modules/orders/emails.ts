/**
 * @module
 * The copy of every mail this module sends, resolved into finished strings — the language is an
 * argument, the output is finished text, and the template queued behind it only interpolates.
 * Same rule as `@modules/account/emails`; see that file for why. The invoice document's own copy
 * lives in `@modules/invoicing`'s own `emails.ts`, not here.
 *
 * @see docs/modules/orders.md#cancel-and-refund-mails
 */

import type { EmailContent } from '@infrastructure/adapters/mailer';
import { translator } from '@infrastructure/i18n';
import type { PurchaseHoldReason } from '@types';
import { formatMoney } from '@domain-primitives/money';
import { orderFrontendLink, withdrawalPeriodDays } from './config';
import {
    WITHDRAWAL_REFUND_DAYS,
    WITHDRAWAL_SEND_BACK_DAYS,
    isExcludedFromWithdrawal,
    isShippedItem,
    orderTotal
} from './domain';
import { operatorIdentity } from '@modules/site';
import {
    addressLine,
    returnAddress,
    returnPostagePayer,
    shopTimezone,
    traderPhone
} from '@modules/shop';

/**
 * The minimum either document needs from an order: a title and a price per line.
 *
 * Structural rather than `OrderDocument`: what the documents print is the lines, and asking for
 * less than the whole document keeps both builders callable from a test with a two-line fixture.
 *
 * `product.title` arrives already resolved into the order's own frozen locale — see
 * `OrderDocumentItem.locale` and `resolveSnapshotProducts` — never the recipient's or the
 * request's. Neither builder below re-resolves it; they only interpolate.
 */
export interface OrderLines {
    items: {
        quantity: number;
        product: {
            title: string;
            price: string;
            /** Frozen at checkout: the VAT rate the price includes; absent counts as no VAT. */
            taxRate?: number | null;
            /** Frozen at checkout; absent counts as shipped. */
            requiresShipping?: boolean | null;
            /** Frozen at checkout: Art. 16 takes the right of withdrawal away from this line. */
            noWithdrawal?: boolean | null;
            /** Frozen at checkout: the date a preorder line ships from. */
            releaseDate?: Date | null;
            preorder?: boolean | null;
        };
        /** Frozen at checkout: units the shelf could not cover, and the day they were promised. */
        backorderedQuantity?: number | null;
        promisedAt?: Date | null;
        /** Whether `promisedAt` was a date the product named, not the 30-day default. */
        promiseDated?: boolean | null;
    }[];
    /** The shipping frozen at checkout. Absent on an order that chose no delivery method. */
    shippingCost?: string;
    /** The order's own frozen currency. */
    currency: string;
}

/** What the withdrawal notice says, as finished strings; `effects` and `form` are empty when they do not apply. */
export interface WithdrawalNotice {
    heading: string;
    /** The right, its period, how to use it, and the exclusions. */
    terms: string[];
    effectsHeading: string;
    /** What happens to money and goods once a consumer withdraws. */
    effects: string[];
    formHeading: string;
    /** The model withdrawal form, one row per string. */
    form: string[];
}

/**
 * Which clock the notice describes: `goods` when a withdrawable line ships (period from receipt),
 * `digital` when every withdrawable line is digital (period from the contract), `none` when
 * Art. 16 excludes every line. The same split the code uses to start the clock.
 * @param order - the order's lines
 */
const withdrawalCase = (order: OrderLines): 'goods' | 'digital' | 'none' => {
    const withdrawable = order.items.filter((item) => !isExcludedFromWithdrawal(item));
    if (withdrawable.length === 0) return 'none';
    return withdrawable.some((item) => isShippedItem(item)) ? 'goods' : 'digital';
};

/**
 * The rows of the model withdrawal form (Annex I(B)), the "To" row filled with the trader.
 * @param t - the translator
 * @param trader - the shop's name, address, phone and e-mail, as one line
 */
const withdrawalForm = (t: ReturnType<typeof translator>, trader: string): string[] => [
    t('orders.email-withdrawal.form-intro'),
    t('orders.email-withdrawal.form-to', { trader }),
    t('orders.email-withdrawal.form-notice'),
    t('orders.email-withdrawal.form-ordered'),
    t('orders.email-withdrawal.form-name'),
    t('orders.email-withdrawal.form-address'),
    t('orders.email-withdrawal.form-signature'),
    t('orders.email-withdrawal.form-date'),
    t('orders.email-withdrawal.form-delete')
];

/**
 * What the goods-only half of the notice adds: where to send them, who pays, and the refund hold
 * (Annex I(A) notes 4 and 5).
 * @param t - the translator
 */
const goodsEffects = (t: ReturnType<typeof translator>): string[] => [
    t('orders.email-withdrawal.withhold'),
    t('orders.email-withdrawal.send-back', {
        recipient: addressLine(returnAddress()),
        returnDays: WITHDRAWAL_SEND_BACK_DAYS
    }),
    t(
        returnPostagePayer() === 'shop'
            ? 'orders.email-withdrawal.postage-shop'
            : 'orders.email-withdrawal.postage-consumer'
    ),
    t('orders.email-withdrawal.diminished')
];

/**
 * The shop's identity as the one line the trader is named by: name, address, phone and e-mail.
 * @param t - the translator
 */
const traderLine = (t: ReturnType<typeof translator>): string => {
    const identity = operatorIdentity();
    return t('orders.email-withdrawal.trader', {
        name: identity.legalName,
        address: addressLine(identity),
        phone: traderPhone(),
        email: identity.email
    });
};

/**
 * The right-of-withdrawal information and model form every placed-order email must carry on a
 * durable medium (CRD Art. 6(1)(h), 8(7) and Annex I). Every placeholder is filled: the period, the
 * shop's identity, where goods go, who pays postage. Lines Art. 16 excludes are named.
 *
 * @param locale - the recipient's language
 * @param order - the order's lines
 * @param orderId - the order the withdrawal button lives on
 */
export const withdrawalNotice = (
    locale: string,
    order: OrderLines,
    orderId: string
): WithdrawalNotice => {
    const t = translator(locale);
    const heading = t('orders.email-withdrawal.heading');
    const kind = withdrawalCase(order);
    const excluded = order.items.filter((item) => isExcludedFromWithdrawal(item));
    const excludedNote =
        excluded.length > 0 && kind !== 'none'
            ? [
                  t('orders.email-withdrawal.excluded', {
                      titles: new Intl.ListFormat(locale, { type: 'conjunction' }).format(
                          excluded.map((item) => item.product.title)
                      )
                  })
              ]
            : [];
    if (kind === 'none')
        return {
            heading,
            terms: [t('orders.email-withdrawal.none')],
            effectsHeading: '',
            effects: [],
            formHeading: '',
            form: []
        };

    const trader = traderLine(t);
    const days = withdrawalPeriodDays();
    return {
        heading,
        terms: [
            t('orders.email-withdrawal.right', { days }),
            t(`orders.email-withdrawal.period-${kind}`, { days }),
            t('orders.email-withdrawal.how', { trader }),
            t('orders.email-withdrawal.online', {
                url: orderFrontendLink({ locale, id: orderId })
            }),
            t('orders.email-withdrawal.deadline'),
            ...excludedNote
        ],
        effectsHeading: t('orders.email-withdrawal.effects-heading'),
        effects: [
            t('orders.email-withdrawal.effects', { refundDays: WITHDRAWAL_REFUND_DAYS }),
            ...(kind === 'goods' ? goodsEffects(t) : [])
        ],
        formHeading: t('orders.email-withdrawal.form-heading'),
        form: withdrawalForm(t, trader)
    };
};

/**
 * The date a delivery date is printed as, in the recipient's language and on the shop's calendar:
 * staff type a day on the shop's wall clock, and UTC would print the evening before it.
 *
 * @param locale - the recipient's language
 */
const longDate = (locale: string, date: Date): string =>
    new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: shopTimezone() }).format(date);

/**
 * What a line promises about delivery, when it is not "ready now": a preorder ships from its date,
 * owed units come by their date or within 30 days. CRD Art. 8(7)(a) wants delivery information on
 * the durable medium too, not only on the page the buyer ordered from.
 *
 * @param t - the translator for the email's language
 * @param locale - the recipient's language
 * @param item - the order line
 * @returns the promise as one sentence, or `undefined` when the line is ready now
 */
const linePromise = (
    t: ReturnType<typeof translator>,
    locale: string,
    item: OrderLines['items'][number]
): string | undefined => {
    if (item.backorderedQuantity && item.promisedAt)
        return item.promiseDated === true
            ? t('orders.email-confirm.promise-owed-dated', {
                  count: item.backorderedQuantity,
                  date: longDate(locale, item.promisedAt)
              })
            : t('orders.email-confirm.promise-owed-default', { count: item.backorderedQuantity });
    if (item.product.preorder === true && item.product.releaseDate)
        return t('orders.email-confirm.promise-preorder', {
            date: longDate(locale, item.product.releaseDate)
        });
    return undefined;
};

/**
 * The placed-order email, sent to the customer — "order received, awaiting payment", never
 * "confirmed": every order this builds for is still `pending` at send time (a `bank_transfer`
 * order gets `transferInstructionsEmail` from `payments` instead, the only other placed-order mail).
 * The bought lines are resolved here, one translated string each, since per-line copy interpolates
 * per-line values and can't be a single string decided up front. The total is `orderTotal`'s
 * arithmetic, not a fresh sum — the email quotes what the order stands for, shipping included.
 * Every amount is spelled in the order's own currency and the recipient's locale, never a bare number.
 * Beside the withdrawal notice it names the trader, the legal guarantee of conformity and where to
 * complain, on the durable medium (CRD Art. 6(1)(c), (d), (l)); shipping and "taxes included" are
 * empty strings when the order has none.
 *
 * Sent immediately at order creation, never held for anything the receipt needs: it renders on
 * demand, the moment someone actually asks for it. `linkUrl` points at the order's page, where
 * the download button is always live.
 */
export const orderConfirmEmail = (
    locale: string,
    name: string,
    order: OrderLines,
    orderId: string
): EmailContent => {
    const t = translator(locale);
    const withdrawal = withdrawalNotice(locale, order, orderId);
    return {
        template: 'orders.order-confirm',
        subject: t('orders.email-confirm.subject'),
        data: {
            locale,
            pageMetaTitle: t('orders.email-confirm.meta-title'),
            greeting: t('orders.email-confirm.greeting', { name }),
            body: t('orders.email-confirm.body'),
            lines: order.items.map((item) => {
                const line = t('orders.email-confirm.line', {
                    title: item.product.title,
                    quantity: item.quantity,
                    price: formatMoney(locale, item.product.price, order.currency)
                });
                const promise = linePromise(t, locale, item);
                return promise ? `${line} — ${promise}` : line;
            }),
            shipping: order.shippingCost
                ? t('orders.email-confirm.shipping', {
                      shipping: formatMoney(locale, order.shippingCost, order.currency)
                  })
                : '',
            total: t('orders.email-confirm.total', {
                total: formatMoney(locale, orderTotal(order), order.currency)
            }),
            taxNote: order.items.some((item) => Number(item.product.taxRate) > 0)
                ? t('orders.email-confirm.taxes-included')
                : '',
            trader: t('orders.email-confirm.trader', { trader: traderLine(t) }),
            guarantee: t('orders.email-confirm.guarantee'),
            contact: t('orders.email-confirm.contact', { email: operatorIdentity().email }),
            linkLabel: t('orders.email-confirm.link-label'),
            linkUrl: orderFrontendLink({ locale, id: orderId }),
            withdrawal,
            footer: t('email.footer')
        }
    };
};

/**
 * Any order whose stock hold lapsed unpaid (a checkout card or a staff-created order): its buyer
 * gets the explanation once the reservation ends. A transfer's is `payments`'.
 */
export const holdExpiredEmail = (locale: string, order: OrderLines): EmailContent => {
    const t = translator(locale);
    return {
        template: 'orders.order-hold-expired',
        subject: t('orders.email-hold-expired.subject'),
        data: {
            locale,
            pageMetaTitle: t('orders.email-hold-expired.meta-title'),
            greeting: t('orders.email-hold-expired.greeting'),
            body: t('orders.email-hold-expired.body'),
            total: t('orders.email-confirm.total', {
                total: formatMoney(locale, orderTotal(order), order.currency)
            }),
            footer: t('email.footer')
        }
    };
};

/**
 * What a cancellation did to the buyer's money, as the copy key that says it: money taken and
 * going back, money taken and kept (an operator canceled without refunding), or no money taken.
 * @param paid - whether the order was ever paid (`paidAt` set)
 * @param refund - whether the cancel decided to give the money back
 */
const canceledRefundKey = (paid: boolean, refund: boolean): string => {
    if (!paid) return 'refund-unpaid';
    return refund ? 'refund-paid' : 'refund-none';
};

/**
 * The customer's answer to "what happened to my order" when a PERSON canceled it — their own
 * cancel, or staff's. Says what the cancel did to their money: the amount going back, no refund,
 * or nothing charged to begin with. The other cancels each mail their own explanation (the
 * reservation sweep, a product removed, a withdrawal), so none reaches this builder.
 *
 * @param locale - the recipient's language
 * @param name - the greeting's name
 * @param order - the canceled order; `paidAt` says whether money was ever taken
 * @param orderRef - the order's human number, or its id when it has none
 * @param refund - whether the cancel returns the money
 */
export const orderCanceledEmail = (
    locale: string,
    name: string,
    order: OrderLines & { paidAt?: Date | null },
    orderRef: string,
    refund: boolean
): EmailContent => {
    const t = translator(locale);
    return {
        template: 'orders.order-canceled',
        subject: t('orders.email-canceled.subject'),
        data: {
            locale,
            pageMetaTitle: t('orders.email-canceled.meta-title'),
            greeting: t('orders.email-canceled.greeting', { name }),
            body: t('orders.email-canceled.body', { order: orderRef }),
            refundNote: t(`orders.email-canceled.${canceledRefundKey(!!order.paidAt, refund)}`, {
                amount: formatMoney(locale, orderTotal(order), order.currency)
            }),
            footer: t('email.footer')
        }
    };
};

/** What a buyer is told when a hold is placed on their account. */
export interface PurchaseHoldNotice {
    /** When the pause ends by itself. */
    until: Date;
    /** `repeated_cancellations`: the shop's own rule; `staff`: a person placed it. */
    reason: PurchaseHoldReason;
    /** The rule's numbers; read only for `repeated_cancellations`. */
    cancelCount?: number;
    windowDays?: number;
    /** The note staff wrote for the buyer; absent when they left none. */
    note?: string;
    /** The contact page, and the privacy notice. */
    contactUrl: string;
    privacyUrl: string;
}

/**
 * The end of a hold as one unambiguous line: the date and time, in UTC with the zone named, so it
 * reads the same wherever the mail is opened.
 * https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat
 *
 * @param locale - the recipient's language
 * @param date - the instant
 */
const untilText = (locale: string, date: Date): string =>
    new Intl.DateTimeFormat(locale, {
        /** Spelled out field by field: `dateStyle`/`timeStyle` refuse a `timeZoneName`. */
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
        timeZoneName: 'short'
    }).format(date);

/**
 * The mail to a buyer whose checkout was just paused (GDPR Art. 22(3) and Recital 71: told, with
 * the reason, with a way to ask a person). The right to object (Art. 21(4)) is its own paragraph,
 * apart from the rest, as the Article requires.
 *
 * @param locale - the recipient's language
 * @param notice - the end date, the reason, the staff note, and the two links
 */
export const purchaseHoldPlacedEmail = (
    locale: string,
    notice: PurchaseHoldNotice
): EmailContent => {
    const t = translator(locale);
    return {
        template: 'orders.purchase-hold-placed',
        subject: t('orders.email-purchase-hold.subject'),
        data: {
            locale,
            pageMetaTitle: t('orders.email-purchase-hold.meta-title'),
            title: t('orders.email-purchase-hold.title'),
            greeting: t('orders.email-purchase-hold.greeting'),
            summary: t('orders.email-purchase-hold.summary', {
                date: untilText(locale, notice.until)
            }),
            reason: t(`orders.email-purchase-hold.reason-${notice.reason}`, {
                count: notice.cancelCount ?? 0,
                days: notice.windowDays ?? 0
            }),
            noteLabel: t('orders.email-purchase-hold.note-label'),
            note: notice.note ?? '',
            stillWorks: t('orders.email-purchase-hold.still-works'),
            contactIntro: t('orders.email-purchase-hold.contact-intro'),
            contactLabel: t('orders.email-purchase-hold.contact-label'),
            contactUrl: notice.contactUrl,
            objectionTitle: t('orders.email-purchase-hold.objection-title'),
            objection: t('orders.email-purchase-hold.objection'),
            privacyLabel: t('orders.email-purchase-hold.privacy-label'),
            privacyUrl: notice.privacyUrl,
            footer: t('email.footer')
        }
    };
};
