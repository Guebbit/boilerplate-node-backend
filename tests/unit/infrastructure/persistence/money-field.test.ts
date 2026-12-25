/**
 * `persistence/money-field` — the pure half of money at rest: padding an amount to its currency's places.
 * The database half is the integration test of the same name.
 */
import { padMoneyPaths } from '@infrastructure/persistence/money-field';

describe('padMoneyPaths', () => {
    it.each([
        ['EUR', '19.9', '19.90'],
        ['JPY', '1000', '1000'],
        ['JPY', '1000.00', '1000'],
        ['KWD', '1.5', '1.500']
    ])("spells %s %s at the currency's own places as %s", (currency, stored, expected) => {
        const row = { total: stored, items: [{ price: stored }, { price: stored }], note: stored };

        padMoneyPaths(row, ['total', 'items.price'], currency);

        expect(row).toEqual({
            total: expected,
            items: [{ price: expected }, { price: expected }],
            // Only the named paths are money.
            note: stored
        });
    });

    it('leaves an absent amount absent', () => {
        const row: Record<string, unknown> = { items: [{}] };

        padMoneyPaths(row, ['total', 'items.price'], 'EUR');

        expect(row).toEqual({ items: [{}] });
    });
});
