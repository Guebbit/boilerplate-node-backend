/**
 * `persistence/decimal-field` — the pure half of an exact decimal at rest: reading a stored `Decimal128` back
 * as plain decimal text, however deep it sits. The database half is the integration test of the same name.
 */
import { Types } from 'mongoose';
import { decimalToString, stringifyDecimals } from '@infrastructure/persistence/decimal-field';

describe('decimalToString', () => {
    it('reads a Decimal128 by its text', () => {
        expect(decimalToString(Types.Decimal128.fromString('19.99'))).toBe('19.99');
        expect(decimalToString(Types.Decimal128.fromString('0.30'))).toBe('0.30');
    });

    it('spells a number as text and calls anything else absent', () => {
        expect(decimalToString(4)).toBe('4');
        expect(decimalToString(undefined)).toBeUndefined();
        expect(decimalToString(null)).toBeUndefined();
        expect(decimalToString('19.99')).toBe('19.99');
    });

    it.each([
        ['1E-7', '0.0000001'],
        ['-1.5E-7', '-0.00000015'],
        ['1E+3', '1000'],
        ['1.20E+3', '1200'],
        ['0E-7', '0.0000000'],
        ['0E+3', '0'],
        ['-0.00', '-0.00']
    ])('spells a stored %s in plain digits as %s', (spelled, plain) => {
        expect(decimalToString(Types.Decimal128.fromString(spelled))).toBe(plain);
    });

    it('spells a number or a text in exponent form in plain digits too', () => {
        expect(decimalToString(1e-7)).toBe('0.0000001');
        expect(decimalToString(1e21)).toBe('1000000000000000000000');
        expect(decimalToString('1e-7')).toBe('0.0000001');
        // The point lands inside the digits, then exactly before them.
        expect(decimalToString('1.25e1')).toBe('12.5');
        expect(decimalToString('1.5e-1')).toBe('0.15');
    });

    it('spells what is not finite as the driver does', () => {
        expect(decimalToString(Types.Decimal128.fromString('NaN'))).toBe('NaN');
        expect(decimalToString(Types.Decimal128.fromString('-Infinity'))).toBe('-Infinity');
    });
});

describe('stringifyDecimals', () => {
    it('replaces every Decimal128 in a nested document, in place', () => {
        const document = {
            price: Types.Decimal128.fromString('5.50'),
            items: [{ product: { price: Types.Decimal128.fromString('1.10') }, quantity: 2 }],
            title: 'x'
        };

        const revived = stringifyDecimals(document);

        expect(revived).toBe(document);
        expect(document).toEqual({
            price: '5.50',
            items: [{ product: { price: '1.10' }, quantity: 2 }],
            title: 'x'
        });
    });

    it('returns a bare Decimal128 as text', () => {
        expect(stringifyDecimals(Types.Decimal128.fromString('2.25'))).toBe('2.25');
    });

    it('spells a tiny nested value in plain digits', () => {
        const document = { items: [{ rate: Types.Decimal128.fromString('0.0000001') }] };

        stringifyDecimals(document);

        expect(document).toEqual({ items: [{ rate: '0.0000001' }] });
    });

    it('leaves ids, dates and scalars as they are', () => {
        const id = new Types.ObjectId();
        const at = new Date();
        const document = { id, at, n: 3, nothing: null };

        stringifyDecimals(document);

        expect(document.id).toBe(id);
        expect(document.at).toBe(at);
        expect(document).toMatchObject({ n: 3, nothing: null });
    });
});
