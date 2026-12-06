/**
 * @module
 * The payment lifecycle — which status each write funnelling through `services/settlement.ts`'s
 * `settlePayment` may run FROM. Every read here backs a conditional write
 * (`repository.ts`'s `updateStatusIfIn`/`upsertConfirmable`), so membership in one of these sets
 * IS the guard, not a comment beside it.
 *
 * Only "may I still move this payment" is asked here, never "to what": `settlePayment` decides
 * where each transition lands. Each set is an ARRAY so it serves as the `$in` of the conditional
 * write as well as a membership test.
 *
 * @see docs/modules/orders-status-and-timeline.md#placement-and-permission
 */

import { addMoney, subtractMoney, toMinorUnits, type Money } from '@domain-primitives/money';
import { RefundFailureReason, RefundStatus, type PaymentStatus, type RefundDueRule } from '@types';
import {
    hasOpenChargeback,
    hasOpenDispute,
    lostToChargebacks,
    type DisputablePayment
} from './disputes';
import { DAY_MS, MINUTE_MS } from '@domain-primitives/time';

/**
 * The statuses `confirmPayment` may run from — a fresh intent, or one the provider previously
 * declined. `requires_action`/`processing` are absent: a payment already in flight at the
 * provider is resolved by re-reading it (`syncPayment`), never by attaching a second method to
 * it.
 */
export const CONFIRMABLE_PAYMENT_STATUSES: readonly PaymentStatus[] = [
    'requires_confirmation',
    'declined'
];

/**
 * The statuses of a payment in flight at the provider: the browser has a challenge to answer
 * (`requires_action`) or the provider has not decided yet (`processing`). The next step is `sync`.
 */
export const IN_FLIGHT_PAYMENT_STATUSES: readonly PaymentStatus[] = [
    'requires_action',
    'processing'
];

/**
 * The statuses a settlement (confirm, sync, or the provider's webhook) may move a payment away
 * from — every non-terminal one. `succeeded` and `canceled` are absent, which is what makes
 * `settlePayment` at-most-once: a webhook retried after `succeeded` has landed finds nothing left
 * to move, and a late `processing` or `declined` report cannot reopen a canceled intent.
 */
export const SETTLEABLE_PAYMENT_STATUSES: readonly PaymentStatus[] = [
    'requires_confirmation',
    'requires_action',
    'processing',
    'declined'
];

/**
 * The statuses the SUCCESS write may run from: the settleable ones plus `canceled`. Money that
 * lands on a canceled intent is real, so it is recorded and (the order being gone) returned in
 * the same transaction. Only the success write, the amount-mismatch write and the provider
 * re-read's gate use this; every other write stays on {@link SETTLEABLE_PAYMENT_STATUSES}.
 */
export const SUCCESS_SETTLEABLE_PAYMENT_STATUSES: readonly PaymentStatus[] = [
    ...SETTLEABLE_PAYMENT_STATUSES,
    'canceled'
];

/**
 * The statuses the retention reaper may delete: attempts that never became money. An allow-list,
 * so a money status added later is never deleted by default.
 */
export const REAPABLE_PAYMENT_STATUSES: readonly PaymentStatus[] = [
    ...SETTLEABLE_PAYMENT_STATUSES,
    'canceled'
];

/** The `provider` of a payment an operator recorded by hand: no PSP is behind it. */
export const MANUAL_PROVIDER = 'manual';

/**
 * Whether a payment was recorded by hand. Such money has no provider to report figures, to refund
 * through or to close an intent at: the amount is the order's own, and returning it is an
 * operator's act.
 * @param payment - anything carrying the payment's `provider`
 */
export const isHandRecorded = (payment: { provider: string }): boolean =>
    payment.provider === MANUAL_PROVIDER;

/**
 * Whether a payment is a bank transfer still waiting for its money: hand-recorded, `requires_action`
 * and carrying its reference. A buyer may still take it over with a card, so it counts as payable.
 * @param payment - anything carrying the payment's `provider`, `status` and `transferReference`
 */
export const isOpenTransfer = (payment: {
    provider: string;
    status: PaymentStatus;
    transferReference?: string;
}): boolean =>
    isHandRecorded(payment) &&
    payment.status === 'requires_action' &&
    payment.transferReference !== undefined;

/**
 * Whether money arriving now is a late transfer: the cancel closed the order's transfer payment
 * (`canceled`, reference kept) and the order can no longer be paid. The money is recorded onto
 * that payment and owed straight back. The domain may not import `orders`, so the caller passes
 * `orders`' own `isPayable` answer.
 * @param payment - anything carrying the payment's `status` and `transferReference`
 * @param orderPayable - `isPayable(order.status)`, asked of `@modules/orders`
 */
export const isLateTransfer = (
    payment: { status: PaymentStatus; transferReference?: string },
    orderPayable: boolean
): boolean =>
    payment.status === 'canceled' && payment.transferReference !== undefined && !orderPayable;

/** The only status money can come back from: it has to have arrived first. */
export const REFUNDABLE_PAYMENT_STATUS: PaymentStatus = 'succeeded';

/** The slice of a payment the refund-eligibility rules read. */
export interface RefundEligibleFacts extends DisputablePayment {
    status: PaymentStatus;
    amount: string;
    currency: string;
    amountRefunded: string;
}

/**
 * What is still refundable on a payment, in minor units: what was paid minus what has been asked
 * back (pending counts — see `PaymentDocument.amountRefunded`) minus what lost chargebacks took,
 * since the shop cannot return money the bank kept.
 * @param payment - the payment's money fields and disputes
 */
export const remainingOf = (payment: RefundEligibleFacts): Money =>
    subtractMoney(
        subtractMoney(
            toMinorUnits(payment.amount, payment.currency),
            toMinorUnits(payment.amountRefunded, payment.currency)
        ),
        lostToChargebacks(payment, payment.currency)
    );

/**
 * Why money cannot be returned on this payment now, or `undefined` when it can. The one rule
 * behind both the `PaymentActions.refund` flag and the refund door, so the button and the door
 * cannot drift. The first reason wins, in the order the door answers:
 * - `disputed`: a chargeback is open, the bank took the money back already, and refunding it too
 *   pays it twice;
 * - `not_settled`: the money has not arrived (the status is not {@link REFUNDABLE_PAYMENT_STATUS});
 * - `nothing_left`: it arrived and all of it is spoken for. A refund still open counts against
 *   what is left, so a second partial refund beside an open one is allowed.
 * @param payment - the payment's status, money fields and disputes
 */
export const refundRefusalOf = (
    payment: RefundEligibleFacts
): 'disputed' | 'not_settled' | 'nothing_left' | undefined => {
    if (hasOpenChargeback(payment)) return 'disputed';
    if (payment.status !== REFUNDABLE_PAYMENT_STATUS) return 'not_settled';
    if (remainingOf(payment) <= 0) return 'nothing_left';
    return undefined;
};

/**
 * The refund statuses that are still open: `pending` while the provider is being asked, `failed`
 * because the sweep retries it with the same key. `succeeded` is absent — that is what lets a
 * settle or a fail write land only once.
 */
export const OPEN_REFUND_STATUSES: readonly RefundStatus[] = [
    RefundStatus.pending,
    RefundStatus.failed
];

/**
 * Whether a refund record is still open: asked or being asked (`pending`), or refused and left for
 * the sweep or an operator (`failed`). A staff-canceled record is `failed` too but closed for good:
 * it is never sent, never settled and holds no money.
 *
 * @param refund - the refund record
 */
export const isOpenRefund = (refund: {
    status: RefundStatus;
    failureReason?: RefundFailureReason;
}): boolean =>
    OPEN_REFUND_STATUSES.includes(refund.status) &&
    refund.failureReason !== RefundFailureReason.canceled;

/**
 * Refusals that end the retrying: the provider (or the lack of one) gave a definite answer about
 * THIS refund, and asking again will not change it. They show on the attention list at once and
 * are never sent again; the shop pays back another way.
 */
export const FINAL_REFUND_FAILURES: readonly RefundFailureReason[] = [
    RefundFailureReason.declined,
    RefundFailureReason.expired_or_canceled_card,
    RefundFailureReason.lost_or_stolen_card,
    RefundFailureReason.provider_removed,
    // A chargeback: the bank took the money back. Final; offered for hand settlement (or a void) once no dispute is open.
    RefundFailureReason.disputed
];

/**
 * Refusals that say nothing about THIS refund: the provider did not answer, or the adapter could
 * not classify the answer. The refund may have gone through, so the money is never assumed unmoved.
 */
export const UNCLEAR_REFUND_FAILURES: readonly RefundFailureReason[] = [
    RefundFailureReason.provider_unavailable,
    RefundFailureReason.unknown
];

/**
 * Whether a refusal ends the retrying (see {@link FINAL_REFUND_FAILURES}).
 * @param reason - the closed code for the refusal
 */
export const isFinalFailure = (reason: RefundFailureReason): boolean =>
    FINAL_REFUND_FAILURES.includes(reason);

/**
 * Refusals after which the money provably did not move, so an operator may report it returned by
 * hand. Not the same set as {@link FINAL_REFUND_FAILURES}: `insufficient_funds` is still retried
 * (the shop may top up its provider balance) yet nothing went out. The unclear `provider_unavailable`
 * and `unknown` are absent on purpose: the refund may have gone through.
 */
export const MONEY_DID_NOT_MOVE_FAILURES: readonly RefundFailureReason[] = [
    ...FINAL_REFUND_FAILURES.filter((reason) => reason !== RefundFailureReason.disputed),
    RefundFailureReason.insufficient_funds
];

/**
 * Whether the buyer is owed this money another way and has to be asked how: the record is still
 * open and either the provider took it back, or it was refused for good. A refusal that says
 * nothing about the buyer's card (the shop's own balance, no answer yet) and a chargeback (the bank
 * already returned the money) do not count.
 *
 * @param refund - the refund record
 */
export const owesBuyerAnotherWay = (refund: {
    status: RefundStatus;
    failureReason?: RefundFailureReason | undefined;
    reversedAt?: Date | undefined;
}): boolean =>
    isOpenRefund(refund) &&
    refund.failureReason !== RefundFailureReason.disputed &&
    (isReversed(refund) ||
        (refund.failureReason !== undefined &&
            FINAL_REFUND_FAILURES.includes(refund.failureReason)));

/** The slice of a refund record the rules below read. */
export interface RefundFacts {
    /** The record's id, to tell it from its siblings. */
    _id?: { toString: () => string };
    status: RefundStatus;
    amount: string;
    currency: string;
    failureReason?: RefundFailureReason | undefined;
    /** Set once when the provider reported the refund failed, settled or not; never cleared. */
    reversedAt?: Date | undefined;
    /** Set with `reversedAt` when the refund HAD settled first (a bounce), absent on a refusal. */
    reversedAfterSettling?: true | undefined;
    /** The provider's id for the refund: present once the provider has accepted it. */
    providerRefundRef?: string | undefined;
}

/** The slice of a payment the refund rules read. */
export interface RefundablePayment extends DisputablePayment {
    provider: string;
    amount: string;
    currency: string;
    refunds: readonly RefundFacts[];
}

/**
 * Whether the provider has reported this refund failed (a bank sent a settled one back, or the
 * provider refused an open one): it is owed another way and never sent again.
 * @param refund - the refund record
 */
export const isReversed = (refund: { reversedAt?: Date | undefined }): boolean =>
    refund.reversedAt !== undefined;

/**
 * Whether two facts name the same record: the same object, or the same id.
 * @param a - one record
 * @param b - the other
 */
const sameRecord = (a: RefundFacts, b: RefundFacts): boolean =>
    a === b || (a._id !== undefined && b._id !== undefined && String(a._id) === String(b._id));

/**
 * Whether this record's money has moved: it settled (at the provider, or by hand — a cash record
 * counts too), or it holds a provider refund id. A
 * record whose last refusal was unclear is NOT counted: if it had gone through, the provider's list
 * would carry it under our record id and it would have settled. A reversed record is the opposite:
 * the money came back.
 * @param refund - the refund record
 */
const mayHaveMoved = (refund: RefundFacts): boolean =>
    !isReversed(refund) &&
    (refund.status === RefundStatus.succeeded || refund.providerRefundRef !== undefined);

/**
 * By how much (minor units) an unsent open refund overshoots what can still go back, counting every
 * record whose money moved (settled or in flight, however it was paid).
 * @param payment - the payment the refund sits on
 * @param refund - the refund record
 */
export const exceedsBy = (payment: RefundablePayment, refund: RefundFacts): Money =>
    subtractMoney(
        addMoney(
            ...payment.refunds
                .filter((other) => !sameRecord(other, refund) && mayHaveMoved(other))
                .map((other) => toMinorUnits(other.amount, other.currency)),
            toMinorUnits(refund.amount, refund.currency)
        ),
        toMinorUnits(payment.amount, payment.currency)
    );

/**
 * Whether an open refund the application never sent no longer fits: what has already moved
 * (settled by the provider or by hand, in flight, an outside refund imported included) plus this
 * record is more than was paid. Such a record is held unsent: the provider would refuse it, and staff decide.
 *
 * @param payment - the payment the refund sits on
 * @param refund - the refund record, by identity within `payment.refunds`
 */
export const exceedsRemaining = (payment: RefundablePayment, refund: RefundFacts): boolean =>
    isOpenRefund(refund) && !mayHaveMoved(refund) && exceedsBy(payment, refund) > 0;

/**
 * Whether an operator may report this refund's money returned outside the application. A hand-paid
 * refund: any `pending` one (nobody else can say the cash went back). A card refund: one the
 * provider refused in a way that proves the money did not move, one it took back after settling it
 * (the bank sent it back), or one held unsent because it no longer fits the payment. Never an
 * unclear failure, because a settle on it could pay the buyer twice. A refund refused as `disputed`
 * only once no dispute on the payment is open: what the bank did with the money is then decided,
 * and staff know from the dispute's outcome (lost: the bank paid the buyer; won: the shop kept it).
 *
 * @param payment - the payment the refund sits on
 * @param refund - the refund record
 */
export const mayBeSettledByHand = (payment: RefundablePayment, refund: RefundFacts): boolean => {
    if (isHandRecorded(payment)) return refund.status === RefundStatus.pending;
    // A dispute still open means the bank has not decided where the money went.
    if (refund.failureReason === RefundFailureReason.disputed) return !hasOpenDispute(payment);
    if (exceedsRemaining(payment, refund)) return true;
    // The provider itself reported the failure: a definite answer about this very refund.
    if (isReversed(refund)) return refund.status === RefundStatus.failed;
    return (
        refund.status === RefundStatus.failed &&
        refund.failureReason !== undefined &&
        MONEY_DID_NOT_MOVE_FAILURES.includes(refund.failureReason)
    );
};

/**
 * Whether staff may void this refund: the refunds an operator may report returned by hand, because
 * both rest on one fact, that the money provably did not move. A refund that settled and then came
 * back is the exception: it has its credit note, so voiding it would unbalance the books. One the
 * provider refused while still open never settled, so it may be voided.
 *
 * @param payment - the payment the refund sits on
 * @param refund - the refund record
 */
export const mayBeCanceled = (payment: RefundablePayment, refund: RefundFacts): boolean =>
    refund.reversedAfterSettling !== true && mayBeSettledByHand(payment, refund);

/** The legal deadline a refund is stamped with when it opens, and the rule behind that date. */
export interface RefundDue {
    /** The last moment the refund may be paid without being late. */
    dueBy: Date;
    /** Why that date. */
    dueRule: RefundDueRule;
}

/**
 * The legal deadline to pay a refund back, as it was stamped when the refund opened. A goodwill or
 * late-payment refund, or the shop's own cancellation of an order, was stamped with none.
 *
 * @param refund - the refund record
 * @returns the deadline, or `undefined` when the law sets none
 */
export const refundDueBy = (refund: { dueBy?: Date }): Date | undefined => refund.dueBy;

/** The longest wait the growing retry delay reaches: a day. */
const MAX_RETRY_DELAY_MS = DAY_MS;

/**
 * When a refund the provider just refused may be sent again: the base wait doubling with every
 * refusal, capped at a day. `undefined` for a final refusal, which is never sent again.
 *
 * @param failureReason - the closed code for the refusal
 * @param attempts - how many refusals the record has now, this one included
 * @param baseMinutes - the first wait, in minutes
 * @param now - the instant of the refusal
 */
export const nextRefundAttemptAt = (
    failureReason: RefundFailureReason,
    attempts: number,
    baseMinutes: number,
    now: Date
): Date | undefined =>
    FINAL_REFUND_FAILURES.includes(failureReason)
        ? undefined
        : new Date(
              now.getTime() +
                  Math.min(
                      baseMinutes * MINUTE_MS * 2 ** Math.max(attempts - 1, 0),
                      MAX_RETRY_DELAY_MS
                  )
          );
