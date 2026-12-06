/**
 * @module
 * The order lifecycle — `src/modules/orders/domain/lifecycle.ts`. Pure: no mocks, no database.
 * Asserts the SENTENCES the table encodes, not the rows — restating it row by row would pass
 * against a table copied wrong, since the copy and the expectation repeat the same mistake.

 *
 * @see docs/modules/orders-status-and-timeline.md#what-the-lifecycle-table-owns
 */

import { OrderStatus } from '@types';
import {
    ORDER_EVENTS,
    UNDELIVERABLE_EVENT,
    canTransition,
    canOverrideTo,
    isPayable,
    canProcessOrder,
    isAwaitingGoods,
    canShip,
    canRecordArrival,
    hasShopStarted,
    orderActionsFor,
    statusesLeadingTo,
    statusesReachableFrom,
    paymentSettled,
    overridableTargetsFrom,
    type OrderActor,
    type OrderEvent
} from '../../domain/lifecycle';

/** Every status in the contract enum, so a new one is covered without touching this file. */
const EVERY_STATUS = Object.values(OrderStatus);

/** Every actor the order lifecycle knows, so a new actor is covered without editing the cases. */
const EVERY_ACTOR: readonly OrderActor[] = ['customer', 'admin', 'system', 'withdrawal'];

/** The two an HTTP caller can be. `system` names moves that follow a fact from outside the app. */
const REQUEST_ACTORS: readonly OrderActor[] = ['customer', 'admin'];

/** The order fulfillment moves through. Cancellation is not on it — it leaves the line. */
const FULFILLMENT_SEQUENCE: readonly OrderStatus[] = [
    OrderStatus.pending,
    OrderStatus.paid,
    OrderStatus.processing,
    OrderStatus.shipped,
    OrderStatus.delivered
];

describe("the table names only the contract's statuses", () => {
    const events: readonly OrderEvent[] = Object.values(ORDER_EVENTS);

    it('uses only statuses the contract declares', () => {
        const used = events.flatMap((event) => [...event.from, event.to]);

        expect(used.every((status) => EVERY_STATUS.includes(status))).toBe(true);
    });

    it('gives every event at least one actor and one origin', () => {
        // An event nobody may make reads as permission and grants none.
        const named: Readonly<Record<string, OrderEvent>> = ORDER_EVENTS;
        const empty = Object.entries(named)
            .filter(([, event]) => event.actors.length === 0 || event.from.length === 0)
            .map(([name]) => name);

        expect(empty).toEqual([]);
    });

    it('never lets an event land on the status it leaves', () => {
        expect(events.filter((event) => event.from.includes(event.to))).toEqual([]);
    });

    it('leaves canceled through no event, and delivered only through reship', () => {
        expect(events.filter((event) => event.from.includes(OrderStatus.canceled))).toEqual([]);
        // `delivered` is left only by a replacement's `reship`, which the system alone makes.
        expect(events.filter((event) => event.from.includes(OrderStatus.delivered))).toEqual([
            ORDER_EVENTS.reship
        ]);
    });
});

describe('the named events', () => {
    it('reads `ship`, `deliver` and the digital completion off the table', () => {
        // The digital fulfillment is the one `processing -> delivered` edge.
        expect(ORDER_EVENTS.ship).toMatchObject({
            from: [OrderStatus.processing],
            to: OrderStatus.shipped
        });
        expect(ORDER_EVENTS.deliver).toMatchObject({
            from: [OrderStatus.shipped],
            to: OrderStatus.delivered
        });
        expect(ORDER_EVENTS.fulfillmentComplete).toMatchObject({
            from: [OrderStatus.processing],
            to: OrderStatus.delivered,
            actors: ['system']
        });
    });

    it('keeps the lost-parcel settlement out of the actor table, so the system cancels stay on pending', () => {
        expect(UNDELIVERABLE_EVENT).toEqual({
            from: [OrderStatus.processing],
            to: OrderStatus.canceled
        });
        expect(statusesLeadingTo(OrderStatus.canceled, 'system')).toEqual([OrderStatus.pending]);
    });

    it('keeps the expiry apart from every cancel an order that landed a payment may take', () => {
        expect(ORDER_EVENTS.expire.from).toEqual([OrderStatus.pending]);
    });
});

describe('who may write `paid`', () => {
    it('lets nothing but the payment confirmation reach it', () => {
        // Where the payments glossary's "nothing else may set that status" is enforced.
        for (const actor of EVERY_ACTOR)
            expect(statusesLeadingTo(OrderStatus.paid, actor)).toEqual(
                actor === 'system' ? [OrderStatus.pending] : []
            );
    });

    it('refuses an operator marking an order paid by hand', () => {
        expect(canTransition(OrderStatus.pending, OrderStatus.paid, 'admin')).toBe(false);
    });
});

describe('who may write `processing`', () => {
    it('lets nothing but a recorded fulfillment-start fact reach it', () => {
        /**
         * Neither a request a human makes directly, same as `shipped`/`delivered` below —
         * `delivery`'s own door records the fact first, then reports it here. See
         * `src/modules/orders/services/status.ts`'s `markProcessing`.
         */
        for (const actor of EVERY_ACTOR)
            expect(statusesLeadingTo(OrderStatus.processing, actor)).toEqual(
                actor === 'system'
                    ? [OrderStatus.paid, OrderStatus.shipped, OrderStatus.delivered]
                    : []
            );
    });

    it('refuses an admin writing it by hand', () => {
        /**
         * `PUT /orders/:id` never carries `status` at all; the admin override
         * (`override:Order`, step-up) is the only reachable path onto this status today.
         */
        expect(canTransition(OrderStatus.paid, OrderStatus.processing, 'admin')).toBe(false);
    });
});

describe('who may write `shipped` and `delivered`', () => {
    it('lets nothing but a recorded parcel fact reach either', () => {
        /**
         * Neither is a request a human makes directly — `delivery`'s own doors record the
         * handover/arrival first, then report it here. See
         * `src/modules/orders/services/status.ts`.
         */
        for (const actor of EVERY_ACTOR) {
            expect(statusesLeadingTo(OrderStatus.shipped, actor)).toEqual(
                actor === 'system' ? [OrderStatus.processing] : []
            );
            expect(statusesLeadingTo(OrderStatus.delivered, actor)).toEqual(
                actor === 'system' ? [OrderStatus.processing, OrderStatus.shipped] : []
            );
        }
    });

    it('refuses an admin writing either by hand', () => {
        /**
         * The generic `PUT /orders/:id` never allows this; only `src/modules/orders/services/status.ts`'s
         * doors, reached exclusively through `delivery`, may move an order here.
         */
        expect(canTransition(OrderStatus.processing, OrderStatus.shipped, 'admin')).toBe(false);
        expect(canTransition(OrderStatus.shipped, OrderStatus.delivered, 'admin')).toBe(false);
    });
});

describe('who may cancel', () => {
    it('stops a customer once the order is in the queue', () => {
        // The refund listener is what makes `paid` cancelable.
        expect(statusesLeadingTo(OrderStatus.canceled, 'customer')).toEqual([
            OrderStatus.pending,
            OrderStatus.paid
        ]);
    });

    it('lets an operator cancel one step further, and no further', () => {
        expect(statusesLeadingTo(OrderStatus.canceled, 'admin')).toEqual([
            OrderStatus.pending,
            OrderStatus.paid,
            OrderStatus.processing
        ]);
    });

    it('lets a withdrawal reach the same statuses as an operator, but is its own actor', () => {
        // The consumer may withdraw right up to the moment the goods leave (Directive Art. 9).
        expect(statusesLeadingTo(OrderStatus.canceled, 'withdrawal')).toEqual([
            OrderStatus.pending,
            OrderStatus.paid,
            OrderStatus.processing
        ]);
        expect(canTransition(OrderStatus.processing, OrderStatus.paid, 'withdrawal')).toBe(false);
    });

    it('never lets shipped goods be canceled, by anyone', () => {
        // Goods in transit come back as a return — a flow of its own, not a rewind.
        for (const actor of EVERY_ACTOR)
            expect(canTransition(OrderStatus.shipped, OrderStatus.canceled, actor)).toBe(false);
    });

    it("stops the system actor at `pending` — B21's race", () => {
        /**
         * The reservation-sweep expiry must never cancel an order a payment already reached,
         * unlike `admin`'s own wider set two tests up.
         */
        expect(statusesLeadingTo(OrderStatus.canceled, 'system')).toEqual([OrderStatus.pending]);
    });
});

describe('terminal states', () => {
    it('lets nobody leave canceled', () => {
        for (const actor of EVERY_ACTOR)
            expect(statusesReachableFrom(OrderStatus.canceled, actor)).toEqual([]);
    });

    it('lets only the system leave delivered, for a replacement under the guarantee', () => {
        for (const actor of EVERY_ACTOR)
            expect(statusesReachableFrom(OrderStatus.delivered, actor)).toEqual(
                actor === 'system' ? [OrderStatus.processing] : []
            );
    });

    it('refuses the move that reopens a canceled order', () => {
        // The bug the table closes: a reopened order re-enters the customer's cancelable set.
        expect(canTransition(OrderStatus.canceled, OrderStatus.pending, 'admin')).toBe(false);
    });

    it('refuses the move that reopens a delivered order, to every actor but the system', () => {
        for (const target of [OrderStatus.pending, OrderStatus.paid, OrderStatus.processing])
            expect(canTransition(OrderStatus.delivered, target, 'admin')).toBe(false);
        expect(canTransition(OrderStatus.delivered, OrderStatus.processing, 'system')).toBe(true);
    });
});

describe('direction', () => {
    it('never moves backwards along the fulfillment sequence', () => {
        /**
         * A property over the whole table, so a future edge in the wrong direction is caught
         * whether or not anyone writes a case for it.
         */
        const backwards = FULFILLMENT_SEQUENCE.flatMap((from, index) =>
            FULFILLMENT_SEQUENCE.slice(0, index).flatMap((to) =>
                EVERY_ACTOR.filter((actor) => canTransition(from, to, actor)).map(
                    (actor) => `${actor}: ${from} → ${to}`
                )
            )
        );

        /**
         * The backward edges are the lost parcel's `reopen` and a replacement's `reship`, and
         * only the system makes either.
         */
        expect(backwards).toEqual([
            'system: shipped → processing',
            'system: delivered → processing'
        ]);
    });

    it('lets a replacement step a delivered order back to processing, as the system only', () => {
        expect(ORDER_EVENTS.reship).toEqual({
            from: [OrderStatus.delivered],
            to: OrderStatus.processing,
            actors: ['system']
        });
        expect(canOverrideTo(OrderStatus.delivered, OrderStatus.processing)).toBe(false);
    });

    it('makes the backward edge from shipped only, and never lets an override take it', () => {
        expect(ORDER_EVENTS.reopen).toEqual({
            from: [OrderStatus.shipped],
            to: OrderStatus.processing,
            actors: ['system']
        });
        expect(canOverrideTo(OrderStatus.shipped, OrderStatus.processing)).toBe(false);
    });
});

describe('canTransition', () => {
    it('refuses a write that changes nothing, from every actor', () => {
        // Only a declared edge is a transition: staying put is not one, `paid → paid` included.
        for (const status of EVERY_STATUS)
            for (const actor of EVERY_ACTOR)
                expect(canTransition(status, status, actor)).toBe(false);
    });

    it('agrees with both directions of the table', () => {
        // Separate functions with separate callers — asserted inverses, not assumed ones.
        for (const actor of EVERY_ACTOR)
            for (const from of EVERY_STATUS)
                for (const to of EVERY_STATUS) {
                    if (from === to) continue;

                    expect(statusesReachableFrom(from, actor).includes(to)).toBe(
                        statusesLeadingTo(to, actor).includes(from)
                    );
                }
    });

    it('reads a literal forward direction off the table, not just its own reverse', () => {
        /**
         * The check above only proves the two wrappers agree WITH EACH OTHER — both route through
         * the same `canTransition`, so it cannot catch a wrong edge in `ORDER_LIFECYCLE`.
         * `statusesLeadingTo` already has literal anchors above (`paid`, `canceled` sections);
         * `statusesReachableFrom` had none outside the terminal (empty) case.
         */
        expect(statusesReachableFrom(OrderStatus.pending, 'admin')).toEqual([OrderStatus.canceled]);
        /**
         * The system actor also reaches `canceled` from `pending` — the reservation-sweep
         * expiry, narrower than `admin`'s own reach since it stops there (see the `who may cancel`
         * describe block below).
         */
        expect(statusesReachableFrom(OrderStatus.pending, 'system')).toEqual([
            OrderStatus.paid,
            OrderStatus.canceled
        ]);
        /**
         * `processing` left `admin`'s reach with SH1 — a paid order's only admin-reachable move
         * through the ordinary lifecycle is now `canceled`, same as a customer's.
         */
        expect(statusesReachableFrom(OrderStatus.paid, 'admin')).toEqual([OrderStatus.canceled]);
        expect(statusesReachableFrom(OrderStatus.paid, 'customer')).toEqual([OrderStatus.canceled]);
    });
});

describe('isPayable', () => {
    it('is true for pending alone, over every status', () => {
        for (const status of EVERY_STATUS)
            expect(isPayable(status)).toBe(status === OrderStatus.pending);
    });

    it("agrees with `orderActionsFor`'s `pay` field for every status", () => {
        for (const status of EVERY_STATUS)
            expect(orderActionsFor(status, 'admin').pay).toBe(isPayable(status));
    });
});

describe('canProcessOrder', () => {
    it('is true for paid alone, over every status', () => {
        for (const status of EVERY_STATUS)
            expect(canProcessOrder(status)).toBe(status === OrderStatus.paid);
    });

    it('agrees with the statuses that lead to processing as the system', () => {
        /**
         * `reopen` (from `shipped`) and `reship` (from `delivered`) also lead to `processing`, but
         * they are steps back, not the start of fulfillment.
         */
        const stepsBack = new Set<OrderStatus>([OrderStatus.shipped, OrderStatus.delivered]);
        const leadingTo: ReadonlySet<OrderStatus> = new Set(
            statusesLeadingTo(OrderStatus.processing, 'system').filter(
                (status) => !stepsBack.has(status)
            )
        );

        for (const status of EVERY_STATUS)
            expect(canProcessOrder(status)).toBe(leadingTo.has(status));
    });
});

describe('isAwaitingGoods', () => {
    it('is true for paid and processing alone, over every status', () => {
        for (const status of EVERY_STATUS)
            expect(isAwaitingGoods(status)).toBe(
                status === OrderStatus.paid || status === OrderStatus.processing
            );
    });
});

describe('canShip', () => {
    it('is true for processing alone, over every status', () => {
        for (const status of EVERY_STATUS)
            expect(canShip(status)).toBe(status === OrderStatus.processing);
    });

    it('agrees with the statuses that lead to shipped as the system', () => {
        const leadingTo = statusesLeadingTo(OrderStatus.shipped, 'system');

        for (const status of EVERY_STATUS) expect(canShip(status)).toBe(leadingTo.includes(status));
    });
});

describe('canRecordArrival', () => {
    it('is true for processing and shipped alone, over every status', () => {
        for (const status of EVERY_STATUS)
            expect(canRecordArrival(status)).toBe(
                status === OrderStatus.processing || status === OrderStatus.shipped
            );
    });
});

describe('hasShopStarted', () => {
    it('is false for pending and paid alone, so canceled counts as started', () => {
        for (const status of EVERY_STATUS)
            expect(hasShopStarted(status)).toBe(
                status !== OrderStatus.pending && status !== OrderStatus.paid
            );
    });
});

describe('orderActionsFor', () => {
    it('agrees with the table it reads', () => {
        for (const actor of EVERY_ACTOR)
            for (const status of EVERY_STATUS) {
                const actions = orderActionsFor(status, actor);

                expect(actions.cancel).toBe(
                    statusesReachableFrom(status, actor).includes(OrderStatus.canceled)
                );
            }
    });

    it('reports literal actions for known statuses, not just an echo of its own inputs', () => {
        /**
         * The check above can only catch a wiring bug (wrong args, dropped spread) in
         * `orderActionsFor` itself — both sides route through the same `statusesReachableFrom`
         * call, so a wrong entry in `ORDER_LIFECYCLE` would pass it just as easily. These pin
         * actual values, independent of that function.
         */
        expect(orderActionsFor(OrderStatus.pending, 'customer')).toEqual({
            cancel: true,
            pay: true
        });
        expect(orderActionsFor(OrderStatus.paid, 'admin')).toEqual({
            cancel: true,
            pay: false
        });
    });

    it('never advertises a cancel on an order already canceled', () => {
        /**
         * `canTransition` allows a write that changes nothing, which is right for an edit
         * repeating the current status and wrong for "may I cancel this".
         */
        for (const actor of EVERY_ACTOR)
            expect(orderActionsFor(OrderStatus.canceled, actor).cancel).toBe(false);
    });

    it('offers `pay` on a pending order to both actors that reach the HTTP surface', () => {
        /**
         * Paying is a move no request makes: the answer is published so a client can offer the
         * card form, not so it can write the status. `system` owns the move.
         */
        for (const actor of REQUEST_ACTORS)
            expect(orderActionsFor(OrderStatus.pending, actor).pay).toBe(true);
    });

    it('withdraws `pay` once the money has landed or the order is over', () => {
        for (const status of [OrderStatus.paid, OrderStatus.delivered, OrderStatus.canceled])
            expect(orderActionsFor(status, 'admin').pay).toBe(false);
    });
});

describe('canOverrideTo — the admin override, forward only, never onto paid or canceled', () => {
    const OVERRIDABLE_DESTINATIONS = [
        OrderStatus.processing,
        OrderStatus.shipped,
        OrderStatus.delivered
    ];

    it('never allows paid as a destination, from any status', () => {
        for (const from of EVERY_STATUS) expect(canOverrideTo(from, OrderStatus.paid)).toBe(false);
    });

    it('never allows canceled as a destination, from any status', () => {
        for (const from of EVERY_STATUS)
            expect(canOverrideTo(from, OrderStatus.canceled)).toBe(false);
    });

    it('never moves a canceled order anywhere — it has left the fulfillment sequence', () => {
        for (const to of EVERY_STATUS) expect(canOverrideTo(OrderStatus.canceled, to)).toBe(false);
    });

    it('never moves a pending order anywhere — only the offline-payment door leaves pending', () => {
        for (const to of EVERY_STATUS) expect(canOverrideTo(OrderStatus.pending, to)).toBe(false);
    });

    it('allows every forward move within processing/shipped/delivered, from paid onward', () => {
        const overridable = FULFILLMENT_SEQUENCE.filter((status) => status !== OrderStatus.pending);
        for (const from of overridable)
            for (const to of OVERRIDABLE_DESTINATIONS) {
                const fromIndex = overridable.indexOf(from);
                const toIndex = overridable.indexOf(to);
                expect(canOverrideTo(from, to)).toBe(toIndex > fromIndex);
            }
    });

    it('refuses shipped for a digital-only order, and nothing else', () => {
        expect(canOverrideTo(OrderStatus.processing, OrderStatus.shipped, true)).toBe(false);
        expect(canOverrideTo(OrderStatus.paid, OrderStatus.shipped, true)).toBe(false);
        expect(canOverrideTo(OrderStatus.processing, OrderStatus.delivered, true)).toBe(true);
        expect(canOverrideTo(OrderStatus.paid, OrderStatus.processing, true)).toBe(true);
        expect(overridableTargetsFrom(OrderStatus.processing, true)).toEqual([
            OrderStatus.delivered
        ]);
    });

    it('refuses a no-op — an override always moves the order somewhere new', () => {
        for (const status of OVERRIDABLE_DESTINATIONS)
            expect(canOverrideTo(status, status)).toBe(false);
    });
});

describe('paymentSettled — true from `paid` onwards', () => {
    it('is true exactly for the statuses from `paid` on in the fulfillment sequence', () => {
        const fromPaid = new Set(
            FULFILLMENT_SEQUENCE.slice(FULFILLMENT_SEQUENCE.indexOf(OrderStatus.paid))
        );

        for (const status of EVERY_STATUS)
            expect(paymentSettled(status)).toBe(fromPaid.has(status));
    });

    it('holds at every override destination', () => {
        for (const from of EVERY_STATUS)
            for (const to of overridableTargetsFrom(from)) expect(paymentSettled(to)).toBe(true);
    });

    it('is never undone by a move, except a cancel', () => {
        for (const from of EVERY_STATUS.filter(paymentSettled))
            for (const actor of EVERY_ACTOR)
                for (const to of statusesReachableFrom(from, actor))
                    expect(paymentSettled(to) || to === OrderStatus.canceled).toBe(true);
    });

    it('never holds for a status that can still be paid', () => {
        for (const status of EVERY_STATUS)
            expect(isPayable(status) && paymentSettled(status)).toBe(false);
    });
});

describe('overridableTargetsFrom — what an admin override could land on', () => {
    it('only moves forward along the fulfillment sequence, in sequence order', () => {
        for (const from of EVERY_STATUS) {
            const targets = overridableTargetsFrom(from);
            const fromIndex = FULFILLMENT_SEQUENCE.indexOf(from);
            const indices = targets.map((to) => FULFILLMENT_SEQUENCE.indexOf(to));

            expect(indices.every((index) => index > fromIndex)).toBe(true);
            expect(indices).toEqual(indices.toSorted((a, b) => a - b));
        }
    });

    it('is empty outside the sequence', () => {
        expect(overridableTargetsFrom(OrderStatus.canceled)).toEqual([]);
    });

    it('never offers pending, canceled or the order own status', () => {
        for (const from of EVERY_STATUS) {
            const targets = overridableTargetsFrom(from);

            expect(targets).not.toContain(OrderStatus.pending);
            expect(targets).not.toContain(OrderStatus.canceled);
            expect(targets).not.toContain(from);
        }
    });

    it('matches the literal anchors', () => {
        expect(overridableTargetsFrom(OrderStatus.paid)).toEqual([
            OrderStatus.processing,
            OrderStatus.shipped,
            OrderStatus.delivered
        ]);
        expect(overridableTargetsFrom(OrderStatus.processing)).toEqual([
            OrderStatus.shipped,
            OrderStatus.delivered
        ]);
        expect(overridableTargetsFrom(OrderStatus.shipped)).toEqual([OrderStatus.delivered]);
        expect(overridableTargetsFrom(OrderStatus.delivered)).toEqual([]);
        expect(overridableTargetsFrom(OrderStatus.pending)).toEqual([]);
    });
});
