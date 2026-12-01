/**
 * @module
 * The purchase hold's records: the two staff doors, the shop's own atomic doors, the staff list,
 * what the account answer and the data export show while one is in force, and the audit row each
 * write leaves.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { observePort } from '@tests/ports';
import { callerContextAs, testCallerContext } from '@tests/callers';
import * as auditPort from '@infrastructure/observability/audit';
import { enqueueEmail } from '@infrastructure/adapters/mailer';
import type { ResponseReject } from '@infrastructure/http/response';
import { outboxEventModel } from '@kernel/outbox';
import { createUser } from '@modules/users/tests/factories';
import { orderService } from '../../services';
import {
    flagPurchaseHoldReview,
    purchaseHoldCountingSince,
    reapExpiredPurchaseHolds,
    takeAutomaticPurchaseHold
} from '../../services/purchase-hold-records';
import { withTransaction } from '@infrastructure/runtime/database';
import { ordersJobs } from '../../jobs';
import { purchaseHoldRepository } from '../../repository';
import { ordersAuditActions } from '../../audit';
import { createPurchaseHold, type PurchaseHoldOverrides } from '../factories';

// The audit port is replaced, not spied on — see `tests/support/ports.ts`.
jest.mock('@infrastructure/observability/audit', () =>
    jest.requireActual<typeof import('@tests/ports')>('@tests/ports').auditPortMock()
);

// The queue, not the copy.
jest.mock('@infrastructure/adapters/mailer', () => ({
    __esModule: true,
    enqueueEmail: jest.fn()
}));

/** Stands in for the mail queue; the cases assert which mail was enqueued. */
const mockEnqueueEmail = enqueueEmail as jest.MockedFunction<typeof enqueueEmail>;

setupTestDb();

beforeEach(() => {
    mockEnqueueEmail.mockReset();
    // The buyer mail chains a `.catch` on the queue's promise, like the contact form's.
    mockEnqueueEmail.mockResolvedValue(undefined);
});

/** The mails queued to the buyer about a hold. */
const holdMails = () =>
    mockEnqueueEmail.mock.calls.filter(
        ([, template]) => template === 'orders.purchase-hold-placed'
    );

/** The stored record, read past the service. */
const storedRecord = (id: string) => purchaseHoldRepository.findByUserId(id);

/**
 * An account that already has a stored record: a state a door may not make (an ended hold the sweep
 * has not reduced yet, a flag with no hold).
 *
 * @param record - the stored fields
 * @param user - what to pin on the account itself
 */
const createHeldUser = (
    record: PurchaseHoldOverrides,
    user: Parameters<typeof createUser>[0] = {}
) => createUser(user).then((created) => createPurchaseHold(created.id, record).then(() => created));

/** One day in milliseconds. */
const DAY = 24 * 60 * 60 * 1000;

/** The rule behind an automatic hold, as the buyer's mail states it. */
const AUTOMATIC_BASIS = { cancelCount: 3, windowDays: 7 };

/** `days` from now. */
const inDays = (days: number): Date => new Date(Date.now() + days * DAY);

/** The audit rows written so far, as `{ action }` matchers read them. */
const auditedAction = (action: string) => expect.objectContaining({ action });

describe('setPurchaseHold', () => {
    it('stores a manual hold with its note, readable while in force', async () => {
        const buyer = await createUser();
        const until = inDays(3);

        const result = await orderService.setPurchaseHold(
            buyer.id,
            { until, note: '  Please write to us about your recent orders.  ' },
            callerContextAs('moderator', 'staff-1')
        );

        expect(result.success).toBe(true);
        await expect(orderService.purchaseHoldOf(buyer.id)).resolves.toMatchObject({
            until,
            reason: 'staff',
            note: 'Please write to us about your recent orders.'
        });
        const stored = await storedRecord(buyer.id);
        expect(stored?.setBy).toBe('staff-1');
    });

    it('refuses an end date in the past with a 422 naming the field, and stores nothing', async () => {
        const buyer = await createUser();

        const result = await orderService.setPurchaseHold(
            buyer.id,
            { until: inDays(-1) },
            callerContextAs('moderator')
        );

        expect(result.success).toBe(false);
        expect((result as ResponseReject).status).toBe(422);
        expect((result as ResponseReject).errors[0]?.details).toMatchObject({ field: 'until' });
        await expect(orderService.purchaseHoldOf(buyer.id)).resolves.toBeUndefined();
    });

    it('answers 404 for an account that does not exist', async () => {
        const result = await orderService.setPurchaseHold(
            '000000000000000000000000',
            { until: inDays(1) },
            callerContextAs('moderator')
        );

        expect((result as ResponseReject).status).toBe(404);
    });

    it('refuses a staff account to a caller who may not manage it', async () => {
        const target = await createUser({ email: 'mod@owner.test', username: 'mod' }, 'moderator');

        const result = await orderService.setPurchaseHold(
            target.id,
            { until: inDays(1) },
            callerContextAs('support')
        );

        expect((result as ResponseReject).errors[0]?.code).toBe('ROLE_MANAGEMENT_REQUIRED');
        await expect(orderService.purchaseHoldOf(target.id)).resolves.toBeUndefined();
    });

    it('audits the write', async () => {
        const recorded = observePort(auditPort.emitAuditEvent);
        const buyer = await createUser();

        await orderService.setPurchaseHold(
            buyer.id,
            { until: inDays(2) },
            callerContextAs('moderator')
        );

        expect(recorded).toHaveBeenCalledWith(
            auditedAction(ordersAuditActions.ADMIN_ORDER_PURCHASE_HOLD_SET)
        );
    });
});

describe('placing a hold that is already in force', () => {
    it('refuses the identical repeat with 409 and mails, audits and stamps nothing', async () => {
        const buyer = await createUser();
        const until = inDays(3);
        const staff = callerContextAs('moderator');
        await orderService.setPurchaseHold(buyer.id, { until, note: 'Write to us.' }, staff);
        const placed = await storedRecord(buyer.id);
        const recorded = observePort(auditPort.emitAuditEvent);

        const repeat = await orderService.setPurchaseHold(
            buyer.id,
            { until, note: 'Write to us.' },
            staff
        );

        expect(repeat).toMatchObject({
            success: false,
            status: 409,
            errors: [{ code: 'ORDER_PURCHASE_HOLD_ALREADY_SET' }]
        });
        expect(holdMails()).toHaveLength(1);
        expect(recorded).not.toHaveBeenCalled();
        const stored = await storedRecord(buyer.id);
        expect(stored?.setAt).toEqual(placed?.setAt);
    });

    it('replaces the hold, with one more mail, when the note differs', async () => {
        const buyer = await createUser();
        const until = inDays(3);
        const staff = callerContextAs('moderator');
        await orderService.setPurchaseHold(buyer.id, { until, note: 'First.' }, staff);

        const changed = await orderService.setPurchaseHold(
            buyer.id,
            { until, note: 'Second.' },
            staff
        );

        expect(changed.success).toBe(true);
        expect(holdMails()).toHaveLength(2);
        await expect(orderService.purchaseHoldOf(buyer.id)).resolves.toMatchObject({
            note: 'Second.'
        });
    });

    it('does not treat an automatic hold with the same end date as a repeat', async () => {
        const until = inDays(3);
        const buyer = await createHeldUser({
            until,
            reason: 'repeated_cancellations',
            setAt: inDays(-1)
        });
        mockEnqueueEmail.mockClear();

        const placed = await orderService.setPurchaseHold(
            buyer.id,
            { until },
            callerContextAs('moderator')
        );

        expect(placed.success).toBe(true);
        await expect(orderService.purchaseHoldOf(buyer.id)).resolves.toMatchObject({
            reason: 'staff'
        });
        expect(holdMails()).toHaveLength(1);
    });
});

describe('liftPurchaseHold', () => {
    it('ends a hold in force, restarts the count, and audits it', async () => {
        const recorded = observePort(auditPort.emitAuditEvent);
        const buyer = await createUser();
        await orderService.setPurchaseHold(
            buyer.id,
            { until: inDays(5) },
            callerContextAs('moderator')
        );

        const result = await orderService.liftPurchaseHold(buyer.id, callerContextAs('moderator'));

        expect(result.success).toBe(true);
        await expect(orderService.purchaseHoldOf(buyer.id)).resolves.toBeUndefined();
        await expect(purchaseHoldCountingSince(buyer.id)).resolves.toBeInstanceOf(Date);
        expect(recorded).toHaveBeenCalledWith(
            auditedAction(ordersAuditActions.ADMIN_ORDER_PURCHASE_HOLD_LIFTED)
        );
    });

    it('refuses an account with no hold and no review flag, and audits nothing', async () => {
        const recorded = observePort(auditPort.emitAuditEvent);
        const buyer = await createUser();

        const result = await orderService.liftPurchaseHold(buyer.id, callerContextAs('moderator'));

        expect(result).toMatchObject({
            success: false,
            status: 409,
            errors: [{ code: 'ORDER_PURCHASE_HOLD_NOT_SET' }]
        });
        expect(recorded).not.toHaveBeenCalledWith(
            auditedAction(ordersAuditActions.ADMIN_ORDER_PURCHASE_HOLD_LIFTED)
        );
        const stored = await storedRecord(buyer.id);
        expect(stored?.resetAt).toBeUndefined();
    });

    it('audits a lift of a hold that has already ended, as a review with no hold in force', async () => {
        const recorded = observePort(auditPort.emitAuditEvent);
        const buyer = await createHeldUser({
            until: inDays(-1),
            reason: 'repeated_cancellations',
            setAt: inDays(-4),
            flaggedAt: inDays(-4)
        });

        await orderService.liftPurchaseHold(buyer.id, callerContextAs('moderator'));

        expect(recorded).toHaveBeenCalledWith(
            expect.objectContaining({
                action: ordersAuditActions.ADMIN_ORDER_PURCHASE_HOLD_LIFTED,
                metadata: { inForce: false }
            })
        );
    });

    it('audits a lift of a flagged account whose hold the nightly sweep already removed', async () => {
        const recorded = observePort(auditPort.emitAuditEvent);
        const buyer = await createHeldUser({ flaggedAt: inDays(-4) });

        await orderService.liftPurchaseHold(buyer.id, callerContextAs('moderator'));

        expect(recorded).toHaveBeenCalledWith(
            expect.objectContaining({
                action: ordersAuditActions.ADMIN_ORDER_PURCHASE_HOLD_LIFTED,
                metadata: { inForce: false }
            })
        );
    });

    it('says the hold was in force when it was', async () => {
        const recorded = observePort(auditPort.emitAuditEvent);
        const buyer = await createUser();
        await orderService.setPurchaseHold(
            buyer.id,
            { until: inDays(5) },
            callerContextAs('moderator')
        );

        await orderService.liftPurchaseHold(buyer.id, callerContextAs('moderator'));

        expect(recorded).toHaveBeenCalledWith(
            expect.objectContaining({
                action: ordersAuditActions.ADMIN_ORDER_PURCHASE_HOLD_LIFTED,
                metadata: { inForce: true }
            })
        );
    });

    it('clears the review flag, and a repeat is refused with no second row', async () => {
        const recorded = observePort(auditPort.emitAuditEvent);
        const buyer = await createHeldUser({ flaggedAt: inDays(-1) });

        const first = await orderService.liftPurchaseHold(buyer.id, callerContextAs('moderator'));
        const repeat = await orderService.liftPurchaseHold(buyer.id, callerContextAs('moderator'));

        expect(first.success).toBe(true);
        expect(repeat).toMatchObject({ success: false, status: 409 });
        const stored = await storedRecord(buyer.id);
        expect(stored?.flaggedAt).toBeUndefined();
        expect(
            recorded.mock.calls.filter(
                ([event]) => event.action === ordersAuditActions.ADMIN_ORDER_PURCHASE_HOLD_LIFTED
            )
        ).toHaveLength(1);
    });

    it('answers 404 for an account that does not exist', async () => {
        const result = await orderService.liftPurchaseHold(
            '000000000000000000000000',
            callerContextAs('moderator')
        );

        expect((result as ResponseReject).status).toBe(404);
    });
});

/** The names of the outbox rows written so far, oldest first. */
const announced = () =>
    outboxEventModel
        .find({ name: { $in: ['purchase_hold.review_flagged', 'purchase_hold.review_cleared'] } })
        .sort({ _id: 1 })
        .lean()
        .exec()
        .then((rows) => rows.map(({ name }) => name));

describe('the review flag announced', () => {
    it('writes purchase_hold.review_flagged with the flag, once even when two calls race', async () => {
        const buyer = await createUser();

        await Promise.all([
            flagPurchaseHoldReview(buyer.id, testCallerContext),
            flagPurchaseHoldReview(buyer.id, testCallerContext)
        ]);

        expect(await announced()).toEqual(['purchase_hold.review_flagged']);
    });

    it('writes purchase_hold.review_cleared when staff place a hold on, or lift, a flagged account', async () => {
        const placed = await createHeldUser({ flaggedAt: inDays(-1) });
        const lifted = await createHeldUser(
            { flaggedAt: inDays(-1) },
            { email: 'lifted@example.com', username: 'lifted' }
        );

        await orderService.setPurchaseHold(
            placed.id,
            { until: inDays(2) },
            callerContextAs('moderator')
        );
        await orderService.liftPurchaseHold(lifted.id, callerContextAs('moderator'));

        expect(await announced()).toEqual([
            'purchase_hold.review_cleared',
            'purchase_hold.review_cleared'
        ]);
    });

    it('announces nothing when the account carried no flag', async () => {
        const buyer = await createUser();

        await orderService.setPurchaseHold(
            buyer.id,
            { until: inDays(2) },
            callerContextAs('moderator')
        );
        await orderService.liftPurchaseHold(buyer.id, callerContextAs('moderator'));

        expect(await announced()).toEqual([]);
    });
});

describe('the review flag', () => {
    it('is cleared by placing a hold: acting on the account is the review', async () => {
        const buyer = await createHeldUser({ flaggedAt: inDays(-1) });

        await orderService.setPurchaseHold(
            buyer.id,
            { until: inDays(2) },
            callerContextAs('moderator')
        );

        const stored = await storedRecord(buyer.id);
        expect(stored?.flaggedAt).toBeUndefined();
    });

    it('is set by flagPurchaseHoldReview with no hold, and audited as the system', async () => {
        const recorded = observePort(auditPort.emitAuditEvent);
        const buyer = await createUser();

        const flagged = await flagPurchaseHoldReview(buyer.id, testCallerContext);

        expect(flagged).toBe(true);
        await expect(orderService.purchaseHoldOf(buyer.id)).resolves.toBeUndefined();
        const stored = await storedRecord(buyer.id);
        expect(stored?.flaggedAt).toBeInstanceOf(Date);
        expect(recorded).toHaveBeenCalledWith(
            auditedAction(ordersAuditActions.SYSTEM_ORDER_PURCHASE_HOLD_FLAGGED)
        );
    });

    it('is set once: an account already flagged is left as it is and writes no second row', async () => {
        const recorded = observePort(auditPort.emitAuditEvent);
        const flaggedAt = inDays(-2);
        const buyer = await createHeldUser({ flaggedAt: flaggedAt });

        const flagged = await flagPurchaseHoldReview(buyer.id, testCallerContext);

        expect(flagged).toBe(false);
        const stored = await storedRecord(buyer.id);
        expect(stored?.flaggedAt?.getTime()).toBe(flaggedAt.getTime());
        expect(recorded).not.toHaveBeenCalledWith(
            auditedAction(ordersAuditActions.SYSTEM_ORDER_PURCHASE_HOLD_FLAGGED)
        );
    });

    it('lets exactly one of two racing calls win', async () => {
        const buyer = await createUser();

        const results = await Promise.all([
            flagPurchaseHoldReview(buyer.id, testCallerContext),
            flagPurchaseHoldReview(buyer.id, testCallerContext)
        ]);

        expect(results.filter(Boolean)).toHaveLength(1);
    });

    it('is set when an automatic hold is taken, stamped with the hold’s own setAt', async () => {
        const buyer = await createUser();

        await takeAutomaticPurchaseHold(buyer.id, inDays(1), testCallerContext, AUTOMATIC_BASIS);

        const stored = await storedRecord(buyer.id);
        // A Date guard first: two `undefined`s would compare equal below.
        expect(stored?.setAt).toBeInstanceOf(Date);
        expect(stored?.flaggedAt?.getTime()).toBe(stored?.setAt?.getTime());
    });

    it('outlives the hold: the nightly sweep removes the hold and keeps the flag', async () => {
        const buyer = await createHeldUser({
            until: inDays(-1),
            reason: 'repeated_cancellations',
            setAt: inDays(-4),
            flaggedAt: inDays(-4)
        });

        await reapExpiredPurchaseHolds();

        const stored = await storedRecord(buyer.id);
        expect(stored?.until).toBeUndefined();
        expect(stored?.flaggedAt).toBeInstanceOf(Date);
    });

    it('shows on the staff list row and in the account’s own export, and is left off its account answer', async () => {
        const buyer = await createHeldUser({ flaggedAt: inDays(-1) });
        const stored = await storedRecord(buyer.id);

        const { items } = await orderService.listPurchaseHolds({});

        expect(items).toEqual([
            expect.objectContaining({
                userId: buyer.id,
                flaggedAt: stored?.flaggedAt?.toISOString()
            })
        ]);
        await expect(orderService.collectPurchaseHold(buyer.id)).resolves.toEqual({
            flaggedAt: stored?.flaggedAt?.toISOString()
        });
        await expect(orderService.heldAccountView(buyer.id)).resolves.not.toHaveProperty(
            'flaggedAt'
        );
    });
});

describe('takeAutomaticPurchaseHold', () => {
    it('takes a hold on an account that has none, and audits it as the system', async () => {
        const recorded = observePort(auditPort.emitAuditEvent);
        const buyer = await createUser();
        const until = inDays(4);

        const taken = await takeAutomaticPurchaseHold(
            buyer.id,
            until,
            testCallerContext,
            AUTOMATIC_BASIS
        );

        expect(taken).toBe(true);
        await expect(orderService.purchaseHoldOf(buyer.id)).resolves.toMatchObject({
            until,
            reason: 'repeated_cancellations'
        });
        expect(recorded).toHaveBeenCalledWith(
            auditedAction(ordersAuditActions.SYSTEM_ORDER_PURCHASE_HOLD_SET)
        );
    });

    it('lets exactly one of two racing calls win', async () => {
        const buyer = await createUser();

        const outcomes = await Promise.all([
            takeAutomaticPurchaseHold(buyer.id, inDays(2), testCallerContext, AUTOMATIC_BASIS),
            takeAutomaticPurchaseHold(buyer.id, inDays(3), testCallerContext, AUTOMATIC_BASIS)
        ]);

        expect(outcomes.filter(Boolean)).toHaveLength(1);
    });

    it('does not replace a manual hold still in force', async () => {
        const buyer = await createUser();
        await orderService.setPurchaseHold(
            buyer.id,
            { until: inDays(10), note: 'staff review' },
            callerContextAs('moderator')
        );

        const taken = await takeAutomaticPurchaseHold(
            buyer.id,
            inDays(1),
            testCallerContext,
            AUTOMATIC_BASIS
        );

        expect(taken).toBe(false);
        await expect(orderService.purchaseHoldOf(buyer.id)).resolves.toMatchObject({
            reason: 'staff',
            note: 'staff review'
        });
        /**
         * The conditional write lost, so it must not have flagged the account either (placing a
         * manual hold clears the flag first, so none is left over).
         */
        const stored = await storedRecord(buyer.id);
        expect(stored?.flaggedAt).toBeUndefined();
    });

    it('takes a new hold once the earlier one has ended', async () => {
        const buyer = await createHeldUser({
            until: inDays(-1),
            reason: 'repeated_cancellations',
            setAt: inDays(-8)
        });

        const taken = await takeAutomaticPurchaseHold(
            buyer.id,
            inDays(2),
            testCallerContext,
            AUTOMATIC_BASIS
        );

        expect(taken).toBe(true);
    });
});

describe('what the account answer shows', () => {
    it('shows a hold in force to the buyer without who set it', async () => {
        const buyer = await createUser();
        await orderService.setPurchaseHold(
            buyer.id,
            { until: inDays(2), note: 'Please contact us.' },
            callerContextAs('moderator', 'staff-9')
        );

        const view = await orderService.heldAccountView(buyer.id);

        expect(view.purchaseHold).toMatchObject({ reason: 'staff', note: 'Please contact us.' });
        expect(JSON.stringify(view)).not.toContain('staff-9');
    });

    it('leaves out a hold that has ended', async () => {
        const buyer = await createHeldUser({
            until: inDays(-1),
            reason: 'staff',
            setAt: inDays(-3)
        });

        await expect(orderService.heldAccountView(buyer.id)).resolves.toEqual({});
    });

    it('adds nothing for an account with no record', async () => {
        const buyer = await createUser();

        await expect(orderService.heldAccountView(buyer.id)).resolves.toEqual({});
    });
});

describe('the buyer mail when a hold is placed', () => {
    it('mails the buyer a staff hold: until when, the note, a way to ask a person, the right to object', async () => {
        const buyer = await createUser({ email: 'held@owner.test', username: 'held' });
        const until = inDays(3);

        await orderService.setPurchaseHold(
            buyer.id,
            { until, note: 'Please write to us about your recent orders.' },
            callerContextAs('moderator')
        );

        expect(holdMails()).toHaveLength(1);
        const [recipient, , data] = holdMails()[0];
        expect(recipient).toMatchObject({ to: 'held@owner.test' });
        expect(data).toMatchObject({
            note: 'Please write to us about your recent orders.',
            reason: expect.stringContaining('member of our team'),
            contactUrl: expect.stringContaining('contact?category=account'),
            privacyUrl: expect.stringContaining('/privacy')
        });
        // The right to object is its own paragraph, apart from the reason.
        expect(data).toMatchObject({ objection: expect.stringContaining('Article 21') });
        expect(JSON.stringify(data)).not.toContain('moderator');
    });

    it('mails an automatic hold with the rule that caused it, in the buyer’s language', async () => {
        const buyer = await createUser({ email: 'it@owner.test', username: 'it', locale: 'it' });

        await takeAutomaticPurchaseHold(buyer.id, inDays(4), testCallerContext, AUTOMATIC_BASIS);

        expect(holdMails()).toHaveLength(1);
        const data = holdMails()[0][2];
        expect(data).toMatchObject({
            locale: 'it',
            reason: expect.stringContaining('3 tuoi ordini'),
            summary: expect.stringMatching(/fino al .*UTC/),
            note: ''
        });
        expect((data as { contactUrl: string }).contactUrl).toContain('/it/');
    });

    it('mails once when two automatic calls race to the limit', async () => {
        const buyer = await createUser();

        await Promise.all([
            takeAutomaticPurchaseHold(buyer.id, inDays(2), testCallerContext, AUTOMATIC_BASIS),
            takeAutomaticPurchaseHold(buyer.id, inDays(3), testCallerContext, AUTOMATIC_BASIS)
        ]);

        expect(holdMails()).toHaveLength(1);
    });

    it('never undoes the hold when the mail cannot be queued', async () => {
        mockEnqueueEmail.mockRejectedValue(new Error('smtp down'));
        const buyer = await createUser();

        const result = await orderService.setPurchaseHold(
            buyer.id,
            { until: inDays(2) },
            callerContextAs('moderator')
        );

        expect(result.success).toBe(true);
        await expect(orderService.purchaseHoldOf(buyer.id)).resolves.toMatchObject({
            reason: 'staff'
        });
    });

    it('sends nothing for a refused hold, a lift, or an automatic call that lost the race', async () => {
        const buyer = await createUser();
        await orderService.setPurchaseHold(
            buyer.id,
            { until: inDays(-1) },
            callerContextAs('moderator')
        );
        await orderService.liftPurchaseHold(buyer.id, callerContextAs('moderator'));
        await orderService.setPurchaseHold(
            buyer.id,
            { until: inDays(5) },
            callerContextAs('moderator')
        );
        mockEnqueueEmail.mockClear();

        const taken = await takeAutomaticPurchaseHold(
            buyer.id,
            inDays(1),
            testCallerContext,
            AUTOMATIC_BASIS
        );

        expect(taken).toBe(false);
        expect(holdMails()).toHaveLength(0);
    });
});

describe('what the data export carries', () => {
    it('carries a hold in force, without the staff member who set it', async () => {
        const buyer = await createUser();
        await orderService.setPurchaseHold(
            buyer.id,
            { until: inDays(2), note: 'Please contact us.' },
            callerContextAs('moderator', 'staff-9')
        );

        const section = await orderService.collectPurchaseHold(buyer.id);

        expect(section?.hold).toMatchObject({ reason: 'staff', note: 'Please contact us.' });
        expect(JSON.stringify(section)).not.toContain('staff-9');
    });

    it('carries an empty section for an expired hold with no flag, and only the flag for a flag with no hold', async () => {
        const ended = await createHeldUser({
            until: inDays(-1),
            reason: 'staff',
            setBy: 'staff-9',
            setAt: inDays(-3)
        });
        const flagged = await createHeldUser(
            { flaggedAt: inDays(-1) },
            { email: 'flag@owner.test', username: 'flag' }
        );

        await expect(orderService.collectPurchaseHold(ended.id)).resolves.toEqual({});
        await expect(orderService.collectPurchaseHold(flagged.id)).resolves.toEqual({
            flaggedAt: expect.any(String)
        });
    });

    it('keeps who set a hold in the stored record, for the audit trail', async () => {
        const buyer = await createUser();
        await orderService.setPurchaseHold(
            buyer.id,
            { until: inDays(2) },
            callerContextAs('moderator', 'staff-9')
        );

        const stored = await storedRecord(buyer.id);

        expect(stored?.setBy).toBe('staff-9');
    });
});

describe('reapExpiredPurchaseHolds', () => {
    it('reduces an expired hold to the date that restarts the count, dropping the rest', async () => {
        const setAt = inDays(-8);
        const buyer = await createHeldUser({
            until: inDays(-1),
            reason: 'staff',
            note: 'Please contact us.',
            setBy: 'staff-9',
            setAt
        });

        await expect(reapExpiredPurchaseHolds()).resolves.toBe(1);

        const stored = await storedRecord(buyer.id);
        expect(stored?.until).toBeUndefined();
        expect(stored?.resetAt).toEqual(setAt);
    });

    it('leaves a hold in force untouched', async () => {
        const buyer = await createUser();
        await orderService.setPurchaseHold(
            buyer.id,
            { until: inDays(2), note: 'Still in force.' },
            callerContextAs('moderator', 'staff-9')
        );

        await expect(reapExpiredPurchaseHolds()).resolves.toBe(0);

        const stored = await storedRecord(buyer.id);
        expect(stored).toMatchObject({ note: 'Still in force.', setBy: 'staff-9' });
    });

    it('keeps the account’s own mark when it is later than the hold’s', async () => {
        const liftedAt = inDays(-2);
        const buyer = await createHeldUser({
            until: inDays(-1),
            reason: 'staff',
            setAt: inDays(-8),
            resetAt: liftedAt
        });

        await reapExpiredPurchaseHolds();

        const stored = await storedRecord(buyer.id);
        expect(stored?.resetAt).toEqual(liftedAt);
    });

    it('does not make the count start over: cancellations before the hold stay answered', async () => {
        const setAt = inDays(-8);
        const buyer = await createHeldUser({
            until: inDays(-1),
            reason: 'repeated_cancellations',
            setAt
        });
        const before = await purchaseHoldCountingSince(buyer.id);

        await reapExpiredPurchaseHolds();

        await expect(purchaseHoldCountingSince(buyer.id)).resolves.toEqual(before);
        await expect(purchaseHoldCountingSince(buyer.id)).resolves.toEqual(setAt);
    });

    it('is safe to repeat', async () => {
        await createHeldUser({ until: inDays(-1), reason: 'staff', setAt: inDays(-3) });

        await expect(reapExpiredPurchaseHolds()).resolves.toBe(1);
        await expect(reapExpiredPurchaseHolds()).resolves.toBe(0);
    });
});

/** The emails of the rows a query lists, in a stable order. */
const listed = (query: Parameters<typeof orderService.listPurchaseHolds>[0]) =>
    orderService
        .listPurchaseHolds(query)
        .then(({ items }) => items.map((row) => row.email).toSorted());

describe('the staff list', () => {
    it('lists only the accounts under a hold right now when held is asked', async () => {
        const held = await createUser({ email: 'held@owner.test', username: 'held' });
        await createUser({ email: 'free@owner.test', username: 'free' });
        await createHeldUser(
            { until: inDays(-1), reason: 'staff', setAt: inDays(-3) },
            { email: 'ended@owner.test', username: 'ended' }
        );
        await orderService.setPurchaseHold(
            held.id,
            { until: inDays(2) },
            callerContextAs('moderator')
        );

        await expect(listed({ held: true })).resolves.toEqual(['held@owner.test']);
    });

    it('lists the flagged accounts whether or not a hold is still running when review is asked', async () => {
        await createHeldUser(
            { flaggedAt: inDays(-1) },
            { email: 'flag-only@owner.test', username: 'flagonly' }
        );
        await createHeldUser(
            {
                until: inDays(1),
                reason: 'repeated_cancellations',
                setAt: inDays(-1),
                flaggedAt: inDays(-1)
            },
            { email: 'flag-held@owner.test', username: 'flagheld' }
        );
        await createUser({ email: 'plain@owner.test', username: 'plain' });

        await expect(listed({ review: true })).resolves.toEqual([
            'flag-held@owner.test',
            'flag-only@owner.test'
        ]);
    });

    it('combines the two filters: flagged AND held right now', async () => {
        await createHeldUser(
            { flaggedAt: inDays(-1) },
            { email: 'flag-only@owner.test', username: 'flagonly' }
        );
        await createHeldUser(
            {
                until: inDays(1),
                reason: 'repeated_cancellations',
                setAt: inDays(-1),
                flaggedAt: inDays(-1)
            },
            { email: 'flag-held@owner.test', username: 'flagheld' }
        );

        await expect(listed({ held: true, review: true })).resolves.toEqual([
            'flag-held@owner.test'
        ]);
    });

    it('lists no account that has only the count’s restart mark, and pages what it lists', async () => {
        await createHeldUser(
            { resetAt: inDays(-1) },
            { email: 'mark@owner.test', username: 'mark' }
        );
        await createHeldUser(
            { flaggedAt: inDays(-1) },
            { email: 'flag-a@owner.test', username: 'flaga' }
        );
        await createHeldUser(
            { flaggedAt: inDays(-2) },
            { email: 'flag-b@owner.test', username: 'flagb' }
        );

        const page = await orderService.listPurchaseHolds({ page: 1, pageSize: 1 });

        expect(page.items).toHaveLength(1);
        expect(page.meta).toMatchObject({ totalItems: 2, totalPages: 2 });
    });

    it('names each account and never who placed a hold', async () => {
        const buyer = await createUser({ email: 'named@owner.test', username: 'named' });
        await orderService.setPurchaseHold(
            buyer.id,
            { until: inDays(2) },
            callerContextAs('moderator', 'staff-9')
        );

        const { items } = await orderService.listPurchaseHolds({});

        expect(items).toEqual([
            expect.objectContaining({
                userId: buyer.id,
                email: 'named@owner.test',
                username: 'named',
                hold: expect.objectContaining({ reason: 'staff' })
            })
        ]);
        expect(JSON.stringify(items)).not.toContain('staff-9');
    });
});

describe('liftPurchaseHold on a staff account', () => {
    it('refuses a caller who may not manage it, and keeps the hold', async () => {
        const target = await createUser({ email: 'mod@owner.test', username: 'mod' }, 'moderator');
        await createPurchaseHold(target.id, {
            until: inDays(2),
            reason: 'staff',
            setAt: inDays(-1)
        });

        const result = await orderService.liftPurchaseHold(target.id, callerContextAs('support'));

        expect((result as ResponseReject).errors[0]?.code).toBe('ROLE_MANAGEMENT_REQUIRED');
        await expect(orderService.purchaseHoldOf(target.id)).resolves.toMatchObject({
            reason: 'staff'
        });
    });
});

describe('erasing an account', () => {
    it('deletes its own record: the pause, the flag and the count’s mark', async () => {
        const buyer = await createHeldUser({
            until: inDays(2),
            reason: 'staff',
            setAt: inDays(-1),
            flaggedAt: inDays(-3),
            resetAt: inDays(-5)
        });

        await withTransaction((session) => orderService.erasePurchaseHold(buyer.id, session));

        await expect(storedRecord(buyer.id)).resolves.toBeNull();
    });

    it('keeps a hold the erased staff member placed, without their name', async () => {
        const staff = await createUser({ email: 'staff@owner.test', username: 'staff' });
        const buyer = await createHeldUser({
            until: inDays(2),
            reason: 'staff',
            setBy: staff.id,
            setAt: inDays(-1)
        });

        await withTransaction((session) => orderService.erasePurchaseHold(staff.id, session));

        const kept = await storedRecord(buyer.id);
        expect(kept?.reason).toBe('staff');
        expect(kept?.setBy).toBeUndefined();
    });
});

describe('the reap:purchase-holds job', () => {
    it('reduces expired holds when run through its declaration, and reports how many', async () => {
        await createHeldUser({ until: inDays(-1), reason: 'staff', setAt: inDays(-3) });
        const job = ordersJobs.find(({ name }) => name === 'reap:purchase-holds');

        expect(job).toBeDefined();
        await expect(job?.run()).resolves.toEqual({ reduced: 1 });
    });
});

/** `id` in capitals: the same account to Mongo, a different string to every comparison after it. */
const typedInCapitals = (id: string): string => {
    const typed = id.toUpperCase();
    // A letterless id would pass untouched and prove nothing.
    expect(typed).not.toBe(id);
    return typed;
};

describe('an account id typed in capitals', () => {
    it('refuses a moderator a hold on another moderator, and keeps the record as it was', async () => {
        const target = await createUser({ email: 'mod@owner.test', username: 'mod' }, 'moderator');
        await createPurchaseHold(target.id, {
            until: inDays(5),
            reason: 'staff',
            setAt: inDays(-1)
        });
        const before = await storedRecord(target.id);

        const placed = await orderService.setPurchaseHold(
            typedInCapitals(target.id),
            { until: inDays(9) },
            callerContextAs('moderator', 'staff-1')
        );
        const lifted = await orderService.liftPurchaseHold(
            typedInCapitals(target.id),
            callerContextAs('moderator', 'staff-1')
        );

        expect(
            [placed, lifted].map((result) => (result as ResponseReject).errors[0]?.code)
        ).toEqual(['ROLE_MANAGEMENT_REQUIRED', 'ROLE_MANAGEMENT_REQUIRED']);
        expect(await storedRecord(target.id)).toEqual(before);
    });

    it('announces and audits a flagged buyer under the stored id', async () => {
        const recorded = observePort(auditPort.emitAuditEvent);
        const placed = await createHeldUser({ flaggedAt: inDays(-1) });
        const lifted = await createHeldUser(
            { flaggedAt: inDays(-1) },
            { email: 'lifted@example.com', username: 'lifted' }
        );

        await orderService.setPurchaseHold(
            typedInCapitals(placed.id),
            { until: inDays(2) },
            callerContextAs('moderator')
        );
        await orderService.liftPurchaseHold(
            typedInCapitals(lifted.id),
            callerContextAs('moderator')
        );

        const rows = await outboxEventModel
            .find({ name: 'purchase_hold.review_cleared' })
            .sort({ _id: 1 })
            .lean()
            .exec();
        expect(
            rows.map((row) => [row.aggregateId, (row.payload as { userId: string }).userId])
        ).toEqual([
            [placed.id, placed.id],
            [lifted.id, lifted.id]
        ]);
        expect(recorded).toHaveBeenCalledWith(
            expect.objectContaining({
                action: ordersAuditActions.ADMIN_ORDER_PURCHASE_HOLD_SET,
                targetId: placed.id
            })
        );
        expect(recorded).toHaveBeenCalledWith(
            expect.objectContaining({
                action: ordersAuditActions.ADMIN_ORDER_PURCHASE_HOLD_LIFTED,
                targetId: lifted.id
            })
        );
    });
});
