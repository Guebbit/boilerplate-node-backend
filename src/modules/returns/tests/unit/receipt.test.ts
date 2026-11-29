/**
 * @module
 * The receipt rule both receipt paths ask: what is owed, and whether the return closes now.
 */
import { afterReceipt, owesMoney } from '@modules/returns/domain';

describe('afterReceipt', () => {
    it.each([
        // The money went back: close, whatever was owed.
        [true, 'settled', 'close'],
        [false, 'settled', 'close'],
        // A refund is on its way: its listener closes the return.
        [true, 'open', 'wait'],
        [false, 'open', 'wait'],
        // No record and money was owed (no paid payment, nothing left): staff close it by hand.
        [true, 'none', 'wait'],
        // No record and nothing owed: nothing to wait for.
        [false, 'none', 'close']
    ] as const)('owed %s, refund %s: %s', (owed, refund, expected) => {
        expect(afterReceipt({ owed, refund })).toBe(expected);
    });
});

describe('owesMoney', () => {
    it("is true for any positive quote and false for a zero one, in the currency's own units", () => {
        expect(owesMoney('0.01', 'EUR')).toBe(true);
        expect(owesMoney('0.00', 'EUR')).toBe(false);
        expect(owesMoney('0', 'EUR')).toBe(false);
        // A currency with no hundredth: 1 is the smallest unit.
        expect(owesMoney('1', 'JPY')).toBe(true);
    });
});
