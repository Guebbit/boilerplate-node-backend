/**
 * @module
 * When a buyer's own cancellations amount to a purchase hold. Pure: the times, the limit and the
 * window are arguments, so the unit suite needs no clock and no database.
 */

import { DAY_MS } from '@domain-primitives/time';
import type { PurchaseHoldReason } from '@types';

/**
 * The longest an AUTOMATIC hold can last, in days: a machine's decision stays temporary (GDPR
 * Art. 22 weighs the effect of a decision made only by a machine, and a pause that ends by itself
 * within a week is easier to defend than a months-long one). Seven days is also the default window,
 * so a raised window cannot stretch the pause past it. A constant, not a setting. Manual holds
 * keep no maximum, and the review flag outlives the pause until staff act.
 */
export const AUTOMATIC_PURCHASE_HOLD_MAX_DAYS = 7;

/**
 * The instant a hold ends, when `cancelTimes` reach `limit`; otherwise `undefined`.
 *
 * `cancelTimes` are the cancellations to count, already narrowed to those after the last hold or
 * staff lift. Only the ones inside `windowDays` of `now` count. The hold lasts until the count would
 * fall back under the limit: the cancellation that has to age out is the `(count - limit + 1)`-th
 * oldest, so with exactly `limit` of them that is the oldest plus the window. It never ends later
 * than {@link AUTOMATIC_PURCHASE_HOLD_MAX_DAYS} days after `now`; a shorter end is kept as it is.
 *
 * @param cancelTimes - the buyer's own cancellations, in any order
 * @param limit - how many pause checkout
 * @param windowDays - how long a cancellation counts for
 * @param now - the instant to count from
 */
export const purchaseHoldUntil = (
    cancelTimes: readonly Date[],
    limit: number,
    windowDays: number,
    now: Date
): Date | undefined => {
    const windowMs = windowDays * DAY_MS;
    const counted = cancelTimes
        .map((time) => time.getTime())
        .filter((time) => time > now.getTime() - windowMs)
        .toSorted((a, b) => a - b);
    if (counted.length < limit) return undefined;

    // The index exists: `counted.length >= limit >= 1` was checked above.
    return new Date(
        Math.min(
            counted[counted.length - limit] + windowMs,
            now.getTime() + AUTOMATIC_PURCHASE_HOLD_MAX_DAYS * DAY_MS
        )
    );
};

/**
 * What an account's hold record says, as the rules below read it. Structural, so the domain layer
 * names no model: the stored row satisfies it.
 */
export interface PurchaseHoldFacts {
    /** When the pause ends; absent when none is stored. */
    until?: Date;
    reason?: PurchaseHoldReason;
    note?: string;
    setAt?: Date;
    /** The staff lift that restarted the count. */
    resetAt?: Date;
    /** The shop's rule flagged the account for review. */
    flaggedAt?: Date;
}

/** What a checkout (or a banner) needs to know about a hold in force. */
export interface ActivePurchaseHold {
    until: Date;
    reason: PurchaseHoldReason;
    note?: string;
    setAt: Date;
}

/**
 * The hold in force at `now`, or `undefined`. A hold is "in force" only while `until` is in the
 * future, so an expired one needs no sweep. Pure, so a caller holding the row needs no read.
 *
 * @param facts - the stored record, or nothing when the account has none
 * @param now - the instant to judge against
 */
export const activeHoldOf = (
    facts: PurchaseHoldFacts | null | undefined,
    now: Date
): ActivePurchaseHold | undefined => {
    if (!facts?.until || !facts.reason || !facts.setAt) return undefined;
    if (facts.until.getTime() <= now.getTime()) return undefined;
    return {
        until: facts.until,
        reason: facts.reason,
        ...(facts.note === undefined ? {} : { note: facts.note }),
        setAt: facts.setAt
    };
};

/**
 * Whether lifting has anything to clear: a hold (in force, or ended and not yet reaped) or a review
 * flag. The question behind the lift's 409.
 *
 * @param facts - the stored record, or nothing when the account has none
 */
export const hasPurchaseHoldToClear = (facts: PurchaseHoldFacts | null | undefined): boolean =>
    facts?.until !== undefined || facts?.flaggedAt !== undefined;

/**
 * The instant cancellations stop counting toward a hold: whichever is later of the last hold being
 * set and the last staff lift. Cancellations at or before it were already answered, so they never
 * trigger a second hold.
 *
 * @param facts - the stored record, or nothing when the account has none
 * @returns the mark, or `undefined` when nothing has ever reset the count
 */
export const countingSinceOf = (facts: PurchaseHoldFacts | null | undefined): Date | undefined => {
    const marks = [facts?.setAt, facts?.resetAt].filter((mark): mark is Date => mark !== undefined);
    return marks.length === 0
        ? undefined
        : new Date(Math.max(...marks.map((mark) => mark.getTime())));
};
