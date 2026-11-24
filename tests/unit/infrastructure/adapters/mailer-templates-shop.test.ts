/**
 * @module
 * The shop's half of the email/PDF template guard: every template an `orders`, `payments`,
 * `delivery`, `stock-alerts`, `returns`, `shop-tasks`, `tasks` or `notifications` builder fills renders in every supported
 * locale with no unresolved key, and so does the invoice document. The core's half (every other
 * module's templates) is `tests/unit/infrastructure/adapters/mailer-templates.test.ts`.
 */
import path from 'node:path';
import ejs from 'ejs';
import type { EmailContent } from '@infrastructure/adapters/mailer';
import { registerTemplateDirectories, templateFile } from '@infrastructure/adapters/mailer';
import { enabledModuleDirectories } from '../../../../src/modules';
import { listSupportedLocales } from '@infrastructure/i18n';
import { templatesOf } from '@tests/mailer-templates';
import {
    orderConfirmEmail,
    holdExpiredEmail,
    orderCanceledEmail,
    purchaseHoldPlacedEmail
} from '@modules/orders/emails';
import {
    paymentReceivedEmail,
    refundIssuedEmail,
    refundUndeliverableEmail,
    transferExpiredEmail,
    transferInstructionsEmail
} from '@modules/payments/emails';
import { buildDocumentView } from '@modules/invoicing/emails';
import {
    holdNoticeEmail,
    shipmentLostEmail,
    fulfillmentDelayedEmail,
    shipmentDeliveredEmail,
    shipmentShippedEmail
} from '@modules/delivery/emails';
import { returnNoticeEmail } from '@modules/returns';
import { backInStockEmail } from '@modules/stock-alerts';
import { staffDigestEmail } from '@modules/shop-tasks/emails';
import {
    contactRequestEmail,
    contactWaitingEmail,
    erasureNoticeEmail
} from '@modules/tasks/emails';
import { staffNoticeEmail } from '@modules/notifications/emails';

/** Every case renders against the real collection, the same one `app.ts` builds at boot. */
registerTemplateDirectories(enabledModuleDirectories('templates'));

/** Every shop template, against the builder that fills it, all asked for the same language. */
const contentFor = (locale: string): Record<string, EmailContent> => ({
    'orders.purchase-hold-placed': purchaseHoldPlacedEmail(locale, {
        until: new Date('2026-10-26T22:00:00.000Z'),
        reason: 'repeated_cancellations',
        cancelCount: 3,
        windowDays: 7,
        note: 'Please write to us.',
        contactUrl: 'https://shop.example/en/contact?category=account',
        privacyUrl: 'https://shop.example/en/privacy'
    }),
    'orders.order-confirm': orderConfirmEmail(
        locale,
        'Ada',
        {
            items: [
                { quantity: 2, product: { title: 'Boiled sweets', price: '3.50' } },
                { quantity: 1, product: { title: 'A whole ham', price: '42.00' } }
            ],
            currency: 'EUR'
        },
        'an-order-id'
    ),
    'payments.transfer-instructions': transferInstructionsEmail(
        locale,
        'Ada',
        {
            items: [{ quantity: 2, product: { title: 'Boiled sweets', price: '3.50' } }],
            currency: 'EUR'
        },
        { beneficiary: 'Guebbit Shop', iban: 'DE89370400440532013000', reference: 'an-order-id' },
        new Date('2026-09-19T12:00:00.000Z'),
        'an-order-id'
    ),
    'payments.payment-received': paymentReceivedEmail(
        locale,
        'Ada',
        {
            items: [{ quantity: 2, product: { title: 'Boiled sweets', price: '3.50' } }],
            currency: 'EUR'
        },
        'an-order-id'
    ),
    'payments.transfer-expired': transferExpiredEmail(locale, {
        items: [{ quantity: 2, product: { title: 'Boiled sweets', price: '3.50' } }],
        currency: 'EUR'
    }),
    'orders.order-hold-expired': holdExpiredEmail(locale, {
        items: [{ quantity: 2, product: { title: 'Boiled sweets', price: '3.50' } }],
        currency: 'EUR'
    }),
    'orders.order-canceled': orderCanceledEmail(
        locale,
        'Ada',
        {
            items: [{ quantity: 2, product: { title: 'Boiled sweets', price: '3.50' } }],
            currency: 'EUR',
            paidAt: new Date('2026-09-19T12:00:00.000Z')
        },
        '2026-000041',
        true
    ),
    'payments.refund-issued': refundIssuedEmail(
        locale,
        'Ada',
        '2026-000041',
        { amount: '7.00', currency: 'EUR' },
        true
    ),
    'payments.refund-undeliverable': refundUndeliverableEmail(
        locale,
        'Ada',
        '2026-000041',
        { amount: '7.00', currency: 'EUR' },
        'shop@example.com',
        'an-order-id'
    ),
    'delivery.shipment-shipped': shipmentShippedEmail(locale, 'Ada', {
        lines: [{ title: 'Widget', quantity: 1 }],
        trackingCode: 'TRK-0000TEST',
        remainingUnits: 1
    }),
    'delivery.shipment-delivered': shipmentDeliveredEmail(locale, 'Ada', {
        lines: [{ title: 'Widget', quantity: 1 }],
        withdrawUntil: new Date(Date.UTC(2026, 10, 14))
    }),
    'delivery.shipment-lost': shipmentLostEmail(locale, 'Ada', {
        reason: 'lost',
        lines: [{ title: 'Widget', quantity: 2 }],
        owed: [{ title: 'Widget', quantity: 1 }],
        expectedAt: new Date(Date.UTC(2026, 11, 20)),
        message: 'We will ship it again this week.',
        orderUrl: 'https://shop.example/orders/an-order-id'
    }),
    'delivery.hold-notice': holdNoticeEmail(locale, 'Ada', {
        notice: 'check_address',
        message: 'Is the flat number right?',
        orderUrl: 'https://shop.example/orders/an-order-id'
    }),
    'delivery.fulfillment-delayed': fulfillmentDelayedEmail(locale, 'Ada', {
        titles: ['Widget'],
        agreedAt: new Date(Date.UTC(2026, 11, 1)),
        expectedAt: new Date(Date.UTC(2026, 11, 20)),
        reason: 'moved',
        orderUrl: 'https://shop.example/orders/an-order-id'
    }),
    'stock-alerts.back-in-stock': backInStockEmail(locale, 'Ada', {
        title: 'Widget',
        productUrl: 'https://shop.example/products/a-product-id'
    }),
    'returns.notice': returnNoticeEmail('withdrawal-acknowledged', locale, 'Ada', {
        orderRef: '2026-000041',
        returnPostage: 'consumer',
        at: new Date('2026-08-06T10:30:00Z')
    }),
    'shop-tasks.staff-digest': staffDigestEmail(locale, [
        { code: 'shop-tasks.staff.unshipped', count: 3 },
        { code: 'shop-tasks.staff.stale-refunds', count: 1 }
    ]),
    'notifications.staff-notice': staffNoticeEmail(
        locale,
        {
            code: 'notifications.staff.task-opened',
            params: { taskId: '6ad69a48f753b902e5b98dfe', kind: 'export_failed' }
        },
        { template: 'tasks/{id}', parameters: { id: '6ad69a48f753b902e5b98dfe' } }
    ),
    'tasks.contact': contactRequestEmail(locale, {
        id: '6ad69a48f753b902e5b98dfe',
        name: 'Ada',
        email: 'ada@example.com',
        subject: 'A subject',
        message: 'A message',
        createdAt: '2026-08-06T00:00:00.000Z'
    }),
    'tasks.contact-waiting': contactWaitingEmail(locale, { id: '6ad69a48f753b902e5b98dfe' }),
    'tasks.erasure-notice': erasureNoticeEmail(locale, ['6ad69a48f753b902e5b98dfe'])
});

/**
 * The same templates fed the LEAST their builder accepts: every optional input left out. Only a
 * builder with an optional input has an entry.
 */
const minimalContentFor = (locale: string): Record<string, EmailContent> => ({
    'orders.purchase-hold-placed': purchaseHoldPlacedEmail(locale, {
        until: new Date('2026-10-26T22:00:00.000Z'),
        reason: 'staff',
        contactUrl: 'https://shop.example/en/contact?category=account',
        privacyUrl: 'https://shop.example/en/privacy'
    }),
    'orders.order-canceled': orderCanceledEmail(
        locale,
        'Ada',
        {
            items: [{ quantity: 2, product: { title: 'Boiled sweets', price: '3.50' } }],
            currency: 'EUR'
        },
        '2026-000041',
        false
    ),
    'delivery.shipment-shipped': shipmentShippedEmail(locale, 'Ada', {
        lines: [{ title: 'Widget', quantity: 1 }],
        remainingUnits: 0
    }),
    'delivery.shipment-delivered': shipmentDeliveredEmail(locale, 'Ada', {
        lines: [{ title: 'Widget', quantity: 1 }]
    }),
    'delivery.shipment-lost': shipmentLostEmail(locale, 'Ada', {
        reason: 'damaged',
        lines: [{ title: 'Widget', quantity: 1 }],
        owed: [],
        orderUrl: 'https://shop.example/orders/an-order-id'
    }),
    'delivery.hold-notice': holdNoticeEmail(locale, 'Ada', {
        notice: 'delayed',
        orderUrl: 'https://shop.example/orders/an-order-id'
    }),
    'delivery.fulfillment-delayed': fulfillmentDelayedEmail(locale, 'Ada', {
        titles: ['Widget'],
        agreedAt: new Date(Date.UTC(2026, 11, 1)),
        reason: 'due',
        orderUrl: 'https://shop.example/orders/an-order-id'
    }),
    'returns.notice': returnNoticeEmail('withdrawal-acknowledged', locale, 'Ada', {
        orderRef: '2026-000041',
        at: new Date('2026-08-06T10:30:00Z')
    })
});

/**
 * What a mail job looks like on the other side of the queue. The queue stores JSON, which drops a
 * key whose value is `undefined`, so every template is rendered from this and not from the
 * builder's own object.
 */
const throughTheQueue = (data: object): Record<string, unknown> =>
    // eslint-disable-next-line unicorn/prefer-structured-clone -- the queue stores JSON, so a key set to undefined must vanish exactly as it does there; a structured clone would keep it
    JSON.parse(JSON.stringify(data)) as Record<string, unknown>;

/**
 * Every template, rendered for real, in every supported locale — through the builder that owns
 * its copy.
 *
 * A missing key is invisible until an email lands in someone's inbox: i18next returns the key
 * itself, which is a perfectly valid string, so nothing throws and nothing logs. Rendering each
 * template against each dictionary and asserting no dotted identifier survives is the only place
 * that shows up before delivery.
 *
 * The translated keys live in each module's own `emails.ts` — so that is what `contentFor` above
 * drives. The first test below asserts it covers the collection, which is what keeps a new
 * template from arriving with no locale coverage.
 *
 * Rendering goes through EJS directly rather than `nodemailer`, so no SMTP transport is involved —
 * this is about the copy, not the delivery. `root: process.cwd()` matches production
 * (`sendTemplatedEmail`): a template's `/shared/templates/layouts/...` include is root-relative.
 */
const render = (
    name: string,
    locale: string,
    content: Record<string, EmailContent> = contentFor(locale)
) =>
    ejs.renderFile(templateFile(name), throughTheQueue(content[name].data), {
        root: process.cwd()
    });

describe('email templates render in every supported locale', () => {
    const names = templatesOf('shop');

    it('has copy registered for every collected template', () => {
        expect(Object.keys(contentFor('en')).toSorted()).toEqual(names.toSorted());
    });

    /**
     * `enqueueEmail` never rejects, so a builder whose `template` differs from its map key fails
     * silently in the worker; render() above resolves by key and would not see it.
     */
    it('has each builder publish the name it is registered under', () => {
        const content = contentFor('en');

        expect(names.filter((name) => content[name].template !== name)).toEqual([]);
    });

    const cases = listSupportedLocales().flatMap((locale) =>
        names.map((name) => [name, locale] as const)
    );

    it.each(cases)('renders %s in %s with no unresolved keys', async (name, locale) => {
        const html = await render(name, locale);

        expect(html).toContain(`<html lang="${locale}"`);
        /**
         * A raw i18next key is a dotted identifier with no spaces — the shape a missing
         * translation leaves behind.
         */
        expect(html).not.toMatch(/>[^<>]*\b[a-z]+(?:\.[\da-z-]+){2,}\b[^<>]*</);
    });

    it('has a minimal payload only for collected templates', () => {
        const minimal = Object.keys(minimalContentFor('en'));

        expect(minimal.filter((name) => !names.includes(name))).toEqual([]);
    });

    const minimalCases = listSupportedLocales().flatMap((locale) =>
        Object.keys(minimalContentFor(locale)).map((name) => [name, locale] as const)
    );

    it.each(minimalCases)(
        'renders %s in %s from its minimal payload, with no unresolved keys',
        async (name, locale) => {
            const html = await render(name, locale, minimalContentFor(locale));

            expect(html).toContain(`<html lang="${locale}"`);
            expect(html).not.toMatch(/>[^<>]*\b[a-z]+(?:\.[\da-z-]+){2,}\b[^<>]*</);
        }
    );

    it('shows no empty quote for a hold notice that carries no staff message', async () => {
        const html = await render('delivery.hold-notice', 'en', minimalContentFor('en'));

        expect(html).not.toContain('<blockquote>');
    });

    /**
     * The invoice PDF lives outside the collected map (nothing resolves it by name, so it
     * is reached directly, the same way its own module does) but is the same kind of artefact —
     * a document a customer reads — so it is held to the same translation rule.
     */
    it.each(listSupportedLocales())('renders the invoice document in %s', async (locale) => {
        const html = await ejs.renderFile(
            path.join(
                'src',
                'modules',
                'invoicing',
                'templates',
                'documents',
                'invoicing.document.ejs'
            ),
            {
                // The provider adds the logo; the template needs one to render.
                logoDataUri: 'data:image/svg+xml;base64,AAAA',
                ...buildDocumentView(locale, {
                    kind: 'invoice',
                    number: '2026-000001',
                    issuedAt: new Date('2026-01-15'),
                    timezone: 'Europe/Rome',
                    currency: 'EUR',
                    locale,
                    orderNumber: '2026-000007',
                    seller: {
                        legalName: 'Acme S.r.l.',
                        street: 'Via Roma 1',
                        city: 'Milano',
                        zip: '20100',
                        country: 'IT'
                    },
                    lines: [{ title: 'A product', quantity: 2, unitPrice: '10.00', taxRate: 0.22 }],
                    netTotal: '16.39',
                    taxTotal: '3.61',
                    shippingNetAmount: '0.00',
                    shippingTaxAmount: '0.00',
                    taxSummary: [
                        { rate: 0.22, netAmount: '16.39', taxAmount: '3.61', grossAmount: '20.00' }
                    ],
                    shippingByRate: [],
                    grandTotal: '20.00'
                })
            },
            { root: process.cwd() }
        );

        expect(html).toContain(`<html lang="${locale}"`);
        expect(html).not.toMatch(/>[^<>]*\b[a-z]+(?:\.[\da-z-]+){2,}\b[^<>]*</);
    });
});
