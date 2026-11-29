/**
 * @module
 * What the goods arriving does to a return's money: whether any is owed, and whether the return
 * closes now or waits. One rule for both receipt paths (the normal one and the one where the proof
 * of sending opened the refund already), so they cannot drift.
 */

import { NO_MONEY, toMinorUnits } from '@domain-primitives/money';

/**
 * Whether an amount is money to return. Nothing owed (a deduction ate it all, or zero-priced lines)
 * opens no refund record, and a return with no record and nothing owed has nothing to wait for.
 * @param amount - the quoted refund, a decimal string
 * @param currency - its currency
 */
export const owesMoney = (amount: string, currency: string): boolean =>
    toMinorUnits(amount, currency) > NO_MONEY;

/** Where the refund record of a received return stands. */
export type ReceiptRefund =
    /** No record exists. */
    | 'none'
    /** A record exists and the money has not gone back yet. */
    | 'open'
    /** The money went back. */
    | 'settled';

/**
 * Whether a just-received return closes now, or waits for the refund or for staff:
 * - `close`: the money went back, or none was owed;
 * - `wait`: a refund is on its way (its listener closes the return), or money was owed and no
 *   record opened (no paid payment, or nothing left on it). Staff got a to-do and close it by hand.
 *
 * The trap: closing the `none` + owed case mails the buyer "refunded" for money that never moved.
 * @param facts - `owed` is {@link owesMoney} of the quote; `refund` is where the record stands
 * @returns `'close'` or `'wait'`
 */
export const afterReceipt = (facts: { owed: boolean; refund: ReceiptRefund }): 'close' | 'wait' => {
    if (facts.refund === 'settled') return 'close';
    if (facts.refund === 'open') return 'wait';
    return facts.owed ? 'wait' : 'close';
};
